/**
 * 路径安全校验 —— 写/导入路由的唯一入口。
 *
 * 两条独立防线：
 * 1. **只接受证据层解析出的路径**（allowlist），拒绝任意路径 —— 调用方传 path 时
 *    必须已经过 `isWritable()` 判定且命中本次扫描结果
 * 2. **路径本身的结构校验** —— 即使来自扫描结果，也要挡掉 `..`、Windows 保留名、
 *    结尾点/空格、过深路径
 */

/** Windows 保留设备名（不带扩展名时不可用作文件名）。 */
const WINDOWS_RESERVED = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
])

/** 路径最大段数（防病态深路径）。 */
export const MAX_SEGMENTS = 64

/**
 * 校验一个文件路径是否可以安全写入。
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
export function safePath(input) {
  if (typeof input !== 'string' || input === '') {
    return { ok: false, reason: 'empty-path' }
  }
  if (input.includes('\0')) {
    return { ok: false, reason: 'nul-byte' }
  }

  // 统一分隔符后按段检查
  const normalized = input.replace(/\\/g, '/')

  // 盘符前缀单独剥离再校验：`C:` 的冒号不是非法字符，
  // 若连它一起过 illegal-char 检查，Windows 上所有绝对路径都会被拒。
  const driveMatch = /^([A-Za-z]):(\/|$)/.exec(normalized)
  const withoutDrive = driveMatch === null ? normalized : normalized.slice(driveMatch[1].length + 2)

  const segments = withoutDrive.split('/').filter(seg => seg !== '' && seg !== '.')

  for (const segment of segments) {
    if (segment === '..') return { ok: false, reason: 'parent-traversal' }
    // Windows 上结尾的点与空格会被静默剥掉 → 可用于绕过扩展名检查
    if (/[. ]$/.test(segment)) return { ok: false, reason: 'trailing-dot-or-space' }
    // 保留设备名（大小写不敏感；带扩展名同样被 Windows 视为设备）
    const stem = segment.split('.')[0].toLowerCase()
    if (WINDOWS_RESERVED.has(stem)) return { ok: false, reason: 'reserved-name' }
    // 控制字符
    if (/[\u0000-\u001f<>:"|?*]/.test(segment)) return { ok: false, reason: 'illegal-char' }
  }

  if (segments.length > MAX_SEGMENTS) {
    return { ok: false, reason: 'too-deep' }
  }

  return { ok: true }
}

/**
 * 校验目标路径是否落在 allowlist 内。
 * 写路由**只**接受本次扫描产出的路径 —— 这是防任意文件写入的核心。
 *
 * @param {string} target
 * @param {Set<string>|string[]} allowed
 * @param {{ caseInsensitive?: boolean }} [options]
 */
export function isAllowedPath(target, allowed, options = {}) {
  const { caseInsensitive = process.platform === 'win32' } = options
  const safe = safePath(target)
  if (!safe.ok) return { ok: false, reason: safe.reason }

  const set = allowed instanceof Set ? allowed : new Set(allowed)
  if (set.size === 0) return { ok: false, reason: 'not-scanned' }

  if (caseInsensitive) {
    const lower = target.replace(/\\/g, '/').toLowerCase()
    for (const candidate of set) {
      if (candidate.replace(/\\/g, '/').toLowerCase() === lower) return { ok: true }
    }
    return { ok: false, reason: 'not-in-allowlist' }
  }

  const normalizedTarget = target.replace(/\\/g, '/')
  for (const candidate of set) {
    if (candidate.replace(/\\/g, '/') === normalizedTarget) return { ok: true }
  }
  return { ok: false, reason: 'not-in-allowlist' }
}

/** 只允许 `.md` 技能文件的写入（防越权写任意扩展名）。 */
export function isSkillMarkdown(target) {
  const name = String(target).replace(/\\/g, '/').split('/').pop() ?? ''
  return name.toLowerCase().endsWith('.md')
}
