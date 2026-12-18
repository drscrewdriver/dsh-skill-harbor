/**
 * 仓库抓取与更新检查。
 *
 * 安全纪律：
 * - 只接受 http(s)，且只拼接受信主机（GitHub 系）——不跟随任意 URL
 * - 归档下载后**不执行任何仓库代码**，只解包 + 审计
 * - 更新检查只读 ref → sha 的映射，不改盘
 * - 瞬时传输失败（超时 / 连接重置 / 5xx / 429）做有界重试；4xx 与超限不重试
 */
import { createHash } from 'node:crypto'

import { isCommitSha, makeSource, checkUpdate, applySync } from './source.js'
import { FETCH_RETRY_DELAYS_MS, retryTransientFetch } from './fetch-retry.js'

/** 允许的主机白名单（不跟随任意 URL）。 */
export const ALLOWED_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'codeload.github.com',
  'raw.githubusercontent.com',
  // jsDelivr mirrors pinned GitHub commit files when raw.githubusercontent is unreachable.
  'cdn.jsdelivr.net',
])

const FETCH_TIMEOUT_MS = 20_000
const MAX_ARCHIVE_BYTES = 8 * 1024 * 1024
/** 校验并构造一个 GitHub 归档 URL；非白名单主机一律拒绝。 */
export function archiveUrl({ owner, repo, sha }) {
  if (!isCommitSha(sha)) return { ok: false, reason: 'invalid-sha' }
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    return { ok: false, reason: 'invalid-owner-or-repo' }
  }
  const host = 'codeload.github.com'
  if (!ALLOWED_HOSTS.has(host)) return { ok: false, reason: 'host-not-allowed' }
  return { ok: true, url: `https://${host}/${owner}/${repo}/zip/${sha}` }
}

/** jsDelivr mirror of an immutable GitHub commit file (fallback when raw is unreachable). */
export function mirrorUrl({ owner, repo, sha, path }) {
  const clean = String(path).replace(/^\/+/, '')
  return `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${sha}/${clean}`
}

/** 校验一个远端 URL 是否可信。 */
export function isAllowedUrl(raw) {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return false
    return ALLOWED_HOSTS.has(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

/**
 * 下载归档到内存（带超时、体积上限与瞬时失败重试）。
 * @returns {{ ok: true, buffer: Buffer, sha256: string } | { ok: false, reason: string }}
 */
export async function fetchArchive(url, fetchImpl = globalThis.fetch) {
  if (!isAllowedUrl(url)) return { ok: false, reason: 'url-not-allowed' }
  if (typeof fetchImpl !== 'function') return { ok: false, reason: 'fetch-unavailable' }
  return retryTransientFetch(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    try {
      const response = await fetchImpl(url, { signal: controller.signal, redirect: 'follow' })
      if (!response.ok) return { ok: false, reason: `http-${response.status}` }
      const declared = Number(response.headers?.get?.('content-length') ?? '0')
      if (declared > MAX_ARCHIVE_BYTES) return { ok: false, reason: 'archive-too-large', declared }
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length > MAX_ARCHIVE_BYTES) return { ok: false, reason: 'archive-too-large', actual: buffer.length }
      return { ok: true, buffer, sha256: createHash('sha256').update(buffer).digest('hex') }
    } catch (error) {
      const reason = error?.name === 'AbortError' ? 'timeout' : 'fetch-failed'
      return { ok: false, reason, message: String(error?.message ?? error) }
    } finally {
      clearTimeout(timer)
    }
  })
}

/**
 * 目录用的轻抓取：JSON / 单文件文本。同样只走白名单主机 + 超时 + 体积上限。
 * 归档下载（`fetchArchive`）用于整仓 zip；这里用于 manifest / tree / 单技能 SKILL.md，
 * 按条目计量，避免大仓一次打满 8MB（findings §6「抓取」行）。
 */
export const LIST_LIMITS = Object.freeze({
  jsonBytes: 1024 * 1024,
  textBytes: 256 * 1024,
})

/** 跟随重定向后仍要落在白名单主机上（302 打到第三方 = 拒）。 */
function redirectSafe(response) {
  const finalUrl = response?.url
  if (typeof finalUrl !== 'string' || finalUrl === '') return { ok: true }
  return isAllowedUrl(finalUrl) ? { ok: true } : { ok: false, reason: 'redirect-host-not-allowed' }
}

async function grab(url, fetchImpl, maxBytes, as, options = {}) {
  if (!isAllowedUrl(url)) return { ok: false, reason: 'url-not-allowed' }
  if (typeof fetchImpl !== 'function') return { ok: false, reason: 'fetch-unavailable' }
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : FETCH_TIMEOUT_MS
  const delays = options.retry === false ? [] : (Array.isArray(options.retryDelaysMs) ? options.retryDelaysMs : FETCH_RETRY_DELAYS_MS)
  return retryTransientFetch(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetchImpl(url, {
        signal: controller.signal,
        redirect: 'follow',
        headers: { accept: as === 'json' ? 'application/vnd.github+json' : 'text/plain' },
      })
      if (response.status === 404) return { ok: false, reason: 'not-found' }
      if (!response.ok) return { ok: false, reason: `http-${response.status}` }
      const hop = redirectSafe(response)
      if (!hop.ok) return hop
      const declared = Number(response.headers?.get?.('content-length') ?? '0')
      if (declared > maxBytes) return { ok: false, reason: 'payload-too-large', declared }
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length > maxBytes) return { ok: false, reason: 'payload-too-large', actual: buffer.length }
      const sha256 = createHash('sha256').update(buffer).digest('hex')
      if (as === 'json') {
        try {
          return { ok: true, value: JSON.parse(buffer.toString('utf8')), sha256, bytes: buffer.length }
        } catch {
          return { ok: false, reason: 'invalid-json' }
        }
      }
      return { ok: true, value: buffer.toString('utf8'), sha256, bytes: buffer.length }
    } catch (error) {
      const reason = error?.name === 'AbortError' ? 'timeout' : 'fetch-failed'
      return { ok: false, reason, message: String(error?.message ?? error) }
    } finally {
      clearTimeout(timer)
    }
  }, delays)
}

export function fetchJson(url, fetchImpl = globalThis.fetch, maxBytes = LIST_LIMITS.jsonBytes, options = {}) {
  return grab(url, fetchImpl, maxBytes, 'json', options)
}

export function fetchText(url, fetchImpl = globalThis.fetch, maxBytes = LIST_LIMITS.textBytes, options = {}) {
  return grab(url, fetchImpl, maxBytes, 'text', options)
}

/** 解析 GitHub commit API 的响应，取出完整 sha。 */
export function parseCommitResponse(payload) {
  if (payload === null || typeof payload !== 'object') {
    return { ok: false, reason: 'not-an-object' }
  }
  const sha = payload.sha
  if (!isCommitSha(sha)) return { ok: false, reason: 'invalid-sha' }
  return { ok: true, sha: String(sha).toLowerCase() }
}

/** 由一次成功的 ref 解析生成钉死的源记录。 */
export function sourceFromResolve({ owner, repo, ref, sha }) {
  if (!isCommitSha(sha)) return { ok: false, reason: 'invalid-sha' }
  return { ok: true, source: makeSource({ owner, repo, ref, commitSha: sha }) }
}

export { checkUpdate, applySync }
