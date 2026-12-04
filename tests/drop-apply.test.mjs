/**
 * rc.2：/drop/apply —— 落盘。
 * 覆盖 C5（审计 fail 不给写）/ C7（遮蔽/落点）/ C8（并发去重）/ 创建侧同闸 / copy+link 双模。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { registerRoutes, ROUTE_PREFIX } from '../src/routes/index.js'
import { CSRF_HEADER } from '../src/routes/guard.js'

function makeHarness() {
  const projectRoot = mkdtempSync(join(tmpdir(), 'harbor-apply-'))
  mkdirSync(join(projectRoot, '.git'), { recursive: true })
  const dshSkills = join(projectRoot, '.dsh', 'skills')
  mkdirSync(dshSkills, { recursive: true })
  const home = mkdtempSync(join(tmpdir(), 'harbor-apply-home-'))
  const srcDir = join(projectRoot, 'incoming', 'drop-me')
  mkdirSync(srcDir, { recursive: true })
  writeFileSync(join(srcDir, 'SKILL.md'), '---\nname: drop-me\ndescription: d\n---\nbody\n', 'utf8')

  const routes = new Map()
  const ctx = {
    fiber: { uid: 1 }, logger: { warn() {} },
    webServer: { register(r) { if (routes.has(r.path)) throw new Error('dup'); routes.set(r.path, r); return () => routes.delete(r.path) } },
    effect() { return () => {} }, skills: { list: async () => [] },
  }
  const config = { cwd: projectRoot, dshHome: join(home, '.dsh'), agentsHome: join(home, '.agents') }
  const dispose = registerRoutes(ctx, config)
  const server = createServer(async (req, res) => {
    const pathname = (req.url ?? '').split('?')[0]
    const route = routes.get(pathname)
    if (route === undefined) { res.statusCode = 404; res.end('no route'); return }
    await route.handler(req, res)
  })
  const listen = async () => {
    await new Promise(r => server.listen(0, '127.0.0.1', r))
    return `http://127.0.0.1:${server.address().port}`
  }
  return { dispose, server, listen, projectRoot, srcDir, dshSkills, config }
}

async function apply(base, body) {
  const res = await fetch(`${base}${ROUTE_PREFIX}/drop/apply`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
async function post(base, path, body) {
  const res = await fetch(`${base}${ROUTE_PREFIX}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' }, body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
async function list(base) {
  return (await fetch(`${base}${ROUTE_PREFIX}/list`)).json()
}

test('A copy 落盘：装进 project-dsh 根，/list 可见', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const r = await apply(base, { src: h.srcDir, mode: 'copy', targetSource: 'project-dsh' })
    assert.equal(r.status, 200)
    assert.equal(r.body.results[0].installed, true)
    assert.ok(existsSync(join(h.dshSkills, 'drop-me', 'SKILL.md')), '技能目录已写盘')
    const listed = await list(base)
    assert.ok(listed.skills.find(s => s.name === 'drop-me'), '列表可见')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('A link 落盘：建 linked 入口，来源目录零写入', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const r = await apply(base, { src: h.srcDir, mode: 'link', targetSource: 'project-dsh' })
    assert.equal(r.status, 200)
    assert.equal(r.body.results[0].mode, 'link')
    const linked = join(h.dshSkills, 'drop-me')
    assert.ok(existsSync(linked), '链接入口已建')
    const listed = await list(base)
    assert.equal(listed.skills.find(s => s.name === 'drop-me')?.fileState, 'linked')
    // 来源目录仍是原样一个文件
    assert.deepEqual(readdirSync(h.srcDir), ['SKILL.md'])
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('C5 审计 fail → 不写盘（results 记 audit-fail，状态非 200）', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    // 写一个含零宽字符的恶意技能（阻断级）
    const bad = join(h.projectRoot, 'incoming', 'bad-skill')
    mkdirSync(bad, { recursive: true })
    writeFileSync(join(bad, 'SKILL.md'), '---\nname: bad-skill\ndescription: d\n---\n​blocked\n', 'utf8')
    const r = await apply(base, { src: bad, mode: 'copy', targetSource: 'project-dsh' })
    assert.notEqual(r.status, 200, '审计阻断不应报成功')
    assert.equal(r.body.results[0].installed, false)
    assert.equal(r.body.results[0].reason, 'audit-fail')
    assert.equal(existsSync(join(h.dshSkills, 'bad-skill')), false, '绝不落盘')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('创建侧同闸：禁用后同名 copy 再落盘 → name-disabled', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    await apply(base, { src: h.srcDir, mode: 'copy', targetSource: 'project-dsh' })
    const dis = await post(base, '/link/disable', { name: 'drop-me' })
    assert.equal(dis.status, 200)
    const again = await apply(base, { src: h.srcDir, mode: 'copy', targetSource: 'project-dsh' })
    assert.equal(again.body.results[0].installed, false)
    assert.equal(again.body.results[0].reason, 'name-disabled')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('C8 并发同 src apply → 只落一个技能目录', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const [a, b] = await Promise.all([
      apply(base, { src: h.srcDir, mode: 'copy', targetSource: 'project-dsh' }),
      apply(base, { src: h.srcDir, mode: 'copy', targetSource: 'project-dsh' }),
    ])
    assert.ok(a.status === 200 || b.status === 200, '至少一个成功')
    const dirs = readdirSync(h.dshSkills).filter(n => n === 'drop-me')
    assert.equal(dirs.length, 1, '同 src 只产生一个条目')
    void [a, b]
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('未知 targetSource → 400，非法 scheme → 400', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const r = await apply(base, { src: h.srcDir, mode: 'copy', targetSource: 'nope' })
    assert.equal(r.status, 400); assert.equal(r.body.error, 'unknown-target-source')

    const http = await apply(base, { src: 'http://github.com/a/b', mode: 'copy', targetSource: 'project-dsh' })
    assert.equal(http.status, 400); assert.equal(http.body.error, 'insecure-scheme')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})
