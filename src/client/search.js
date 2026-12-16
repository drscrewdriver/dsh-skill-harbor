/**
 * 技能列表检索与排序（0.9.63 切片）。
 *
 * 纯函数，不碰 DOM：面板现在把过滤写在 757 行的 renderTable 里，既测不了也没法复用。
 * 三条约定来自真实数据：
 * - 行字段是「松散」的（旧服务端/假回包会缺键），所以判空一律走 `== null`，
 *   写 `!== null` 会让 `undefined !== null` 为真、下一行读 undefined.source 抛穿整表；
 * - 查询按**空白分词、全部命中**（AND）：一个词搜「技能 港湾」不该被当成整串；
 * - 中文不分词也能命中（子串匹配），大小写不敏感（技能名里既有 `MCP` 也有 `mcp`）。
 */

/** 排序键白名单：未知键一律回落到 name，绝不拿用户字符串去拼比较函数。 */
export const SORT_KEYS = ['name', 'size', 'updated']

export const DEFAULT_SORT = 'name'

function text(value) {
  return typeof value === 'string' ? value : ''
}

function haystack(row) {
  // 名字/描述/路径一起搜：用户记得的往往是路径尾段（`vault/ssot`），不是标题
  return [text(row?.name), text(row?.description), text(row?.path)].join('\n').toLowerCase()
}

function termsOf(query) {
  return text(query).trim().toLowerCase().split(/\s+/).filter((term) => term !== '')
}

/**
 * 过滤：查询（AND 分词）＋ 来源 ＋ 文件态，任一不满足即出局。
 * @param {Array<object>} list
 * @param {{ query?: string, source?: string, state?: string }} [filter]
 * @returns {Array<object>} 新数组（不改入参）
 */
export function filterSkills(list, filter = {}) {
  const rows = Array.isArray(list) ? list : []
  const terms = termsOf(filter?.query)
  const source = text(filter?.source)
  const state = text(filter?.state)
  return rows.filter((row) => {
    if (row === null || row === undefined || typeof row !== 'object') return false
    if (source !== '' && text(row.source) !== source) return false
    if (state !== '' && text(row.fileState) !== state) return false
    if (terms.length === 0) return true
    const hay = haystack(row)
    return terms.every((term) => hay.includes(term))
  })
}

function sizeOf(row) {
  const raw = row?.announcementChars ?? row?.size
  const num = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(num) ? num : 0
}

function updatedOf(row) {
  const raw = row?.updatedAt ?? row?.mtime
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0
  if (typeof raw === 'string' && raw !== '') {
    const at = Date.parse(raw)
    return Number.isFinite(at) ? at : 0
  }
  return 0
}

/**
 * 排序：键走白名单，未知键回落 name；同值时用 name 兜底，保证结果稳定（测试可复现）。
 * @param {Array<object>} list
 * @param {string} [key] name|size|updated
 * @param {'asc'|'desc'} [direction]
 */
export function sortSkills(list, key = DEFAULT_SORT, direction = 'asc') {
  const rows = Array.isArray(list) ? list.slice() : []
  const field = SORT_KEYS.includes(key) ? key : DEFAULT_SORT
  const sign = direction === 'desc' ? -1 : 1
  const byName = (a, b) => text(a?.name).localeCompare(text(b?.name))
  rows.sort((a, b) => {
    let delta = 0
    if (field === 'name') delta = byName(a, b)
    else if (field === 'size') delta = sizeOf(a) - sizeOf(b)
    else delta = updatedOf(a) - updatedOf(b)
    if (delta === 0) delta = byName(a, b)
    return delta * sign
  })
  return rows
}

/** 一步到位：过滤后排序，面板一行调用即可。 */
export function selectSkills(list, filter = {}, sort = DEFAULT_SORT, direction = 'asc') {
  return sortSkills(filterSkills(list, filter), sort, direction)
}
