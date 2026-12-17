import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { registerRoutes, ROUTE_PREFIX } from '../src/routes/index.js'
import { CSRF_HEADER } from '../src/routes/guard.js'

/**
 * 集成测试：用真实的 node:http 服务 + 一个符合宿主 WebRoute 形状的
 * 假 webServer，把路由挂到 `/app/dsh` 前缀下（模拟带路径前缀的反代）。
 *
 * 这验证的是**我们的代码路径**（注册/闸/JSON 往返/前缀解析），
 * 不是真实 nginx 配置 —— 后者无法在单测里重现。
 */
function makeHarness() {
  const projectRoot = mkdtempSync(join(tmpdir(), 'harbor-int-'))
  mkdirSync(join(projectRoot, '.git'), { recursive: true })
  const skillsDir = join(projectRoot, '.dsh', 'skills')
  mkdirSync(join(skillsDir, 'demo'), { recursive: true })
  writeFileSync(join(skillsDir, 'demo', 'SKILL.md'), '---\nname: demo\ndescription: Demo skill\n---\nbody\n', 'utf8')

  const home = mkdtempSync(join(tmpdir(), 'harbor-int-home-'))
  // Keep the harness hermetic: route-mount seeds default market sources only when
  // sources.json is absent, and the catalog would then reach GitHub from a unit test.
  const dshHome = join(home, '.dsh')
  mkdirSync(join(dshHome, 'skill-harbor'), { recursive: true })
  writeFileSync(join(dshHome, 'skill-harbor', 'sources.json'), '[]\n', 'utf8')

  /** 收集注册的路由：{ path, handler } */
  const routes = new Map()
  const fakeWebServer = {
    register(route) {
      if (routes.has(route.path)) {
        throw new Error(`duplicate route: ${route.path}`)
      }
      routes.set(route.path, route)
      return () => routes.delete(route.path)
    },
  }

  const ctx = {
    fiber: { uid: 1 },
    logger: { warn() {} },
    webServer: fakeWebServer,
    effect() { return () => {} },
    skills: { list: async () => [] },
  }

  const config = {
    cwd: projectRoot,
    dshHome,
    agentsHome: join(home, '.agents'),
  }

  const dispose = registerRoutes(ctx, config)

  const GATEWAY_PREFIX = '/app/dsh'
  const server = createServer(async (req, res) => {
    // 模拟反代：剥掉网关前缀后再交给应用
    if (!req.url.startsWith(GATEWAY_PREFIX)) {
      res.statusCode = 404
      res.end('not found')
      return
    }
    const appPath = req.url.slice(GATEWAY_PREFIX.length)
    const pathname = appPath.split('?')[0]
    const route = routes.get(pathname)
    if (route === undefined) {
      res.statusCode = 404
      res.end('no route')
      return
    }
    await route.handler(req, res)
  })

  return {
    projectRoot,
    home,
    skillsDir,
    routes,
    dispose,
    server,
    gatewayPrefix: GATEWAY_PREFIX,
    async listen() {
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
      const { port } = server.address()
      return `http://127.0.0.1:${port}${GATEWAY_PREFIX}`
    },
    async close() {
      dispose()
      await new Promise(resolve => server.close(resolve))
    },
  }
}

test('集成：路由全部注册成功，且路径唯一（无重复）', async () => {
  const harness = makeHarness()
  try {
    assert.ok(harness.routes.size >= 12, `应注册全部路由，实际 ${harness.routes.size}`)
    // register() 内部对重复 path 会抛，这里能走到说明没有重复
    const paths = [...harness.routes.keys()]
    assert.equal(new Set(paths).size, paths.length)
    for (const path of paths) {
      assert.ok(path.startsWith(ROUTE_PREFIX), `${path} 必须在统一前缀下`)
    }
  } finally {
    await harness.close()
  }
})

