/**
 * 安装台账（`installs.json`）——市场安装的「装过什么、装到哪、是哪个 sha」。
 *
 * 为什么必须有清单（`files[]`）：只有 sha 的台账在卸载时只能整目录删，
 * 会把用户手写的同目录文件一起带走。逐文件记账后，卸载只删我们写过的路径。
 *
 * 反篡改沿用源模型的纪律：`id = hash(sourceId#name#commitSha)`，读盘时重算不符即整条丢弃
 * 并回报 `rejected`。台账损坏不阻断列表（spec 约束 5）：坏条目丢弃 + 磁盘反查标 `orphan`。
 *
 * **本模块绝不写启停态**（`MichengAI#51` 的权限扩张教训）：启用/禁用是 `.disabled/` 的事，
 * 与「从哪装的」是两本账。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync, rmSync, readdirSync, rmdirSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

import { isLinkPath, removeLink } from '../collect/disable-link.js'

const LEDGER_VERSION = 1
const MODES = new Set(['copy', 'link'])

/** 台账路径（与 sources.json 同一套 base）。 */
export function installsFile(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', 'installs.json')
}

export function deriveInstallId({ sourceId, name, commitSha }) {
  const material = `${sourceId}#${String(name).toLowerCase()}#${commitSha}`
  return createHash('sha256').update(material).digest('hex').slice(0, 16)
}

/** 内容指纹（正文级，与 archive 的 sha256 区分：这个只跟 SKILL.md 内容走）。 */
export function skillFingerprint(content) {
  return createHash('sha256').update(String(content ?? ''), 'utf8').digest('hex')
}

/** 文件清单指纹：路径 + 各自 sha256，排序后串接（与写入顺序无关，可跨次比对）。 */
export function fingerprintFiles(files) {
  const lines = (files ?? [])
    .map(f => `${String(f.path).replace(/\\/g, '/')}:${f.sha256 ?? ''}`)
    .sort()
  return createHash('sha256').update(lines.join('\n'), 'utf8').digest('hex')
}

/** 逐条校验：形状不符 / id 不符 → 丢弃并回报原因。 */
function loadRecord(record) {
  if (record === null || typeof record !== 'object') return { ok: false, reason: 'not-an-object' }
  const { id, sourceId, name, commitSha, mode, targetRoot } = record
  if (typeof sourceId !== 'string' || sourceId === '') return { ok: false, reason: 'missing-source-id' }
  if (typeof name !== 'string' || name === '') return { ok: false, reason: 'missing-name' }
  if (typeof commitSha !== 'string' || commitSha === '') return { ok: false, reason: 'missing-commit-sha' }
  if (!MODES.has(mode)) return { ok: false, reason: 'invalid-mode' }
  if (typeof targetRoot !== 'string' || targetRoot === '') return { ok: false, reason: 'missing-target-root' }
  if (!Array.isArray(record.files)) return { ok: false, reason: 'missing-files' }
  const expected = deriveInstallId({ sourceId, name, commitSha })
  if (id !== expected) return { ok: false, reason: 'id-mismatch', expected, actual: id }
  return { ok: true, record: { ...record, id: expected } }
}

export function readInstalls(config) {
  const file = installsFile(config)
  if (!existsSync(file)) return { installs: [], rejected: [] }
  let parsed
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    return { installs: [], rejected: [{ reason: 'unreadable', message: String(error?.message ?? error) }] }
  }
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.installs) ? parsed.installs : null
  if (list === null) return { installs: [], rejected: [{ reason: 'not-an-array' }] }

  const installs = []
  const rejected = []
  for (const record of list) {
    const result = loadRecord(record)
    if (result.ok) installs.push(result.record)
    else rejected.push({ reason: result.reason, name: record?.name ?? null })
  }
  return { installs, rejected }
}

/** 原子写（临时文件 + rename）。 */
export function writeInstalls(config, installs) {
  const file = installsFile(config)
  mkdirSync(dirname(file), { recursive: true })
  const payload = {
    version: LEDGER_VERSION,
    updatedAt: Date.now(),
    installs: [...installs].sort((a, b) => a.id.localeCompare(b.id)),
  }
  const temp = `${file}.tmp-${process.pid}`
  writeFileSync(temp, JSON.stringify(payload, null, 2), 'utf8')
  try {
    renameSync(temp, file)
  } catch (error) {
    try {
      if (existsSync(temp)) unlinkSync(temp)
    } catch {
      /* ignore */
    }
    throw error
  }
  return file
}

