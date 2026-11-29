import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { safePath, isAllowedPath, isSkillMarkdown, MAX_SEGMENTS } from '../src/routes/safe-path.js'
import { checkMethod, checkCsrf, passesTrustGate, CSRF_HEADER, MAX_BODY_BYTES } from '../src/routes/guard.js'
import { setModelInvocation } from '../src/routes/index.js'
import { buildSnapshot, findDuplicates } from '../src/routes/store.js'

function makeTree() {
  const root = mkdtempSync(join(tmpdir(), 'harbor-'))
  const skills = join(root, '.dsh', 'skills')
  mkdirSync(skills, { recursive: true })

  mkdirSync(join(skills, 'alpha'), { recursive: true })
  writeFileSync(join(skills, 'alpha', 'SKILL.md'), '---\nname: alpha\ndescription: A\n---\nbody-a\n', 'utf8')
  writeFileSync(join(skills, 'flat.md'), '---\nname: flat\ndescription: F\n---\nbody-f\n', 'utf8')

  return { root, skills }
}

// ------------------------------------------------------------ safePath
test('safePath: 挡住 .. / 保留名 / 结尾点空格 / NUL / 过深', () => {
  assert.equal(safePath('/ok/path/SKILL.md').ok, true)
  assert.equal(safePath('/a/../b').reason, 'parent-traversal')
  assert.equal(safePath('/a/con/SKILL.md').reason, 'reserved-name')
  assert.equal(safePath('/a/CON.md').reason, 'reserved-name')
  assert.equal(safePath('/a/x./f.md').reason, 'trailing-dot-or-space')
  assert.equal(safePath('/a/x /f.md').reason, 'trailing-dot-or-space')
  assert.equal(safePath('/a/\0b.md').reason, 'nul-byte')
  assert.equal(safePath('/' + Array.from({ length: MAX_SEGMENTS + 2 }, () => 's').join('/')).reason, 'too-deep')
  assert.equal(safePath('').reason, 'empty-path')
})

test('isAllowedPath: 空 allowlist 一律拒（未扫描 ≠ 可写）', () => {
  const r = isAllowedPath('/x/SKILL.md', [])
  assert.equal(r.ok, false)
  assert.equal(r.reason, 'not-scanned')
})

test('isAllowedPath: 命中 allowlist 才放行，且先过 safePath', () => {
  const allowed = ['C:\\skills\\a\\SKILL.md']
  assert.equal(isAllowedPath('C:\\skills\\a\\SKILL.md', allowed).ok, true)
  // Windows 大小写不敏感：显式传 caseInsensitive，断言跨平台确定（不依赖跑测机平台）
  assert.equal(isAllowedPath('c:\\skills\\A\\skill.md', allowed, { caseInsensitive: true }).ok, true)
  assert.equal(isAllowedPath('C:\\skills\\b\\SKILL.md', allowed).reason, 'not-in-allowlist')
  // 即使命中 allowlist 也要过 safePath
  assert.equal(isAllowedPath('/a/../SKILL.md', allowed).reason, 'parent-traversal')
})

test('isSkillMarkdown: 只放行 .md', () => {
  assert.equal(isSkillMarkdown('/a/SKILL.md'), true)
  assert.equal(isSkillMarkdown('/a/x.MD'), true)
  assert.equal(isSkillMarkdown('/a/x.js'), false)
})

test('safePath: Windows 盘符不被当作非法字符（回归）', () => {
  // 曾经的 bug：`C:` 的冒号命中 illegal-char，导致 Windows 上所有绝对路径被拒
  assert.equal(safePath('C:\\a\\SKILL.md').ok, true)
  assert.equal(safePath('D:/x/y.md').ok, true)
  // 盘符剥离后仍要挡结构问题
  assert.equal(safePath('C:/a/../b').reason, 'parent-traversal')
  assert.equal(safePath('C:/con/x.md').reason, 'reserved-name')
})

// ------------------------------------------------------------ guard 顺序
test('checkMethod: OPTIONS 得 405（不是 403），带 Allow 头', () => {
  const r = checkMethod({ method: 'OPTIONS' }, ['GET'])
  assert.equal(r.status, 405)
  assert.equal(r.headers.allow, 'GET')

  assert.equal(checkMethod({ method: 'get' }, ['GET']).ok, true)
})

