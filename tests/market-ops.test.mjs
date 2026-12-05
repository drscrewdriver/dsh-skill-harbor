import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'

import { createMarketHandlers } from '../src/routes/market.js'
import { makeSource } from '../src/market/source.js'
import { saveSource, readSources } from '../src/market/store.js'
import { readInstalls, installsFile, upsertInstall } from '../src/market/installs.js'
import { getJob, listJobs, requestCancel, resetJobs, JOB_MAX_ACTIVE } from '../src/market/jobs.js'

const SHA = 'a'.repeat(40)
const HEAD_SHA = 'b'.repeat(40)
const BODY = '---\nname: foo\ndescription: 做个 foo\n---\n\n用法定位\n'
const HELPER = 'helper payload\n'

function sha(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/**
 * 与 market-install 同一套环境，另加：`commits/<ref>` 解析桩、按次取消钩子。
 * `state.headSha` 可中途改，用来模拟上游推进。
 */
function harness(overrides = {}) {
  const dshHome = mkdtempSync(join(tmpdir(), 'harbor-ops-'))
  const rootPath = join(dshHome, 'roots', 'user-dsh')
  mkdirSync(rootPath, { recursive: true })

  const state = {
    body: BODY, helper: HELPER, entryName: 'foo', headSha: HEAD_SHA,
    fail: null, cancelAt: 0, jobId: null, fetches: 0,
  }
  const routes = () => {
    const dir = `skills/${state.entryName}`
    return {
      'commits/': { sha: state.headSha },
      'git/trees': { tree: [
        { type: 'blob', path: `${dir}/SKILL.md`, size: state.body.length },
        { type: 'blob', path: `${dir}/helper.md`, size: state.helper.length },
      ] },
      [`${dir}/SKILL.md`]: state.body,
      [`${dir}/helper.md`]: state.helper,
    }
  }

  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    state.fetches += 1
    if (state.cancelAt > 0 && state.fetches === state.cancelAt) {
      // job 在建好后才会跑到这里（createJob 同步先于首次 await），按「唯一在跑的」取消最稳
      const running = listJobs().filter(item => item.state === 'running')
      if (running.length > 0) requestCancel(running[0].id)
    }
    if (state.fail !== null && url.includes(state.fail)) {
      return { ok: false, status: 403, url, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) }
    }
    if (typeof overrides.onFetch === 'function') {
      const early = overrides.onFetch(url)
      if (early !== undefined) return early
    }
    for (const [key, value] of Object.entries(routes())) {
      if (url.includes(key)) {
        const body = typeof value === 'string' ? value : JSON.stringify(value)
        const bytes = Buffer.from(body, 'utf8')
        return {
          ok: true, status: 200, url,
          headers: { get: () => String(bytes.length) },
          arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        }
      }
    }
    return { ok: false, status: 404, url, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) }
  }

  const roots = [{ path: rootPath, source: 'user-dsh', rank: 5 }]
  const snap = { roots, observations: overrides.observations ?? [] }
  let invalidations = 0
  const config = { dshHome }
  const handlers = createMarketHandlers({
    config, logger: { warn() {} }, fetchImpl,
    snapshot: async () => snap,
    invalidate: () => { invalidations += 1 },
  })
  const source = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHA })
  saveSource(config, source)

  return {
    config, handlers, source, rootPath, dshHome, state, calls, snap,
    rootEntries: () => readdirSync(rootPath),
    invalidations: () => invalidations,
  }
}

function req(url, method = 'GET', body) {
  return { url, method, headers: {}, socket: { remoteAddress: '127.0.0.1' }, body }
}

async function call(handler, url, { method = 'GET', body } = {}) {
  const res = { statusCode: 0, payload: null, setHeader() {}, end(b) { this.payload = b } }
  await handler(req(url, method, body), res, body ?? {})
  return { status: res.statusCode, body: JSON.parse(res.payload ?? 'null') }
}

async function preview(h, over = {}) {
  return call(h.handlers.installPreview, '/market/install-preview', {
    method: 'POST',
    body: { sourceId: h.source.id, name: 'foo', targetSource: 'user-dsh', ...over },
  })
}

/** 装一个条目并把台账写好（多数用例的前置）。 */
async function installed(h) {
  const pv = await preview(h)
  const out = await call(h.handlers.installApply, '/market/install-apply', { method: 'POST', body: { previewToken: pv.body.previewToken } })
  assert.equal(out.status, 200, JSON.stringify(out.body))
  return out
}

