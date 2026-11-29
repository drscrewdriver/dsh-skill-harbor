/**
 * 零依赖 frontmatter 解析。
 *
 * 不引 js-yaml：技能 frontmatter 的实际形态极窄（一层标量 + 少量布尔 + 两种块标量），
 * 而 yaml 全量解析器会带进 ~100KB 与大量边界语义（锚点/多文档/类型推断），
 * 我们只需要「读到正确字符串」。
 *
 * 支持：
 * - `key: value` 标量（去引号）
 * - `key: |` 字面块 / `key: >` 折叠块（含缩进剥离）
 * - `disable-model-invocation` / `user-invocable` 布尔：
 *   true/false、1/0、yes/no、on/off（大小写不敏感）
 */

/** 六种布尔写法的唯一收敛点。 */
const BOOL_TRUE = new Set(['true', '1', 'yes', 'on'])
const BOOL_FALSE = new Set(['false', '0', 'no', 'off'])

/** 解析布尔；不是布尔写法返回 undefined（区别于 false）。 */
export function parseBool(raw) {
  if (typeof raw !== 'string') return undefined
  const v = raw.trim().toLowerCase()
  if (BOOL_TRUE.has(v)) return true
  if (BOOL_FALSE.has(v)) return false
  return undefined
}

/** 去掉成对引号（单双），并还原常见转义。 */
function unquote(raw) {
  const v = raw.trim()
  if (v.length >= 2) {
    const first = v[0]
    const last = v[v.length - 1]
    if ((first === '"' || first === "'") && first === last) {
      const inner = v.slice(1, -1)
      return first === '"' ? inner.replace(/\\"/g, '"').replace(/\\n/g, '\n') : inner.replace(/''/g, "'")
    }
  }
  return v
}

/**
 * 从 Markdown 文本中切出 frontmatter 原文与正文。
 * 只认文件最开头的 `---`（允许前置 BOM），与宿主一致。
 */
export function splitFrontmatter(text) {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  if (!src.startsWith('---')) return { raw: null, body: src }

  // 找结束分隔行：独占一行的 --- 或 ...
  const lines = src.split(/\r?\n/)
  let end = -1
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i]
    if (line === '---' || line === '...') {
      end = i
      break
    }
  }
  if (end === -1) return { raw: null, body: src }

  return {
    raw: lines.slice(1, end).join('\n'),
    body: lines.slice(end + 1).join('\n'),
  }
}

/**
 * 解析 frontmatter 原文为对象。
 * 值一律是 string 或 string[]（块标量），布尔交给调用方用 parseBool 收敛，
 * 避免「看起来是字符串的 false」被当成真值。
 */
export function parseFrontmatter(raw) {
  const out = Object.create(null)
  if (typeof raw !== 'string' || raw.trim() === '') return out

  const lines = raw.split(/\r?\n/)
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.trim() === '' || line.trimStart().startsWith('#')) {
      i += 1
      continue
    }

    const match = /^([A-Za-z0-9_.-]+):(.*)$/.exec(line)
    if (match === null) {
      i += 1
      continue
    }

    const key = match[1]
    const rest = match[2]

    // 块标量：`key: |` 或 `key: >`（可带修饰符）
    const blockMark = /^\s*([|>])[+-]?\s*$/.exec(rest)
    if (blockMark !== null) {
      const style = blockMark[1]
      const body = []
      i += 1
      while (i < lines.length) {
        const next = lines[i]
        if (next.trim() !== '' && !/^\s/.test(next)) break
        body.push(next)
        i += 1
      }
      // 去掉公共缩进
      const indents = body.filter(l => l.trim() !== '').map(l => l.match(/^\s*/)[0].length)
      const cut = indents.length > 0 ? Math.min(...indents) : 0
      const dedented = body.map(l => l.slice(cut))
      // 去掉尾部空行
      while (dedented.length > 0 && dedented[dedented.length - 1].trim() === '') dedented.pop()
      out[key] = style === '|' ? dedented.join('\n') : dedented.join(' ').replace(/\s+/g, ' ').trim()
      continue
    }

    // 普通标量
    const value = rest.trim()
    if (value !== '') {
      out[key] = unquote(value)
      i += 1
      continue
    }

    // 空值 → 可能是紧随其后的 `- item` 列表
    const items = []
    i += 1
    while (i < lines.length) {
      const next = lines[i]
      const item = /^\s*-\s+(.*)$/.exec(next)
      if (item === null) break
      items.push(unquote(item[1]))
      i += 1
    }
    out[key] = items.length > 0 ? items : ''
  }

  return out
}

/** 一站式：文本 → { data, body }。 */
export function readSkillDocument(text) {
  const { raw, body } = splitFrontmatter(text)
  return { data: parseFrontmatter(raw), body, hasFrontmatter: raw !== null }
}

/**
 * 归一化成 SkillObservation 需要的三字段。
 * `whenToUse` 兼容 whenToUse / when_to_use 两种写法。
 */
export function extractSkillMeta(text) {
  const { data, body } = readSkillDocument(text)
  const name = typeof data.name === 'string' ? data.name : ''
  const description = typeof data.description === 'string' ? data.description : ''
  const whenToUseRaw = data.whenToUse ?? data.when_to_use
  const whenToUse = typeof whenToUseRaw === 'string' && whenToUseRaw !== '' ? whenToUseRaw : undefined

  const disableRaw = data['disable-model-invocation']
  const userRaw = data['user-invocable']

  return {
    name,
    description,
    ...whenToUse === undefined ? {} : { whenToUse },
    disableModelInvocation: parseBool(disableRaw) ?? false,
    userInvocable: parseBool(userRaw) ?? true,
    body,
  }
}