test('checkCsrf: GET 免；写方法缺头 403', () => {
  assert.equal(checkCsrf({ headers: {} }, 'GET').ok, true)
  assert.equal(checkCsrf({ headers: {} }, 'POST').status, 403)
  assert.equal(checkCsrf({ headers: { [CSRF_HEADER]: '1' } }, 'POST').ok, true)
  assert.equal(checkCsrf({ headers: { [CSRF_HEADER]: 'yes' } }, 'POST').ok, false)
})

test('passesTrustGate: 非回环直接拒', () => {
  const req = { socket: { remoteAddress: '10.0.0.5' }, headers: {} }
  assert.equal(passesTrustGate({}, req), false)
})

test('passesTrustGate: 回环 + 跨站 sec-fetch-site 拒', () => {
  const crossSite = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'sec-fetch-site': 'cross-site' },
  }
  assert.equal(passesTrustGate({}, crossSite), false)

  const sameOrigin = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'sec-fetch-site': 'same-origin' },
  }
  assert.equal(passesTrustGate({}, sameOrigin), true)
})

test('passesTrustGate: Origin 与 Host 不一致拒（回环也必须同源）', () => {
  const req = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { origin: 'http://evil.example', host: '127.0.0.1:13632' },
  }
  assert.equal(passesTrustGate({}, req), false)
})

test('passesTrustGate: 有 connection 能力时以它为准', () => {
  const ctx = { get: () => ({ isTrusted: () => true }) }
  const req = { socket: { remoteAddress: '10.0.0.5' }, headers: {} }
  assert.equal(passesTrustGate(ctx, req), true, '能力说可信就连非回环也放行')
})

// ------------------------------------------------------------ setModelInvocation
test('setModelInvocation: 有 frontmatter 时改写而非重复', () => {
  const src = '---\nname: a\n---\nbody'
  const off = setModelInvocation(src, false)
  assert.match(off, /disable-model-invocation: true/)
  assert.equal((off.match(/disable-model-invocation/g) ?? []).length, 1)

  const on = setModelInvocation(off, true)
  assert.match(on, /disable-model-invocation: false/)
  assert.equal((on.match(/disable-model-invocation/g) ?? []).length, 1)
})

test('setModelInvocation: 无 frontmatter 时新建', () => {
  const out = setModelInvocation('body only', false)
  assert.ok(out.startsWith('---\n'))
  assert.match(out, /disable-model-invocation: true/)
  assert.ok(out.endsWith('body only'))
})

// ------------------------------------------------------------ snapshot 三态 + allowlist
test('buildSnapshot: 目录包与平铺都扫到，allowlist 只含 editable', () => {
  const { root } = makeTree()
  const snap = buildSnapshot({ cwd: root, dshHome: join(root, '.dsh'), agentsHome: join(root, '.agents') })

  const names = snap.observations.map(o => o.name).sort()
  assert.deepEqual(names, ['alpha', 'flat'])

  // allowlist 只收 editable 且带真实路径
  assert.ok(snap.allowlist.size >= 2)
  for (const observation of snap.observations) {
    if (observation.fileState === 'editable') assert.ok(snap.allowlist.has(observation.path))
  }
})

test('buildSnapshot: registry 报有但扫不到的 → provider-file；无 path → virtual', () => {
  const { root } = makeTree()
  const snap = buildSnapshot(
    { cwd: root, dshHome: join(root, '.dsh'), agentsHome: join(root, '.agents') },
    [
      { name: 'ghost-file', description: 'g', path: '/nope/SKILL.md', source: 'bundled', rank: 600 },
      { name: 'ghost-virtual', description: 'v', source: 'runtime', rank: 250 },
    ],
  )

  const providerFile = snap.observations.find(o => o.name === 'ghost-file')
  const virtual = snap.observations.find(o => o.name === 'ghost-virtual')
  assert.equal(providerFile.fileState, 'provider-file')
  assert.equal(virtual.fileState, 'virtual')

  // 两者都不得进 allowlist（即不可写）
  assert.equal(snap.allowlist.has('/nope/SKILL.md'), false)
})

test('findDuplicates: 只返回同名多源组', () => {
  const duplicates = findDuplicates([
    { name: 'dup', source: 'project-dsh', rank: 100, shadowedBy: undefined },
    { name: 'dup', source: 'bundled', rank: 600, shadowedBy: { source: 'project-dsh', rank: 100 } },
    { name: 'solo', source: 'custom', rank: 300, shadowedBy: undefined },
  ])
  assert.equal(duplicates.length, 1)
  assert.equal(duplicates[0].name, 'dup')
  assert.equal(duplicates[0].count, 2)
  assert.equal(duplicates[0].winner.source, 'project-dsh')
})