/** 三处台账/源/目录的 mtime 指纹（只读断言用）。 */
function mtimes(h) {
  const out = { root: statSync(h.rootPath).mtimeMs, sourceFile: statSync(join(h.dshHome, 'skill-harbor', 'sources.json')).mtimeMs }
  const inst = installsFile(h.config)
  out.installs = existsSync(inst) ? statSync(inst).mtimeMs : 0
  return out
}

async function waitJob(id, limit = 200) {
  for (let i = 0; i < limit; i += 1) {
    const job = getJob(id)
    if (job !== null && job.state !== 'running') return job
    await new Promise(resolve => setImmediate(resolve))
  }
  throw new Error('job 未在预期内收尾')
}

// ---------------------------------------------------------------- 更新检查（只读）
test('update-check：无台账 → 空表 + no-installs，三处 mtime 不变', async () => {
  const h = harness()
  const before = mtimes(h)
  const out = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: {} })
  assert.equal(out.status, 200)
  assert.deepEqual(out.body.items, [])
  assert.equal(out.body.reason, 'no-installs')
  assert.equal(out.body.wrote, false)
  assert.deepEqual(mtimes(h), before)
})

test('update-check：ref 推进 → stale:true 并给 latestSha（提示而不改盘）', async () => {
  const h = harness()
  await installed(h)
  const before = mtimes(h)
  const out = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: {} })
  assert.equal(out.status, 200)
  assert.equal(out.body.items.length, 1)
  const item = out.body.items[0]
  assert.equal(item.name, 'foo')
  assert.equal(item.installedSha, SHA)
  assert.equal(item.latestSha, HEAD_SHA)
  assert.equal(item.stale, true, '分支有新提交即「可更新」')
  assert.equal(out.body.staleCount, 1)
  assert.deepEqual(mtimes(h), before, '更新检查必须全程只读')
  assert.equal(h.invalidations(), 1, '只有安装那一次 invalidate')
})

test('update-check：同 sha 不误报；ref 本身是 40 位 sha 时标 pinned', async () => {
  const h = harness()
  await installed(h)
  h.state.headSha = SHA
  const same = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: {} })
  assert.equal(same.body.items[0].stale, false)

  // ref 就是 sha：钉的不是分支，没有更新可查（也不该花一次 API）
  const pinned = makeSource({ owner: 'acme', repo: 'skills', ref: SHA, commitSha: SHA })
  saveSource(h.config, pinned)
  upsertInstall(h.config, {
    sourceId: pinned.id, name: 'bar', commitSha: SHA, mode: 'copy',
    targetRoot: 'user-dsh', path: join(h.rootPath, 'bar'), files: [{ path: 'SKILL.md', sha256: sha(BODY) }],
  })
  const netBefore = h.state.fetches
  const out = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: { sourceId: pinned.id } })
  assert.equal(out.status, 200)
  assert.equal(out.body.items.length, 1)
  assert.equal(out.body.items[0].name, 'bar')
  assert.equal(out.body.items[0].stale, false)
  assert.equal(out.body.items[0].pinned, true, 'ref 是 sha 时不该去查远端')
  assert.equal(h.state.fetches, netBefore, 'pinned 分支零网络')
})

test('短 sha 与 40 位完整值算同一提交（真机冒烟误报的回归）', async () => {
  const SHORT = 'a'.repeat(10)
  const h = harness()
  const s2 = makeSource({ owner: 'acme', repo: 'skills', ref: 'main', commitSha: SHORT })
  saveSource(h.config, s2)
  upsertInstall(h.config, {
    sourceId: s2.id, name: 'baz', commitSha: SHORT, mode: 'copy',
    targetRoot: 'user-dsh', path: join(h.rootPath, 'baz'), files: [{ path: 'SKILL.md', sha256: sha(BODY) }],
  })
  h.state.headSha = SHA // 远端返 40 位完整值

  const out = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: { sourceId: s2.id } })
  assert.equal(out.body.items[0].installedSha, SHORT)
  assert.equal(out.body.items[0].latestSha, SHA)
  assert.equal(out.body.items[0].stale, false, '同一个提交的前缀不能报「可更新」')
  assert.equal(out.body.staleCount, 0)

  // 前缀不同才算真有新提交
  h.state.headSha = 'c'.repeat(40)
  const moved = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: { sourceId: s2.id } })
  assert.equal(moved.body.items[0].stale, true)
})

