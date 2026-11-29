/**
 * 仓库源模型（findings：ref + commitSha 双存，id 由 hash 推导）。
 *
 * 关键设计：
 * - `ref` 是用户可读的（`main` / `v1.2.0`），`commitSha` 是钉死的实际提交。
 *   只存 ref 会在上游推进后悄悄改变内容（浮动 ref 事故），只存 sha 又没法更新。
 * - `id` 由内容 hash 推导而非随机 UUID：状态文件被篡改时 id 重算不出来，
 *   加载即失败 —— 这正是我们想要的（宁可拒绝，不要静默接受被改过的状态）。
 */
import { createHash } from 'node:crypto'

/** 一个仓库源的规范化形状。 */
export function makeSource({ owner, repo, ref, commitSha }) {
  const normalized = {
    owner: String(owner ?? '').trim(),
    repo: String(repo ?? '').trim(),
    ref: String(ref ?? 'HEAD').trim(),
    commitSha: String(commitSha ?? '').trim().toLowerCase(),
  }
  return { ...normalized, id: deriveId(normalized) }
}

/** id = hash(owner/repo@ref#sha) 的前 16 位。改任一字段 id 就变。 */
export function deriveId({ owner, repo, ref, commitSha }) {
  const material = `${owner}/${repo}@${ref}#${commitSha}`
  return createHash('sha256').update(material).digest('hex').slice(0, 16)
}

/** sha 形状校验：完整 40 位或短 7-40 位十六进制。 */
export function isCommitSha(value) {
  return typeof value === 'string' && /^[0-9a-f]{7,40}$/i.test(value)
}

/** 校验并解析一个持久化的源记录；id 不匹配即拒绝（篡改检测）。 */
export function loadSource(record) {
  if (record === null || typeof record !== 'object') {
    return { ok: false, reason: 'not-an-object' }
  }
  const { owner, repo, ref, commitSha, id } = record
  if (typeof owner !== 'string' || owner === '') return { ok: false, reason: 'missing-owner' }
  if (typeof repo !== 'string' || repo === '') return { ok: false, reason: 'missing-repo' }
  if (!isCommitSha(commitSha)) return { ok: false, reason: 'invalid-sha' }

  const expected = deriveId({ owner, repo, ref, commitSha })
  if (id !== expected) {
    return { ok: false, reason: 'id-mismatch', expected, actual: id }
  }
  return { ok: true, source: { owner, repo, ref, commitSha, id: expected } }
}

/** 序列化一组源（稳定排序，便于 diff）。 */
export function serializeSources(sources) {
  return JSON.stringify(
    [...sources].sort((a, b) => a.id.localeCompare(b.id)),
    null,
    2,
  )
}

/**
 * 比较「已安装的钉死 sha」与「远端最新 sha」。
 * 两者不同即视为有更新 —— 但**不自动同步**，由用户决定。
 */
export function checkUpdate(installedSha, remoteSha) {
  if (!isCommitSha(installedSha) || !isCommitSha(remoteSha)) {
    return { ok: false, reason: 'invalid-sha', updateAvailable: null }
  }
  const installed = installedSha.toLowerCase()
  const remote = remoteSha.toLowerCase()
  return {
    ok: true,
    updateAvailable: installed !== remote,
    installedSha: installed,
    remoteSha: remote,
  }
}

/** 同步：对齐到钉住的目标 sha，而不是跟随 ref 漂移。 */
export function applySync(source, remoteSha) {
  if (!isCommitSha(remoteSha)) {
    return { ok: false, reason: 'invalid-sha' }
  }
  const next = makeSource({
    owner: source.owner,
    repo: source.repo,
    ref: source.ref,
    commitSha: remoteSha,
  })
  return { ok: true, source: next, changed: next.id !== source.id }
}
