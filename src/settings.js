/**
 * 面板偏好持久化。
 *
 * 落 `~/.dsh/skill-harbor/settings.json`。与市场源同一个 base 目录，
 * 但**分开文件**：源列表和 UI 偏好生命周期不同（前者被安装/卸载改，后者被用户点改）。
 *
 * 读取做「字段级白名单 + 类型校验」：文件被手改成乱七八糟的值时，
 * 逐字段回落默认值，而不是整份丢弃（UI 偏好丢了不该影响使用）。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { DEFAULT_BUDGET_LIMIT, ANNOUNCEMENT_HARD_LIMIT } from './config.js'

export const SUPPORTED_LANGS = ['zh', 'en', 'ja', 'ko', 'fr', 'de', 'it', 'ru', 'es', 'pt']
export const SUPPORTED_TABS = ['overview', 'audit', 'budget']

export const DEFAULT_SETTINGS = Object.freeze({
  lang: 'zh',
  tab: 'overview',
  budgetLimit: DEFAULT_BUDGET_LIMIT,
  announceToSystemPrompt: false,
  pageSize: 50,
})

export function settingsFile(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', 'settings.json')
}

/** 逐字段校验 + 归一化；任何非法字段回落默认值。 */
export function normalizeSettings(input) {
  const raw = input !== null && typeof input === 'object' ? input : {}
  const out = { ...DEFAULT_SETTINGS }

  if (SUPPORTED_LANGS.includes(raw.lang)) out.lang = raw.lang
  if (SUPPORTED_TABS.includes(raw.tab)) out.tab = raw.tab

  if (Number.isFinite(raw.budgetLimit) && raw.budgetLimit > 0) {
    out.budgetLimit = Math.min(raw.budgetLimit, 1_000_000)
  }
  if (typeof raw.announceToSystemPrompt === 'boolean') {
    out.announceToSystemPrompt = raw.announceToSystemPrompt
  }
  if (Number.isFinite(raw.pageSize) && raw.pageSize > 0) {
    out.pageSize = Math.min(Math.round(raw.pageSize), 500)
  }
  return out
}

/**
 * 读取偏好。返回 `{ settings, degraded }`：
 * 文件损坏时 `degraded=true` 并给默认值 —— 用户至少还能用面板。
 */
export function readSettings(config) {
  const file = settingsFile(config)
  if (!existsSync(file)) return { settings: { ...DEFAULT_SETTINGS }, degraded: false }

  let parsed
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, degraded: true, reason: 'unreadable' }
  }
  return { settings: normalizeSettings(parsed), degraded: false }
}

/** 原子写入。 */
export function writeSettings(config, patch) {
  const current = readSettings(config).settings
  const next = normalizeSettings({ ...current, ...patch })
  const file = settingsFile(config)
  mkdirSync(dirname(file), { recursive: true })
  const temp = `${file}.tmp-${process.pid}`
  writeFileSync(temp, JSON.stringify(next, null, 2), 'utf8')
  renameSync(temp, file)
  return next
}

/** 公告文本是否超过硬上限（UI 提示用）。 */
export function announcementOverHardLimit(text) {
  return [...String(text ?? '')].length > ANNOUNCEMENT_HARD_LIMIT
}