test('sameCommitSha：长度不足 7 位不放行（太短的缩写不够当唯一标识）', async () => {
  const { sameCommitSha } = await import('../src/market/source.js')
  assert.equal(sameCommitSha('a'.repeat(10), 'a'.repeat(40)), true)
  assert.equal(sameCommitSha('a'.repeat(40), 'a'.repeat(10)), true, '谁长谁短都要认')
  assert.equal(sameCommitSha('abc', 'abc'.padEnd(40, 'a')), false, '3 位太短，不算同一提交')
  assert.equal(sameCommitSha('', 'a'.repeat(40)), false)
  assert.equal(sameCommitSha(null, undefined), false)
})

test('update-check：commits 抓取失败只让该源进 errors，整表不 500', async () => {
  const h = harness()
  await installed(h)
  h.state.fail = 'commits/'
  const out = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: {} })
  assert.equal(out.status, 200)
  assert.equal(out.body.items[0].stale, null, '拿不到远端事实就承认不知道')
  assert.equal(out.body.items[0].error, 'http-403')
  assert.equal(out.body.errors[0].reason, 'http-403')
})

test('update-check：sourceId 未登记 → 404；台账指向已删源 → 条目 error', async () => {
  const h = harness()
  const missing = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: { sourceId: 'ff'.repeat(8) } })
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error, 'source-not-found')

  await installed(h)
  const { sources } = readSources(h.config)
  rmSync(join(h.dshHome, 'skill-harbor', 'sources.json'), { force: true })
  assert.equal(sources.length, 1)
  const orphan = await call(h.handlers.updateCheck, '/market/update-check', { method: 'POST', body: {} })
  assert.equal(orphan.status, 200)
  assert.equal(orphan.body.items[0].error, 'source-not-found')
})

// ---------------------------------------------------------------- 卸载
test('uninstall：dryRun 不删任何东西，真删逐文件 + 空目录 + 清台账', async () => {
  const h = harness()
  await installed(h)
  assert.deepEqual(h.rootEntries(), ['foo'])

  const dry = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo', dryRun: true } })
  assert.equal(dry.status, 200)
  assert.equal(dry.body.dryRun, true)
  assert.deepEqual(h.rootEntries(), ['foo'], 'dryRun 不得动盘')

  const before = h.invalidations()
  const out = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo', sourceId: h.source.id } })
  assert.equal(out.status, 200)
  assert.equal(out.body.ok, true)
  assert.equal(out.body.dirRemoved, true)
  assert.equal(out.body.linkRemoved, false)
  assert.equal(out.body.ledgerRemoved, true)
  assert.deepEqual(h.rootEntries(), [])
  assert.deepEqual(readInstalls(h.config).installs, [])
  assert.equal(h.invalidations(), before + 1, '卸载后必须 invalidate()')
})

test('uninstall：被用户改过的文件默认保留，force 才删净', async () => {
  const h = harness()
  await installed(h)
  writeFileSync(join(h.rootPath, 'foo', 'helper.md'), '我自己改的\n', 'utf8')

  const soft = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo' } })
  assert.equal(soft.status, 200)
  assert.deepEqual(soft.body.kept, ['helper.md'], '改过的文件不能借卸载悄悄删')
  assert.equal(soft.body.dirRemoved, false)
  assert.equal(soft.body.ledgerRemoved, false, '有残留就得留着台账，给用户事后收尾的线索')
  assert.equal(readInstalls(h.config).installs.length, 1)
  assert.equal(existsSync(join(h.rootPath, 'foo', 'SKILL.md')), false, '没改过的照常删')
  assert.equal(existsSync(join(h.rootPath, 'foo', 'helper.md')), true)

  const forced = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo', force: true } })
  assert.equal(forced.status, 200)
  assert.equal(forced.body.ledgerRemoved, true)
  assert.equal(existsSync(join(h.rootPath, 'foo', 'helper.md')), false)
  assert.deepEqual(readInstalls(h.config).installs, [])
})