/** 落一条台账（同 id 覆盖，同 (sourceId,name) 的旧 sha 记录一并替换：一条目一版本）。 */
export function upsertInstall(config, input) {
  const record = {
    sourceId: input.sourceId,
    sourceLabel: input.sourceLabel ?? '',
    name: input.name,
    ...input.displayName === undefined ? {} : { displayName: input.displayName },
    commitSha: input.commitSha,
    ...input.ref === undefined ? {} : { ref: input.ref },
    mode: MODES.has(input.mode) ? input.mode : 'copy',
    targetRoot: input.targetRoot,
    path: input.path,
    skillFingerprint: input.skillFingerprint ?? skillFingerprint(input.content),
    sha256: input.sha256 ?? null,
    files: (input.files ?? []).map(f => ({
      path: String(f.path).replace(/\\/g, '/'),
      sha256: f.sha256 ?? null,
      ...(Number.isFinite(f.bytes) ? { bytes: f.bytes } : {}),
    })),
    at: Number.isFinite(input.at) ? input.at : Date.now(),
    state: 'installed',
  }
  record.id = deriveInstallId(record)
  record.filesSha = fingerprintFiles(record.files)

  const { installs } = readInstalls(config)
  const next = installs.filter(item => !(item.sourceId === record.sourceId && String(item.name).toLowerCase() === String(record.name).toLowerCase()))
  next.push(record)
  writeInstalls(config, next)
  return { ok: true, record }
}

export function findInstall(config, { sourceId, name }) {
  const lc = String(name ?? '').toLowerCase()
  return readInstalls(config).installs.find(item => item.sourceId === sourceId && String(item.name).toLowerCase() === lc) ?? null
}

/** 清一条台账（卸载成功后调用）。返回是否真的删过。 */
export function removeInstall(config, { sourceId, name }) {
  const lc = String(name ?? '').toLowerCase()
  const { installs } = readInstalls(config)
  const next = installs.filter(item => !(item.sourceId === sourceId && String(item.name).toLowerCase() === lc))
  if (next.length === installs.length) return { ok: false, reason: 'not-found' }
  writeInstalls(config, next)
  return { ok: true, removed: installs.length - next.length }
}

/**
 * 按台账卸载一个条目（`0.9.0-rc.2`）。**只删我们写过的路径**，
 * 而且默认不删“被人改过”的文件 —— 用户改过的内容不该被一个卸载按钮顺手带走。
 *
 * @param {object} config
 * @param {object} record 台账记录（已过 `loadRecord` 校验）
 * @param {{force?:boolean, dryRun?:boolean}} [opts] force=连改过的-sha 不符项一并删
 * @returns {{ok:boolean, reason?:string, message?:string, removed:string[], kept:string[], dirRemoved:boolean, linkRemoved:boolean}}
 */