test('集成：反代前缀下 GET /list 正常返回 200 与技能列表', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/list`)
    assert.equal(response.status, 200)
    const payload = await response.json()
    assert.ok(Array.isArray(payload.skills))
    const demo = payload.skills.find(skill => skill.name === 'demo')
    assert.ok(demo !== undefined, '应扫到 demo 技能')
    assert.equal(demo.fileState, 'editable')
    assert.equal(demo.writable, true)
    // 拖入区的「目标根」下拉靠这个字段填（rc.6）：缺了它，面板在首次预览前只能给一个空下拉
    assert.ok(Array.isArray(payload.roots), '/list 必须回 roots 清单')
    const project = payload.roots.find(root => root.source === 'project-dsh')
    assert.ok(project !== undefined, '临时工仓里存 .git 且已建 .dsh/skills，必须扫到 project-dsh')
    assert.equal(project.path, join(harness.skillsDir))
    assert.equal(typeof project.rank, 'number')
    assert.equal(project.writable, true)
    assert.ok(payload.roots.every(root => root.source !== 'bundled' || root.writable === false), 'bundled 根恒只读')
  } finally {
    await harness.close()
  }
})

test('集成：GET /settings 返回默认偏好', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/settings`)
    assert.equal(response.status, 200)
    const payload = await response.json()
    assert.equal(payload.settings.lang, 'zh')
    assert.equal(payload.degraded, false)
  } finally {
    await harness.close()
  }
})

test('集成：市场只读面（`0.9.0-rc.0`）——catalog 空表 200 / item 未知源 404 / POST 405', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const catalog = await fetch(`${base}${ROUTE_PREFIX}/market/catalog`)
    assert.equal(catalog.status, 200)
    const payload = await catalog.json()
    assert.ok(Array.isArray(payload.entries), '未登记源时给空表而非报错')
    assert.ok(Array.isArray(payload.sources))

    const item = await fetch(`${base}${ROUTE_PREFIX}/market/item?sourceId=${'ab'.repeat(8)}&name=foo`)
    assert.equal(item.status, 404)
    assert.equal((await item.json()).error, 'source-not-found')

    const wrong = await fetch(`${base}${ROUTE_PREFIX}/market/catalog`, { method: 'POST', headers: { [CSRF_HEADER]: '1' } })
    assert.equal(wrong.status, 405, '只读路由不接受写方法')
  } finally {
    await harness.close()
  }
})

test('集成：POST 缺 CSRF 头 → 403', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/settings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lang: 'en' }),
    })
    assert.equal(response.status, 403)
    const payload = await response.json()
    assert.equal(payload.error, 'missing-csrf-header')
  } finally {
    await harness.close()
  }
})

test('集成：POST 带 CSRF 头 → 写入成功且可读回（重启不丢）', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const write = await fetch(`${base}${ROUTE_PREFIX}/settings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ lang: 'ja', tab: 'audit' }),
    })
    assert.equal(write.status, 200)

    const readBack = await fetch(`${base}${ROUTE_PREFIX}/settings`)
    const payload = await readBack.json()
    assert.equal(payload.settings.lang, 'ja')
    assert.equal(payload.settings.tab, 'audit')
  } finally {
    await harness.close()
  }
})

test('集成：未允许的方法 → 405（不是 403）', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/list`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: '{}',
    })
    assert.equal(response.status, 405)
  } finally {
    await harness.close()
  }
})

test('集成：/audit 与 /budget 返回结构完整', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const audit = await fetch(`${base}${ROUTE_PREFIX}/audit`)
    assert.equal(audit.status, 200)
    const auditPayload = await audit.json()
    assert.ok(auditPayload.totals !== undefined)
    assert.ok(Array.isArray(auditPayload.results))

    const budget = await fetch(`${base}${ROUTE_PREFIX}/budget`)
    assert.equal(budget.status, 200)
    const budgetPayload = await budget.json()
    assert.ok(typeof budgetPayload.announcedTotal === 'number')
    assert.ok(Array.isArray(budgetPayload.rows))
  } finally {
    await harness.close()
  }
})

test('集成：/read 拒绝不在 allowlist 的路径', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/read?path=${encodeURIComponent('/etc/passwd')}`)
    assert.equal(response.status, 403)
    const payload = await response.json()
    assert.ok(['not-in-allowlist', 'not-scanned'].includes(payload.error))
  } finally {
    await harness.close()
  }
})

test('集成：/rules/export 可直接回灌', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const exported = await fetch(`${base}${ROUTE_PREFIX}/rules/export`)
    assert.equal(exported.status, 200)
    const pack = await exported.json()

    const imported = await fetch(`${base}${ROUTE_PREFIX}/rules/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(pack),
    })
    assert.equal(imported.status, 200)
    const result = await imported.json()
    assert.equal(result.ok, true)
    assert.equal(result.rejected.length, 0)
  } finally {
    await harness.close()
  }
})

test('集成：/import 拒绝空归档且不写盘', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ archive: '', targetSource: 'user-dsh' }),
    })
    assert.equal(response.status, 400)
  } finally {
    await harness.close()
  }
})

