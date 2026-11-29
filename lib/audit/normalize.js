/**
 * 唯一文本归一化函数 —— **所有审计入口共用这一份**。
 *
 * 为什么必须先归一化：恶意技能可以把 NUL/零宽字符插进 `curl` 之类的词里，
 * 让正则匹配不到，但 shell 执行时照样生效。剥掉伪装层再判定，才有意义。
 *
 * 保留：tab(0x09) LF(0x0A) CR(0x0D) ESC(0x1B)
 * 剥除：NUL(0x00)、其余 C0 控制字符、零宽字符、双向控制字符、替换字符 U+FFFD
 */

/** 零宽与不可见格式字符。 */
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u206A-\u206F\uFEFF\u00AD]/g

/** Unicode tag 字符（U+E0000–E007F），常被用来夹带隐藏指令。 */
const UNICODE_TAGS = /[\u{E0000}-\u{E007F}]/gu

/** 替换字符。 */
const REPLACEMENT = /\uFFFD/g

/** C0 控制字符，保留 tab/LF/CR/ESC。 */
const C0 = /[\u0000-\u0008\u000B\u000C\u000E-\u001A\u001C-\u001F]/g

/** 归一化结果，同时报告发现了哪种伪装（供规则层直接用）。 */
export function normalizeText(input) {
  if (typeof input !== 'string') return { text: '', findings: [] }

  const findings = []

  let text = input
  if (C0.test(text)) findings.push('c0-control')
  if (/\u0000/.test(text)) findings.push('nul-byte')
  if (INVISIBLE.test(text)) findings.push('invisible-format')
  if (UNICODE_TAGS.test(text)) findings.push('unicode-tag')
  if (REPLACEMENT.test(text)) findings.push('replacement-char')
  // 双向控制符单独标记：它能让显示顺序与实际执行顺序不一致
  if (/[\u202A-\u202E\u2066-\u2069]/.test(text)) findings.push('bidi-control')

  // 重置 lastIndex（这些正则带 g 或只用 test，安全起见重建）
  text = input
    .replace(/\u0000/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001A\u001C-\u001F]/g, '')
    .replace(INVISIBLE, '')
    .replace(UNICODE_TAGS, '')
    .replace(/\uFFFD/g, '')

  // 统一换行，便于规则按行工作
  text = text.replace(/\r\n?/g, '\n')

  return { text, findings: [...new Set(findings)] }
}

/**
 * 编码伪装检测：UTF-16 / 换轮替代 / 大量 base64 块。
 * 返回命中的伪装类型列表。
 */
export function detectEncodingDisguise(raw) {
  const hits = []

  // UTF-16 BOM
  if (/^\u00EF\u00BB\u00BF/.test(raw) === false && /^\u00FF\u00FE|^\u00FE\u00FF/.test(raw)) {
    hits.push('utf16-bom')
  }
  // 文本里夹着大量 NUL（UTF-16 被当 UTF-8 读的典型形态）
  const nulCount = (raw.match(/\u0000/g) ?? []).length
  if (nulCount > 8) hits.push('utf16-pattern')

  // 连续超长 base64 块（可能是被编码的载荷）
  const b64 = raw.match(/[A-Za-z0-9+/]{200,}={0,2}/g)
  if (b64 !== null) hits.push('base64-blob')

  return hits
}

/** 字符数（按码点，不按 UTF-16 code unit）。 */
export function charLength(text) {
  return typeof text === 'string' ? [...text].length : 0
}
