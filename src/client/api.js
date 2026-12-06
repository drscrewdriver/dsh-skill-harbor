/**
 * 客户端唯一 fetch 出口。
 *
 * 必须按 `document.baseURI` 解析 —— 反代带路径前缀（如 `/app/dsh/`）部署时，
 * 写死 `/api/...` 会打到站点根而不是应用根，全部 404。
 */
import { LOCALES } from './locales.js'

export const API_PREFIX = '/dsh-skill-harbor/api'
export const CSRF_HEADER = 'x-dsh-skill-harbor'

/**
 * 相对路径 → 绝对 URL，锚定到 document.baseURI。
 * 非 `/` 开头或无 document 环境时原样返回。
 */
export function resolveApiUrl(path) {
  if (typeof path !== 'string') return String(path)
  try {
    if (path.startsWith('/') && typeof document !== 'undefined' && document.baseURI) {
      return new URL(path.slice(1), document.baseURI).href
    }
  } catch {
    /* 落到原样返回 */
  }
  return path
}

async function request(path, options = {}) {
  const url = resolveApiUrl(`${API_PREFIX}${path}`)
  const method = options.method ?? 'GET'
  const timeoutMs = options.timeoutMs ?? 0

  const headers = { ...options.headers }
  if (method !== 'GET' && method !== 'HEAD') {
    // 写方法必须带自定义头；跨站表单设不了这个头
    headers[CSRF_HEADER] = '1'
    if (options.body !== undefined) headers['content-type'] = 'application/json'
  }

  // 只给显式点名 timeoutMs 的读取套上限：真机 desktop 出现过首屏请求**永不返回**
  // （Electron 协议处理器还没就绪时发出的那一枪），界面就永久停在「加载中…」。挂住
  // 必须能变成明确错误，上层才谈得上重试。安装/预览这类本来就要几十秒的请求不套。
  const signal = timeoutMs > 0 && typeof AbortSignal?.timeout === 'function'
    ? AbortSignal.timeout(timeoutMs)
    : undefined

  const response = await fetch(url, {
    method,
    headers,
    credentials: 'same-origin',
    ...signal === undefined ? {} : { signal },
    ...options.body === undefined ? {} : { body: JSON.stringify(options.body) },
  })

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const error = new Error(payload?.message ?? payload?.error ?? `HTTP ${response.status}`)
    error.status = response.status
    error.payload = payload
    throw error
  }
  return payload
}

export const api = {
  // 首屏读取套 20s 上限：宁可明确报错并可重试，也不要界面无限等
  list: () => request('/list', { timeoutMs: 20_000 }),
  read: path => request(`/read?path=${encodeURIComponent(path)}`),
  audit: () => request('/audit'),
  budget: () => request('/budget'),
  setEnabled: (path, enabled) => request('/set-enabled', { method: 'POST', body: { path, enabled } }),
  update: (path, content) => request('/update', { method: 'POST', body: { path, content } }),
  remove: path => request('/delete', { method: 'POST', body: { path } }),
  importArchive: (archive, targetSource) =>
    request('/import', { method: 'POST', body: { archive, targetSource } }),
  // 链接/复制态技能：禁用（rc.0 起 = 入口 move 进 `.disabled/`，只动入口不碰目标）/恢复
  disableLink: name => request('/link/disable', { method: 'POST', body: { name } }),
  enableLink: name => request('/link/enable', { method: 'POST', body: { name } }),
  listDisabled: () => request('/link/disabled'),
  // 永久清理禁用库条目（链接只摘入口，真目录会删其内容）
  clearDisabled: name => request('/link/disabled', { method: 'DELETE', body: { name } }),
  // 删除链接（R1）：整个摘掉链接入口，目标目录保持原样
  deleteLink: name => request('/delete-link', { method: 'POST', body: { name } }),
  // 拖入地址：预览（只读）/ 应用（落盘）/ 历史
  dropPreview: src => request(`/drop/preview?src=${encodeURIComponent(src)}`),
  dropPreviewPost: payload => request('/drop/preview', { method: 'POST', body: payload }),
  dropApply: body => request('/drop/apply', { method: 'POST', body }),
  dropHistory: limit => request(`/drop/history?limit=${limit ?? 20}`),
  // 统筹 Vault：skill × agent 只读矩阵（0.8.0-rc.0）+ 收编（rc.1）
  vaultMatrix: () => request('/vault/matrix'),
  vaultAdoptPreview: body => request('/vault/adopt/preview', { method: 'POST', body: body ?? {} }),
  vaultAdoptApply: body => request('/vault/adopt/apply', { method: 'POST', body }),
  vaultAdoptRollback: runId => request('/vault/adopt/rollback', { method: 'POST', body: { runId } }),
  // 市场目录（0.9.0-rc.0，只读）：聚合浏览 + 单条目详情。同样套上限，
  // 因为冷启动那一次可能撞上服务端还没就绪。
  // 超时分级（rc.5）：首屏服务端只扫 ≤2 个未缓存源，30s 够；但**显式刷新 / 选定单源**
  // 是真要把那几十条正文抓完的，拿 20s 一刀切等于让刷新永远失败。
  marketCatalog: ({ q = '', source = '', refresh = false } = {}) => {
    const parts = []
    if (q !== '') parts.push(`q=${encodeURIComponent(q)}`)
    if (source !== '') parts.push(`source=${encodeURIComponent(source)}`)
    if (refresh) parts.push('refresh=1')
    const timeoutMs = refresh || source !== '' ? 120_000 : 30_000
    return request(`/market/catalog${parts.length > 0 ? `?${parts.join('&')}` : ''}`, { timeoutMs })
  },
  // 源台账（本地读盘，零网络）：目录还没回来时先用它把下拉框填上，
  // 否则用户看到的是「空下拉 + 加载中」，误以为一个源也没有
  marketSources: () => request('/market/sources', { timeoutMs: 10_000 }),
  marketItem: (sourceId, name) =>
    request(`/market/item?sourceId=${encodeURIComponent(sourceId)}&name=${encodeURIComponent(name)}`),
  // 市场安装（0.9.0-rc.1）：两段式，预览零写盘只给 token，apply 才落盘
  marketInstallPreview: body => request('/market/install-preview', { method: 'POST', body }),
  marketInstallApply: body => request('/market/install-apply', { method: 'POST', body }),
  marketInstalls: () => request('/market/installs'),
  // 市场更新/卸载/长任务（0.9.0-rc.2）
  marketUpdateCheck: body => request('/market/update-check', { method: 'POST', body: body ?? {} }),
  marketUninstall: body => request('/market/uninstall', { method: 'POST', body }),
  marketJob: id => request(`/market/jobs?id=${encodeURIComponent(id)}`),
  marketJobCancel: id => request('/market/jobs/cancel', { method: 'POST', body: { id } }),
}

/** 取某语言的字典，缺省回落 zh。 */
export function dict(lang) {
  return LOCALES[lang] ?? LOCALES.zh
}

export { request }
