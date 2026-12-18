/**
 * 市场源适配器注册表（findings §6「源」行）。
 *
 * 内核唯一，市场只是「索引层」：适配器只回答「这个源里有哪些条目」「某条目的正文是什么」，
 * 不碰落盘（落盘走 `install.js` + 后续的 `preview-skill-install.js`）。
 * 这样 vault 线（跨工具汇总）以后能直接复用同一份 catalog，不必第二套索引逻辑。
 *
 * 抓取纪律（`0.9.0-rc.0` 只实现 github-repo）：
 * - **manifest 优先**：仓库根 `.dsh/skills.json` 声明条目 → 省 API 配额，条目自带 license/version/tags；
 *   没有 manifest 才回落 `git/trees?recursive=1` 扫 `SKILL.md`。
 * - 单技能按需取（tree + raw），**不整仓 zip**：8MB 上限按条目而非按仓，monorepo 不会一次打满。
 * - 只走 `fetch.js` 的 host 白名单；只读文本；不执行仓库里的任何脚本。
 */
import { fetchJson, fetchText, mirrorUrl } from './fetch.js'
import { isTransientFetchReason } from './fetch-retry.js'

/** raw.githubusercontent is probed once with a short timeout; stalls fall through to the jsDelivr mirror. */
const RAW_FIRST_TIMEOUT_MS = 6_000
const MIRROR_TIMEOUT_MS = 10_000

function shouldTryMirror(reason) {
  return reason === 'not-found' || isTransientFetchReason(reason)
}

/** 目录条目上限（超出即 `truncated`，不静默丢）。 */
export const ADAPTER_LIMITS = Object.freeze({
  listEntries: 200,
  manifestPaths: ['.dsh/skills.json', 'skills.index.json'],
})

/** api.github.com 的递归树端点（sha 已钉死，不会跟随 ref 漂移）。 */
export function treeUrl({ owner, repo, sha }) {
  return `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(sha)}?recursive=1`
}

/** raw.githubusercontent.com 的单文件端点。 */
export function rawUrl({ owner, repo, sha, path }) {
  const clean = String(path).replace(/^\/+/, '')
  return `https://raw.githubusercontent.com/${owner}/${repo}/${sha}/${clean}`
}

/** 路径形如 `skills/foo/SKILL.md` → `skills/foo`（大小写不敏感，与解包口径一致）。 */
function skillDirOf(path) {
  const parts = String(path).split('/')
  const last = parts[parts.length - 1]
  if (parts.length < 2 || !last.toLowerCase().endsWith('skill.md')) return null
  return parts.slice(0, -1).join('/')
}

/**
 * manifest → 条目清单。缺 `name` 的条目直接丢（宁缺勿假），并回报丢弃数。
 * @returns {{ ok: true, entries: Array<object>, dropped: number } | { ok: false, reason: string }}
 */
export function parseManifest(payload) {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.skills) ? payload.skills
    : null
  if (list === null) return { ok: false, reason: 'manifest-shape' }

  const entries = []
  let dropped = 0
  for (const item of list) {
    const name = typeof item?.name === 'string' ? item.name.trim() : ''
    if (name === '') {
      dropped += 1
      continue
    }
    const pathInRepo = typeof item?.path === 'string' && item.path !== ''
      ? item.path.replace(/^\/+/, '').replace(/\/+$/, '')
      : `skills/${name}`
    entries.push({
      name,
      displayName: typeof item.displayName === 'string' && item.displayName !== '' ? item.displayName : name,
      description: typeof item.description === 'string' ? item.description : '',
      pathInRepo,
      ...(typeof item.license === 'string' ? { license: item.license } : {}),
      ...(typeof item.version === 'string' ? { version: item.version } : {}),
      ...(Array.isArray(item.tags) ? { tags: item.tags.filter(x => typeof x === 'string') } : {}),
      // Optional per-locale copy: passed through raw here and validated/normalized in catalog.js.
      ...(item.i18n !== null && typeof item.i18n === 'object' && !Array.isArray(item.i18n) ? { i18n: item.i18n } : {}),
    })
    if (entries.length >= ADAPTER_LIMITS.listEntries) break
  }
  return { ok: true, entries, dropped, truncated: list.length > entries.length + dropped }
}

/**
 * `git/trees?recursive=1` → 条目清单（无 manifest 的回落路径）。
 * GitHub 对截断的树会置 `truncated:true`，必须透传，否则「少了几条」是静默失败。
 */
