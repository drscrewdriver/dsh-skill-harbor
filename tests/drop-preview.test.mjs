/**
 * rc.2：/drop/preview —— 只解析 + 审计 + 落点判定，不落盘。
 * 覆盖 C2（四形态 kind/modes）/ C3（http/file/非白名单 host 拒）/ C1（本地目录只读）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { registerRoutes, ROUTE_PREFIX } from '../src/routes/index.js'

function makeHarness() {
  const projectRoot = mkdtempSync(join(tmpdir(), 'harbor-drop-'))
  mkdirSync(join(projectRoot, '.git'), { recursive: true })
  mkdirSync(join(projectRoot, '.dsh', 'skills'), { recursive: true })
  const home = mkdtempSync(join(tmpdir(), 'harbor-drop-home-'))
  // 一个不在任何技能根内的来源目录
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
  return { dispose, server, listen, projectRoot, srcDir, config }
}

async function preview(base, src) {
  const url = `${base}${ROUTE_PREFIX}/drop/preview?src=${encodeURIComponent(src)}`
  const res = await fetch(url)
  return { status: res.status, body: await res.json() }
}

test('C2 本地目录 → kind local-dir，modes 含 link+copy，技能名取自顶层夹', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const { status, body } = await preview(base, h.srcDir)
    assert.equal(status, 200)
    assert.equal(body.kind, 'local-dir')
    assert.deepEqual(body.modes, ['link', 'copy'])
    assert.equal(body.skills[0].name, 'drop-me')
    assert.equal(body.skills[0].audit.verdict, 'ok')
    assert.ok(Array.isArray(body.placement) && body.placement.length > 0)
    // C1：预览只读，来源目录内容不变
    assert.deepEqual(readdirSync(h.srcDir), ['SKILL.md'])
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true }); rmSync(join(h.config.dshHome, '..'), { recursive: true, force: true })
  }
})

test('C3 http: / file:// / 非白名单 host → 400', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const http = await preview(base, 'http://github.com/a/b')
    assert.equal(http.status, 400); assert.equal(http.body.error, 'insecure-scheme')

    const file = await preview(base, 'file:///etc/passwd')
    assert.equal(file.status, 400); assert.equal(file.body.error, 'scheme-not-allowed')

    const bad = await preview(base, 'https://evil.example.com/x.zip')
    assert.equal(bad.status, 400); assert.equal(bad.body.error, 'host-not-allowed')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('C2 https 白名单 → kind remote-url，modes 仅 copy，预览不抓网络', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const { status, body } = await preview(base, 'https://github.com/foo/bar')
    assert.equal(status, 200)
    assert.equal(body.kind, 'remote-url')
    assert.deepEqual(body.modes, ['copy'])
    assert.deepEqual(body.skills, [], '远程预览不下载')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})

test('缺 src → 400', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const res = await fetch(`${base}${ROUTE_PREFIX}/drop/preview`)
    assert.equal(res.status, 400)
    assert.equal((await res.json()).error, 'src-required')
  } finally {
    h.dispose(); await new Promise(r => h.server.close(r)); rmSync(h.projectRoot, { recursive: true, force: true })
  }
})