test('卸载会把台账记过的嵌套空目录一起收掉（不留 templates/ 空壳）', async () => {
  const h = harness()
  const dir = join(h.rootPath, 'nested')
  mkdirSync(join(dir, 'templates'), { recursive: true })
  const viewer = '<p>x</p>\n'
  writeFileSync(join(dir, 'SKILL.md'), BODY, 'utf8')
  writeFileSync(join(dir, 'templates', 'viewer.html'), viewer, 'utf8')
  upsertInstall(h.config, {
    sourceId: h.source.id, name: 'nested', commitSha: SHA, mode: 'copy', targetRoot: 'user-dsh', path: dir,
    files: [{ path: 'SKILL.md', sha256: sha(BODY) }, { path: 'templates/viewer.html', sha256: sha(viewer) }],
  })

  const out = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'nested' } })
  assert.equal(out.status, 200)
  assert.equal(out.body.dirRemoved, true, JSON.stringify(out.body))
  assert.equal(existsSync(dir), false, '连空掉的 templates/ 与条目目录一起收掉')
  assert.deepEqual(readInstalls(h.config).installs, [])
})

test('uninstall：旧台账无文件清单且目录有额外文件 → 409 且零删除', async () => {
  const h = harness()
  upsertInstall(h.config, {
    sourceId: h.source.id, name: 'foo', commitSha: SHA, mode: 'copy',
    targetRoot: 'user-dsh', path: join(h.rootPath, 'foo'), files: [],
  })
  mkdirSync(join(h.rootPath, 'foo'), { recursive: true })
  writeFileSync(join(h.rootPath, 'foo', 'SKILL.md'), BODY, 'utf8')
  writeFileSync(join(h.rootPath, 'foo', 'mine.txt'), '我写的\n', 'utf8')

  const out = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo' } })
  assert.equal(out.status, 409)
  assert.equal(out.body.error, 'ledger-incomplete')
  assert.equal(existsSync(join(h.rootPath, 'foo', 'mine.txt')), true)
  assert.equal(existsSync(join(h.rootPath, 'foo', 'SKILL.md')), true)
})

test('uninstall：link 态只摘入口，目标 SKILL.md 仍可读', async () => {
  const h = harness()
  const target = join(h.dshHome, 'elsewhere', 'foo')
  mkdirSync(target, { recursive: true })
  writeFileSync(join(target, 'SKILL.md'), BODY, 'utf8')
  const link = join(h.rootPath, 'foo')
  try {
    symlinkSync(target, link, 'junction')
  } catch {
    symlinkSync(target, link, 'dir')
  }
  upsertInstall(h.config, {
    sourceId: h.source.id, name: 'foo', commitSha: SHA, mode: 'link',
    targetRoot: 'user-dsh', path: link, files: [{ path: 'SKILL.md', sha256: sha(BODY) }],
  })

  const out = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo' } })
  assert.equal(out.status, 200)
  assert.equal(out.body.linkRemoved, true)
  assert.equal(existsSync(link), false, '入口摘掉')
  assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), BODY, '目标零写入')
  assert.deepEqual(readInstalls(h.config).installs, [])
})

test('uninstall：目录已被手工删 → 只清台账（ledgerOnly），不报 500', async () => {
  const h = harness()
  await installed(h)
  rmSync(join(h.rootPath, 'foo'), { recursive: true, force: true })

  const out = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'foo' } })
  assert.equal(out.status, 200)
  assert.equal(out.body.ledgerOnly, true)
  assert.deepEqual(readInstalls(h.config).installs, [])
})

test('uninstall：没装过 → 404 install-not-found；缺 name → 400', async () => {
  const h = harness()
  const none = await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: { name: 'ghost' } })
  assert.equal(none.status, 404)
  assert.equal(none.body.error, 'install-not-found')
  assert.equal((await call(h.handlers.uninstall, '/market/uninstall', { method: 'POST', body: {} })).status, 400)
})

// ---------------------------------------------------------------- 长任务与取消
test('install-apply async：202 立返 jobId，跑完 job 到 done 且台账落定', async () => {
  resetJobs()
  const h = harness()
  const pv = await preview(h)
  const out = await call(h.handlers.installApply, '/market/install-apply', { method: 'POST', body: { previewToken: pv.body.previewToken, async: true } })
  assert.equal(out.status, 202)
  assert.match(out.body.jobId, /^j-[0-9a-f]{10}$/)
  assert.equal(out.body.job.state, 'running')

  const job = await waitJob(out.body.jobId)
  assert.equal(job.state, 'done', JSON.stringify(job))
  assert.equal(job.stage, 'done')
  assert.equal(job.progress.total >= 1, true)
  assert.deepEqual(h.rootEntries(), ['foo'])
  assert.equal(readInstalls(h.config).installs.length, 1)
  assert.equal(h.invalidations(), 1)
  resetJobs()
})