export function parseTree(payload) {
  if (payload === null || typeof payload !== 'object') return { ok: false, reason: 'tree-shape' }
  if (!Array.isArray(payload.tree)) return { ok: false, reason: 'tree-shape' }

  const seen = new Set()
  const entries = []
  const blobs = []
  let skippedHidden = 0
  for (const node of payload.tree) {
    if (node?.type !== 'blob' || typeof node.path !== 'string') continue
    blobs.push(node.path)
    // 隐藏目录（含 `.disabled/`）与顶层裸 SKILL.md 不算条目：与宿主 discoverRoot 同口径
    if (node.path.split('/').some(seg => seg.startsWith('.') && seg !== '')) {
      skippedHidden += 1
      continue
    }
    const dir = skillDirOf(node.path)
    if (dir === null || dir === '') continue
    const key = dir.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const name = dir.split('/').pop()
    entries.push({
      name,
      displayName: name,
      description: '',
      pathInRepo: dir,
      ...(Number.isFinite(node.size) ? { bytes: node.size } : {}),
    })
    if (entries.length >= ADAPTER_LIMITS.listEntries) break
  }
  return {
    ok: true,
    entries: entries.map(item => ({
      ...item,
      // `files` = 该目录下的文件个数（含 SKILL.md 本身）：目录列里的「体积/文件数」与
      // 安装时要不要拓附属资源，都靠这个计数
      files: blobs.filter(path => path.startsWith(`${item.pathInRepo}/`)).length,
    })),
    blobs,
    truncated: payload.truncated === true,
    dropped: skippedHidden,
  }
}

/** GitHub 仓库源适配器：manifest 优先，tree 回落。 */
export const githubAdapter = {
  id: 'github-repo',

  /**
   * @param {{owner:string,repo:string,commitSha:string}} source
   * @param {{fetchImpl?:Function}} [deps]
   * @returns {Promise<{ok:true, via:'manifest'|'tree', entries:Array<object>, truncated?:boolean, dropped?:number} | {ok:false, reason:string}>}
   */
  async list(source, deps = {}) {
    const fetchImpl = deps.fetchImpl ?? globalThis.fetch
    const base = { owner: source.owner, repo: source.repo, sha: source.commitSha }

    for (const manifest of ADAPTER_LIMITS.manifestPaths) {
      let got = await fetchJson(rawUrl({ ...base, path: manifest }), fetchImpl, undefined, { retry: false, timeoutMs: RAW_FIRST_TIMEOUT_MS })
      if (!got.ok && shouldTryMirror(got.reason)) {
        const mirrored = await fetchJson(mirrorUrl({ ...base, path: manifest }), fetchImpl, undefined, { timeoutMs: MIRROR_TIMEOUT_MS })
        if (mirrored.ok) got = mirrored
      }
      if (!got.ok) continue
      const parsed = parseManifest(got.value)
      if (parsed.ok && parsed.entries.length > 0) {
        return { ok: true, via: 'manifest', entries: parsed.entries, truncated: parsed.truncated, dropped: parsed.dropped }
      }
    }

    const got = await fetchJson(treeUrl(base), fetchImpl)
    if (!got.ok) return { ok: false, reason: got.reason, message: got.message }
    const parsed = parseTree(got.value)
    if (!parsed.ok) return parsed
    // `blobs` 只给 tree 路（manifest 路没有文件清单）：安装时据此抓同目录附属资源
    return { ok: true, via: 'tree', entries: parsed.entries, blobs: parsed.blobs, truncated: parsed.truncated, dropped: parsed.dropped }
  },

  /**
   * 取单条目的 SKILL.md 正文（按条目计量，不拉整仓）。
   * @returns {Promise<{ok:true, content:string, sha256:string, bytes:number} | {ok:false, reason:string}>}
   */
  async resolve(source, entry, deps = {}) {
    const fetchImpl = deps.fetchImpl ?? globalThis.fetch
    const path = `${String(entry.pathInRepo).replace(/\/+$/, '')}/SKILL.md`
    const base = { owner: source.owner, repo: source.repo, sha: source.commitSha, path }
    // Raw GitHub is the primary source. One short probe only: when raw stalls, the
    // pinned-commit jsDelivr mirror keeps descriptions/audit from going pending for minutes.
    const got = await fetchText(rawUrl(base), fetchImpl, undefined, { retry: false, timeoutMs: RAW_FIRST_TIMEOUT_MS })
    if (got.ok) return { ok: true, content: got.value, sha256: got.sha256, bytes: got.bytes }
    if (shouldTryMirror(got.reason)) {
      const mirrored = await fetchText(mirrorUrl(base), fetchImpl, undefined, { timeoutMs: MIRROR_TIMEOUT_MS })
      if (mirrored.ok) return { ok: true, content: mirrored.value, sha256: mirrored.sha256, bytes: mirrored.bytes }
    }
    return { ok: false, reason: got.reason, message: got.message }
  },
}

// ---- 注册表 ------------------------------------------------------------------

const registry = new Map()

/** 注册适配器（同 id 覆盖，便于测试替换）。 */
export function registerAdapter(adapter) {
  if (adapter === null || typeof adapter !== 'object') return { ok: false, reason: 'adapter-not-object' }
  if (typeof adapter.id !== 'string' || adapter.id === '') return { ok: false, reason: 'adapter-missing-id' }
  if (typeof adapter.list !== 'function' || typeof adapter.resolve !== 'function') {
    return { ok: false, reason: 'adapter-missing-methods' }
  }
  registry.set(adapter.id, adapter)
  return { ok: true, id: adapter.id }
}

export function getAdapter(id) {
  return registry.get(id) ?? null
}

export function listAdapters() {
  return [...registry.keys()]
}

registerAdapter(githubAdapter)

/** 源 → 适配器 id（当前只有 GitHub；rc.3 起按源类型分派）。 */
export function adapterForSource(source) {
  if (typeof source?.owner === 'string' && typeof source?.repo === 'string') return githubAdapter
  return null
}