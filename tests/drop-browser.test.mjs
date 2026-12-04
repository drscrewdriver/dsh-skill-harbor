/**
 * rc.4：/drop C/D 形态 —— 浏览器 File 树（files）与拖入 zip（archive base64）。
 * 覆盖：树 copy 落盘、无 SKILL.md → 400 no-skills、zip 解包落盘、
 * 非法路径段拒、POST preview 只给 copy、超限 413（tasks 4.1/4.2/4.3）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { deflateRawSync } from 'node:zlib'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { registerRoutes, ROUTE_PREFIX } from '../src/routes/index.js'
import { CSRF_HEADER } from '../src/routes/guard.js'

function makeHarness() {
  const projectRoot = mkdtempSync(join(tmpdir(), 'harbor-browser-'))
  mkdirSync(join(projectRoot, '.git'), { recursive: true })
  const dshSkills = join(projectRoot, '.dsh', 'skills')
  mkdirSync(dshSkills, { recursive: true })
  const home = mkdtempSync(join(tmpdir(), 'harbor-browser-home-'))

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
  return { dispose, server, listen, projectRoot, dshSkills, config }
}

async function post(base, path, body) {
  const res = await fetch(`${base}${ROUTE_PREFIX}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' }, body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

/** 最小 zip 构造（stored/deflate），照抄 phase2b-import 的写法。 */
function buildZip(entries) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const entry of entries) {
    const raw = Buffer.from(entry.data, 'utf8')
    const nameBuf = Buffer.from(entry.name, 'utf8')
    const compressed = deflateRawSync(raw)
    const crc = crc32(raw)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    locals.push(local, nameBuf, compressed)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(8, 10)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    centrals.push(central, nameBuf)
    offset += local.length + nameBuf.length + compressed.length
  }
  const localBuf = Buffer.concat(locals)
  const centralBuf = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt16LE(centralBuf.length, 12)
  eocd.writeUInt32LE(localBuf.length, 16)
  return Buffer.concat([localBuf, centralBuf, eocd])
}

let CRC_TABLE = null
function crc32(buf) {
  if (CRC_TABLE === null) {
    CRC_TABLE = new Int32Array(256)
    for (let i = 0; i < 256; i += 1) {
      let c = i
      for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
      CRC_TABLE[i] = c
    }
  }
  let crc = 0 ^ -1
  for (let i = 0; i < buf.length; i += 1) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buf[i]) & 0xff]
  return (crc ^ -1) >>> 0
}

const SKILL_MD = '---\nname: tree-skill\ndescription: d\n---\nbody\n'

test('C：File 树 preview → 只给 copy，apply 后 .dsh/skills 落盘', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const files = [
      { name: 'tree-skill/SKILL.md', content: SKILL_MD },
      { name: 'tree-skill/references/note.md', content: 'note' },
    ]
    const pv = await post(base, '/drop/preview', { files })
    assert.equal(pv.status, 200)
    assert.equal(pv.body.kind, 'local-dir')
    assert.deepEqual(pv.body.modes, ['copy'])
    assert.equal(pv.body.skills[0].name, 'tree-skill')

    const out = await post(base, '/drop/apply', { files, mode: 'link', targetSource: 'project-dsh' })
    assert.equal(out.status, 200, JSON.stringify(out.body))
    assert.equal(out.body.results[0].installed, true)
    // 浏览器源强制 copy：即使 body 里带 mode=link 也不建链
    assert.equal(out.body.results[0].mode, 'copy')
    assert.ok(existsSync(join(h.dshSkills, 'tree-skill', 'SKILL.md')))
  } finally {
    h.dispose(); h.server.close()
  }
})

test('C：树里没有 SKILL.md → 400 no-skills（preview 与 apply 同口径）', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const files = [{ name: 'junk/readme.md', content: 'x' }]
    const pv = await post(base, '/drop/preview', { files })
    assert.equal(pv.status, 400)
    assert.equal(pv.body.error, 'no-skills')
    const out = await post(base, '/drop/apply', { files, targetSource: 'project-dsh' })
    assert.equal(out.status, 400)
    assert.equal(out.body.error, 'no-skills')
    assert.deepEqual(readdirSync(h.dshSkills), [])
  } finally {
    h.dispose(); h.server.close()
  }
})

test('C：路径段含 .. 或反斜杠 → 400 invalid-path，不写盘', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const files = [{ name: '../escape/SKILL.md', content: SKILL_MD }]
    const out = await post(base, '/drop/apply', { files, targetSource: 'project-dsh' })
    assert.equal(out.status, 400)
    assert.equal(out.body.error, 'invalid-path')
    const pv = await post(base, '/drop/preview', { files })
    assert.equal(pv.status, 400)
    assert.equal(pv.body.error, 'invalid-path')
  } finally {
    h.dispose(); h.server.close()
  }
})

test('D：拖入 zip（base64）→ 与 /import 同套解包并落盘', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const zip = buildZip([{ name: 'zipped/SKILL.md', data: '---\nname: zipped\ndescription: d\n---\nbody\n' }])
    const archive = zip.toString('base64')
    const pv = await post(base, '/drop/preview', { archive })
    assert.equal(pv.status, 200)
    assert.equal(pv.body.kind, 'archive')
    assert.deepEqual(pv.body.modes, ['copy'])

    const out = await post(base, '/drop/apply', { archive, targetSource: 'project-dsh' })
    assert.equal(out.status, 200, JSON.stringify(out.body))
    assert.equal(out.body.results[0].installed, true)
    assert.ok(existsSync(join(h.dshSkills, 'zipped', 'SKILL.md')))
  } finally {
    h.dispose(); h.server.close()
  }
})

test('D：空 base64 → 400 invalid-base64；entries 超限 → 413 too-many-entries', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const out = await post(base, '/drop/apply', { archive: '!!not-base64!!', targetSource: 'project-dsh' })
    assert.equal(out.status, 400)
    assert.equal(out.body.error, 'invalid-base64')

    const many = Array.from({ length: 513 }, (_, i) => ({ name: `d${i}/SKILL.md`, content: SKILL_MD }))
    const pv = await post(base, '/drop/preview', { files: many })
    assert.equal(pv.status, 413)
    assert.equal(pv.body.error, 'too-many-entries')
  } finally {
    h.dispose(); h.server.close()
  }
})

test('无 src 也无 files/archive → 400 src-required（错误码收口，同 preview 文本源）', async () => {
  const h = makeHarness()
  const base = await h.listen()
  try {
    const pv = await post(base, '/drop/preview', {})
    assert.equal(pv.status, 400)
    assert.equal(pv.body.error, 'src-required')
    const out = await post(base, '/drop/apply', { targetSource: 'project-dsh' })
    assert.equal(out.status, 400)
    assert.equal(out.body.error, 'src-required')
  } finally {
    h.dispose(); h.server.close()
  }
})