test('job 取消：抓取中途叫停 → canceled，盘上与台账零残留', async () => {
  resetJobs()
  const h = harness()
  const pv = await preview(h)
  // 重数网络次数，让「第 2 次抓取（列目录）时取消」在预期内
  h.state.fetches = 0
  h.state.cancelAt = 2
  const out = await call(h.handlers.installApply, '/market/install-apply', { method: 'POST', body: { previewToken: pv.body.previewToken, async: true } })
  h.state.jobId = out.body.jobId

  const job = await waitJob(out.body.jobId)
  assert.equal(job.state, 'canceled', JSON.stringify(job))
  assert.equal(job.reason, 'canceled')
  assert.deepEqual(h.rootEntries(), [], '取消发生在写入之前，盘上必须干净')
  assert.equal(existsSync(installsFile(h.config)), false, '台账不该有残留')
  assert.equal(h.invalidations(), 0)
  resetJobs()
})

test('GET /market/jobs：列表可查、未知 id 404；终态 job 不能再取消', async () => {
  resetJobs()
  const h = harness()
  const pv = await preview(h)
  const out = await call(h.handlers.installApply, '/market/install-apply', { method: 'POST', body: { previewToken: pv.body.previewToken, async: true } })
  const job = await waitJob(out.body.jobId)

  const one = await call(h.handlers.jobs, `/market/jobs?id=${job.id}`)
  assert.equal(one.status, 200)
  assert.equal(one.body.job.id, job.id)
  assert.equal(one.body.job.state, 'done')

  const list = await call(h.handlers.jobs, '/market/jobs')
  assert.ok(list.body.jobs.some(item => item.id === job.id))

  const missing = await call(h.handlers.jobs, '/market/jobs?id=j-nope')
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error, 'job-not-found')

  const late = await call(h.handlers.jobCancel, '/market/jobs/cancel', { method: 'POST', body: { id: job.id } })
  assert.equal(late.status, 409, '已收尾的任务不存在"取消成功"')
  assert.equal(late.body.error, 'job-not-running')
  assert.equal((await call(h.handlers.jobCancel, '/market/jobs/cancel', { method: 'POST', body: {} })).status, 400)
  assert.equal((await call(h.handlers.jobCancel, '/market/jobs/cancel', { method: 'POST', body: { id: 'j-nope' } })).status, 404)
  resetJobs()
})

test('job 槽位有界：跑满后新安装 429 too-many-jobs，收尾后槽位真的回收', async () => {
  resetJobs()
  const h = harness()
  // 直接占满活钉槽位（走路由并发难控制时序，这里按模块 API 占位）
  const { createJob } = await import('../src/market/jobs.js')
  const holders = []
  for (let i = 0; i < JOB_MAX_ACTIVE; i += 1) holders.push(createJob({ kind: 'install', label: `占位${i}` }))
  assert.equal(holders.length, JOB_MAX_ACTIVE)
  assert.ok(holders.every(item => item !== null && item.state === 'running'), '占位任务必须真的算在跑')

  const pv = await preview(h)
  const blocked = await call(h.handlers.installApply, '/market/install-apply', { method: 'POST', body: { previewToken: pv.body.previewToken, async: true } })
  assert.equal(blocked.status, 429)
  assert.equal(blocked.body.error, 'too-many-jobs')
  assert.equal(blocked.body.jobId, undefined, '拒建就不能半开一个任务')
  assert.deepEqual(h.rootEntries(), [])

  for (const job of holders) {
    const { finishJob } = await import('../src/market/jobs.js')
    finishJob(job.id, { state: 'done' })
  }
  const pv2 = await preview(h)
  const after = await call(h.handlers.installApply, '/market/install-apply', { method: 'POST', body: { previewToken: pv2.body.previewToken, async: true } })
  assert.equal(after.status, 202, '槽位释放后应能继续建任务')
  await waitJob(after.body.jobId)
  resetJobs()
})