test('集成：/link/disable 禁用 editable 入口→ .disabled/，/link/disabled 列出，/link/enable 恢复', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const dis = await fetch(`${base}${ROUTE_PREFIX}/link/disable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'demo' }),
    })
    assert.equal(dis.status, 200)
    const dp = await dis.json()
    assert.equal(dp.ok, true)
    assert.ok(dp.movedTo.includes('.disabled'), '入口必须搬进 .disabled/')

    const list = await (await fetch(`${base}${ROUTE_PREFIX}/list`)).json()
    assert.equal(list.skills.find(s => s.name === 'demo'), undefined, '禁用后 /list 不再出现 demo')

    const q = await (await fetch(`${base}${ROUTE_PREFIX}/link/disabled`)).json()
    assert.ok(Array.isArray(q.disabled), '禁用清单是数组')
    const entry = q.disabled.find(e => e.name === 'demo' || e.dirName === 'demo')
    assert.ok(entry !== undefined, '禁用库应列出 demo')
    assert.equal(entry.mode, 'copy')

    const en = await fetch(`${base}${ROUTE_PREFIX}/link/enable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'demo' }),
    })
    assert.equal(en.status, 200)
    const list2 = await (await fetch(`${base}${ROUTE_PREFIX}/list`)).json()
    assert.ok(list2.skills.find(s => s.name === 'demo'), '恢复后 demo 重新可见')
  } finally {
    await harness.close()
  }
})

test('集成：/link/disable 未命中→ 404，缺 name → 400，缺 CSRF → 403', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const ghost = await fetch(`${base}${ROUTE_PREFIX}/link/disable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'no-such' }),
    })
    assert.equal(ghost.status, 404)

    const noName = await fetch(`${base}${ROUTE_PREFIX}/link/disable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({}),
    })
    assert.equal(noName.status, 400)

    const noCsrf = await fetch(`${base}${ROUTE_PREFIX}/link/disable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'demo' }),
    })
    assert.equal(noCsrf.status, 403)
    const payload = await noCsrf.json()
    assert.equal(payload.error, 'missing-csrf-header')
  } finally {
    await harness.close()
  }
})

test('集成：禁用后 DELETE /link/disabled 永久清理，再 GET 为空', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    await fetch(`${base}${ROUTE_PREFIX}/link/disable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'demo' }),
    })
    const del = await fetch(`${base}${ROUTE_PREFIX}/link/disabled`, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'demo' }),
    })
    assert.equal(del.status, 200)
    const q = await (await fetch(`${base}${ROUTE_PREFIX}/link/disabled`)).json()
    assert.equal(q.disabled.find(e => e.dirName === 'demo'), undefined, '禁用库已清理')
  } finally {
    await harness.close()
  }
})

test('集成：POST /link/create 建链 200 且 /list 出现 linked；目标不合法 400；未知 source 400', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    // 造一个不在任何根内的外部技能目录作为 link 目标
    const ext = join(harness.projectRoot, 'elsewhere', 'ln-skill')
    mkdirSync(ext, { recursive: true })
    writeFileSync(join(ext, 'SKILL.md'), '---\nname: ln-skill\ndescription: d\n---\nbody\n', 'utf8')

    const create = await fetch(`${base}${ROUTE_PREFIX}/link/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ target: ext, targetSource: 'project-dsh' }),
    })
    assert.equal(create.status, 200)
    const cp = await create.json()
    assert.equal(cp.ok, true)
    assert.equal(cp.name, 'ln-skill')

    const list = await (await fetch(`${base}${ROUTE_PREFIX}/list`)).json()
    const linked = list.skills.find(s => s.name === 'ln-skill')
    assert.ok(linked !== undefined, '新建链接应出现在列表')
    assert.equal(linked.fileState, 'linked')

    const badTarget = await fetch(`${base}${ROUTE_PREFIX}/link/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ target: join(harness.projectRoot, 'no-such-dir'), targetSource: 'project-dsh' }),
    })
    assert.equal(badTarget.status, 400)

    const badSource = await fetch(`${base}${ROUTE_PREFIX}/link/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ target: ext, targetSource: 'no-such-source' }),
    })
    assert.equal(badSource.status, 400)
  } finally {
    await harness.close()
  }
})

test('集成：未知路径 404（不会误命中其它路由）', async () => {
  const harness = makeHarness()
  const base = await harness.listen()
  try {
    const response = await fetch(`${base}${ROUTE_PREFIX}/no-such-endpoint`)
    assert.equal(response.status, 404)
  } finally {
    await harness.close()
  }
})
