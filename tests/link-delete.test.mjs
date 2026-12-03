/**
 * R1：链接式技能的「删除」动作。
 *
 * 契约（spec 反篡改铁律）：
 * 1. `buildSnapshot` 产出 `linkedAllowlist`，且**只含** linked 条目的链接路径
 * 2. POST /delete-link 删除后：链接消失、**目标 SKILL.md 仍在**
 * 3. 对非链接调用 → `not-a-link` / 404，真目录不误删
 * 4. 删除会清掉 tombstone（禁用后残留的登记不能继续挡巡检）
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import {
  mkdtempSync, mkdirSync, writeFileSync, existsSync, symlinkSync, rmSync, readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { buildSnapshot } from '../src/routes/store.js'
import { registerRoutes, ROUTE_PREFIX } from '../src/routes/index.js'
import { CSRF_HEADER } from '../src/routes/guard.js'
import { removeLink, disableLink, readDisabled, clearDisabled } from '../src/collect/disable-link.js'
import { FILE_STATE } from '../src/collect/observe.js'

/** 造沙盒：agentsHome/skills/ 下有一个指向 target/ 的链接 `demo`。 */
function sandbox() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-del-'))
  const agentsHome = join(base, '.agents')
  const root = join(agentsHome, 'skills')
  const target = join(base, 'real-target')
  mkdirSync(root, { recursive: true })
  mkdirSync(target)
  writeFileSync(join(target, 'SKILL.md'), '---\nname: demo\ndescription: d\n---\nbody')
  const link = join(root, 'demo')
  try {
    symlinkSync(target, link, 'junction')
  } catch {
    symlinkSync(target, link, 'dir')
  }
  const config = { cwd: base, dshHome: join(base, '.dsh'), agentsHome }
  return { base, root, target, link, config }
}

/** HTTP 假路由（与 integration-http 同法），返回打路由的辅助函数。 */
function makeHarness(config) {
  const routes = new Map()
  const ctx = {
    fiber: { uid: 1 },
    logger: { warn() {} },
    webServer: {
      register(route) {
        if (routes.has(route.path)) throw new Error(`duplicate route: ${route.path}`)
        routes.set(route.path, route)
        return () => routes.delete(route.path)
      },
    },
    effect() { return () => {} },
    skills: { list: async () => [] },
  }
  const dispose = registerRoutes(ctx, config)
  const server = createServer(async (req, res) => {
    const pathname = (req.url ?? '').split('?')[0]
    const route = routes.get(pathname)
    if (route === undefined) {
      res.statusCode = 404
      res.end('no route')
      return
    }
    await route.handler(req, res)
  })
  return { dispose, server, routes }
}

test('buildSnapshot 产出 linkedAllowlist，只含 linked 条目的链接路径', () => {
  const box = sandbox()
  try {
    const snap = buildSnapshot(box.config, [])
    assert.ok(snap.linkedAllowlist instanceof Set, '必须暴露 linkedAllowlist')
    assert.ok(snap.linkedAllowlist.size >= 1, '沙盒里至少有 demo 一条链接')
    assert.ok(snap.linkedAllowlist.has(box.link), 'linked 条目的 linkPath 必须在册')
    for (const path of snap.linkedAllowlist) {
      const observation = snap.observations.find(o => o.linkPath === path)
      assert.equal(observation.fileState, FILE_STATE.LINKED, '不得混入非 linked 路径')
      assert.equal(snap.allowlist.has(path), false, 'linkedAllowlist 与内容写 allowlist 互斥')
    }
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('removeLink 摘掉链接本身，目标 SKILL.md 毫发无损（F7）', () => {
  const box = sandbox()
  try {
    const outcome = removeLink(box.link)
    assert.equal(outcome.ok, true)
    assert.equal(existsSync(box.link), false, '链接必须消失')
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标是第三方安装产物，绝不穿透')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('removeLink 对真目录返回 not-a-link，不误删', () => {
  const base = mkdtempSync(join(tmpdir(), 'harbor-del-'))
  const real = join(base, 'real')
  mkdirSync(real)
  writeFileSync(join(real, 'keep.txt'), 'x')
  try {
    const outcome = removeLink(real)
    assert.equal(outcome.ok, false)
    assert.equal(outcome.reason, 'not-a-link')
    assert.ok(existsSync(join(real, 'keep.txt')), '真目录必须原样保留')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('POST /delete-link：200 → 链接消失、目标完好、列表里不再出现', async () => {
  const box = sandbox()
  const harness = makeHarness(box.config)
  const server = await new Promise(resolve => {
    harness.server.listen(0, '127.0.0.1', () => resolve(harness.server))
  })
  try {
    const base = `http://127.0.0.1:${harness.server.address().port}`
    const response = await fetch(`${base}${ROUTE_PREFIX}/delete-link`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'demo' }),
    })
    assert.equal(response.status, 200)
    const payload = await response.json()
    assert.equal(payload.ok, true)
    assert.equal(payload.targetPreserved, true)
    assert.equal(existsSync(box.link), false, '链接必须被摘掉')
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标必须完好')
    assert.deepEqual(readdirSync(box.root), [], '技能根下不应再有条目')

    const list = await fetch(`${base}${ROUTE_PREFIX}/list`)
    const listed = await list.json()
    assert.equal(listed.skills.find(s => s.fileState === FILE_STATE.LINKED), undefined,
      '删除后 linked 条目不得再出现')
  } finally {
    harness.dispose()
    await new Promise(resolve => harness.server.close(resolve))
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('POST /delete-link：未命中 linked 快照 → 404，缺 name → 400', async () => {
  const box = sandbox()
  const harness = makeHarness(box.config)
  await new Promise(resolve => harness.server.listen(0, '127.0.0.1', resolve))
  try {
    const base = `http://127.0.0.1:${harness.server.address().port}`
    const ghost = await fetch(`${base}${ROUTE_PREFIX}/delete-link`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ name: 'no-such-link' }),
    })
    assert.equal(ghost.status, 404)
    const payload = await ghost.json()
    assert.equal(payload.error, 'link-not-found')

    const noName = await fetch(`${base}${ROUTE_PREFIX}/delete-link`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({}),
    })
    assert.equal(noName.status, 400)
  } finally {
    harness.dispose()
    await new Promise(resolve => harness.server.close(resolve))
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('删除被禁用的链接（.disabled 载体）→ 链接与 tombstone 一起清掉（风险4）', async () => {
  const box = sandbox()
  try {
    disableLink(box.config, box.root, 'demo')
    const disabledPath = join(box.root, 'demo.disabled')
    assert.equal(readDisabled(box.config).demo !== undefined, true, '先确认有 tombstone')

    // 禁用后目录名变成 demo.disabled，frontmatter 仍报 demo
    const snap = buildSnapshot(box.config, [])
    const observation = snap.observations.find(o => o.fileState === FILE_STATE.LINKED)
    assert.ok(observation !== undefined, '.disabled 链接仍应被扫为 linked')
    assert.equal(snap.linkedAllowlist.has(disabledPath), true)

    const outcome = removeLink(disabledPath)
    assert.equal(outcome.ok, true)
    assert.equal(clearDisabled(box.config, observation.name), true, '按快照名清登记')
    assert.equal(readDisabled(box.config).demo, undefined, 'tombstone 必须被清')
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标始终不动')
    assert.deepEqual(readdirSync(box.root), [])
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})
