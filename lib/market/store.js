/**
 * 市场源持久化。
 *
 * 落在 `~/.dsh/skill-harbor/sources.json`（与前面所有路径同一套 base）。
 * 读取时对每条记录做 `loadSource()` 校验：id 与内容 hash 不符即整条丢弃，
 * 并回报丢弃原因 —— 宁可不显示，也不显示一条被篡改过的记录。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { loadSource, serializeSources } from '../market/source.js'

/** 状态文件路径。 */
export function sourcesFile(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', 'sources.json')
}

/**
 * 读取全部源。返回对象同时带 `rejected`，便于 UI 提示「有条目被丢弃」。
 */
export function readSources(config) {
  const file = sourcesFile(config)
  if (!existsSync(file)) return { sources: [], rejected: [] }

  let parsed
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    return { sources: [], rejected: [{ reason: 'unreadable', message: String(error?.message ?? error) }] }
  }
  if (!Array.isArray(parsed)) {
    return { sources: [], rejected: [{ reason: 'not-an-array' }] }
  }

  const sources = []
  const rejected = []
  for (const record of parsed) {
    const result = loadSource(record)
    if (result.ok) sources.push(result.source)
    else rejected.push({ reason: result.reason, record })
  }
  return { sources, rejected }
}

/** 写入（原子 rename，避免半截文件）。 */
export function writeSources(config, sources) {
  const file = sourcesFile(config)
  mkdirSync(dirname(file), { recursive: true })
  const temp = `${file}.tmp-${process.pid}`
  writeFileSync(temp, serializeSources(sources), 'utf8')
  renameSync(temp, file)
  return file
}

/**
 * 保存一个源：同 id 覆盖，否则追加。
 * 若读取时发现有被丢弃的条目，**不写回**它们（丢弃是永久的，避免把坏数据带下去）。
 */
export function saveSource(config, source) {
  const { sources } = readSources(config)
  const next = sources.filter(item => item.id !== source.id)
  next.push(source)
  writeSources(config, next)
  return source
}