export function uninstallRecord(config, record, opts = {}) {
  const { force = false, dryRun = false } = opts
  const removed = []
  const kept = []
  /** 台账记过但已不在盘上的（用户手工删了）：不算「拒删」，不能因此卡住台账。 */
  const absent = []

  if (record.mode === 'link') {
    // 链态：只摘入口，目标目录零写入（卸载一个链不该把人家工作目录里的东西带走）
    if (typeof record.path !== 'string' || record.path === '') {
      return { ok: false, reason: 'missing-path', removed, kept, dirRemoved: false, linkRemoved: false }
    }
    if (dryRun) return { ok: true, dryRun: true, removed: [record.path], kept, dirRemoved: false, linkRemoved: true }
    const out = removeLink(record.path)
    if (out?.ok !== true) return { ok: false, reason: out?.reason ?? 'remove-link-failed', removed, kept, dirRemoved: false, linkRemoved: false }
    return { ok: true, removed: [record.path], kept, dirRemoved: false, linkRemoved: true }
  }

  const dir = record.path
  if (typeof dir !== 'string' || dir === '' || !existsSync(dir)) {
    return { ok: false, reason: 'target-missing', removed, kept, dirRemoved: false, linkRemoved: false }
  }
  const base = resolve(dir)

  const files = Array.isArray(record.files) ? record.files : []
  if (files.length === 0) {
    // 旧台账没逐文件记账：只在目录除 SKILL.md 外没别的东西时才整删
    const extra = readdirSync(base, { recursive: true, encoding: 'utf8' })
      .map(String)
      .filter(name => name.toLowerCase() !== 'skill.md')
    if (extra.length > 0) {
      return {
        ok: false,
        reason: 'ledger-incomplete',
        message: `台账没有文件清单，且目录里有 ${extra.length} 个非 SKILL.md 条目（不猜哪些是我们的）`,
        removed, kept: extra, dirRemoved: false, linkRemoved: false,
      }
    }
    if (dryRun) return { ok: true, dryRun: true, removed: [join(base, 'SKILL.md'), base], kept, dirRemoved: true, linkRemoved: false }
    rmSync(base, { recursive: true, force: true })
    return { ok: true, removed: [join(base, 'SKILL.md'), base], kept, dirRemoved: true, linkRemoved: false }
  }

  for (const file of files) {
    const rel = String(file.path ?? '').replace(/\\/g, '/')
    if (rel === '') continue
    const abs = resolve(base, rel)
    // 纵深防御：台账被改过也不能借卸载跳出目录
    if (abs !== base && !abs.startsWith(base + sep)) {
      kept.push(rel)
      continue
    }
    if (!existsSync(abs)) {
      absent.push(rel)
      continue
    }
    if (isLinkPath(abs)) {
      // 我们把入口写成链接了？不是自己写的手，不碰
      kept.push(rel)
      continue
    }
    if (!force && typeof file.sha256 === 'string' && file.sha256 !== '') {
      let actual = null
      try {
        actual = createHash('sha256').update(readFileSync(abs)).digest('hex')
      } catch {
        actual = 'unreadable'
      }
      if (actual !== file.sha256) {
        kept.push(rel)
        continue
      }
    }
    if (dryRun) {
      removed.push(abs)
      continue
    }
    try {
      unlinkSync(abs)
      removed.push(abs)
    } catch (error) {
      return {
        ok: false,
        reason: 'delete-failed',
        message: String(error?.message ?? error),
        removed, kept, dirRemoved: false, linkRemoved: false,
      }
    }
  }

  // 先清台账记过的嵌套目录（`templates/` 之类），否则卸完留一层空壳残骸（真机冒烟实测）
  if (!dryRun && kept.length === 0) {
    const dirs = [...new Set(files
      .map(f => dirname(String(f.path ?? '').replace(/\\/g, '/')))
      .filter(rel => rel !== '.' && rel !== '' && rel !== '/'))]
      .sort((a, b) => b.split('/').length - a.split('/').length)
    for (const rel of dirs) {
      const abs = resolve(base, rel)
      if (!abs.startsWith(base + sep)) continue
      try {
        if (existsSync(abs) && readdirSync(abs).length === 0) rmdirSync(abs)
      } catch {
        /* 非空或无权限：交给下面的残留上报 */
      }
    }
  }

  // 目录空了才顺手删；不空就把残留事实上报，让用户自己决定
  let dirRemoved = false
  if (!dryRun && kept.length === 0) {
    const left = readdirSync(base)
    if (left.length === 0) {
      try {
        rmSync(base, { recursive: true, force: true })
        dirRemoved = true
      } catch {
        dirRemoved = false
      }
    }
  }

  if (kept.length > 0 && removed.length === 0 && dirRemoved === false) {
    return {
      ok: false,
      reason: 'nothing-removed',
      message: '台账里的文件要么被改过要么已不在盘上（未删任何文件）',
      removed, kept, dirRemoved, linkRemoved: false,
    }
  }
  return { ok: true, removed, kept, absent, dirRemoved, linkRemoved: false, ...(dryRun ? { dryRun: true } : {}) }
}

/**
 * 台账 × 磁盘反查：给每条加 `orphan`（入口没了）/ `modified`（我们写的文件被人改过）。
 * 只读，绝不修盘。
 *
 * @param {Array<object>} installs
 * @param {{roots?:Array<object>, observations?:Array<object>}} [snap]
 */
export function reconcileInstalls(installs, snap = {}) {
  const observations = snap.observations ?? []
  return (installs ?? []).map(record => {
    const observed = observations.find(o =>
      String(o.name).toLowerCase() === String(record.name).toLowerCase()
      && (o.source === record.targetRoot || o.path === record.path || o.linkPath === record.path),
    )

    // copy 台账的目录入口整个没了 → 直接判孤儿（不必逐文件比）
    if (record.mode === 'copy' && typeof record.path === 'string' && !existsSync(record.path)) {
      return { ...record, orphan: true, missing: [record.path], modified: false, observed: false }
    }

    const missing = []
    const modified = []
    for (const file of record.files ?? []) {
      if (typeof record.path !== 'string') {
        missing.push(file.path)
        continue
      }
      const abs = resolve(record.path, file.path)
      if (!existsSync(abs)) {
        missing.push(file.path)
        continue
      }
      // 链接入口指向别处，不跟随读（与 observe 的 writable 口径一致）
      if (isLinkPath(abs) || !file.sha256) continue
      try {
        const actual = createHash('sha256').update(readFileSync(abs)).digest('hex')
        if (actual !== file.sha256) modified.push(file.path)
      } catch {
        modified.push(file.path)
      }
    }

    return {
      ...record,
      orphan: (record.files?.length ?? 0) > 0 && missing.length === record.files.length && observed === undefined,
      missing,
      modified,
      modifiedCount: modified.length,
      observed: observed !== undefined,
    }
  })
}
