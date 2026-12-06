/**
 * 内置市场源（`0.9.0-rc.5`）。
 *
 * 为什么要内置：面板到现在**没有加源入口**（task_3.7 未做），市场区对全新用户永远是空的 ——
 * 「市场」这个功能等于不存在。内置表就是为了让首启即有内容可看。
 *
 * 三条口径：
 * 1. **只钉死 40 位 commit sha**（与 `/market/add-source` 同一规矩：浮动 ref 一律不收）。
 *    sha 是会过时的，但那正是「可更新」徽章的用途（`update-check` / `sync`），不是缺陷。
 * 2. **入表门槛**：用本插件自己的适配器口径实测过条目数（不是看 README 猜），且 ≥15 条、
 *    许可可接受、非归档仓。实测数据见每条后面的注记（2026-12-06 跑 `api.github.com` + `git/trees`）。
 * 3. **种一次，绝不覆盖用户数据**：只在 `sources.json` **不存在**时写入。已有自配源的用户
 *    升级后不会莫名多出几个源；删掉某个内置源后重启也不会复活（文件已存在）。要恢复内置，
 *    手工删掉 `~/.dsh/skill-harbor/sources.json` 再重启（或等 task_3.7 的加源 UI）。
 *
 * 数组顺序 = 首屏优先级（见 `routes/market.js` 的首屏联网预算：未命中缓存的源最多扫 2 个）。
 */
import { existsSync } from 'node:fs'

import { makeSource } from './source.js'
import { sourcesFile, writeSources } from './store.js'

/** 内置表版本；改动这条表时 +1（只作记账用，不参与判定）。 */
export const DEFAULTS_VERSION = 1

/**
 * 内置源清单。`why` 记录入表当场的实测事实，便于日后判断该不该换掉。
 */
export const DEFAULT_SOURCES = Object.freeze([
  Object.freeze({
    owner: 'anthropics', repo: 'skills', ref: 'main',
    commitSha: 'c82f95bc9d46711013adb11f692bcd915f559ce0',
    why: '官方技能仓库；适配器实测 20 条（tree 路）；GitHub 未识别到 SPDX 许可，安装前自行确认上游条款',
  }),
  Object.freeze({
    owner: 'obra', repo: 'superpowers', ref: 'main',
    commitSha: '22f0b463e7a5e579904dd6211a520321035526f7',
    why: 'MIT；实测 15 条；成熟度高（工程实践类技能集）',
  }),
  Object.freeze({
    owner: 'mattpocock', repo: 'skills', ref: 'main',
    commitSha: 'f72828b1963140a33111a18bb3c4c64ebac305bc',
    why: 'MIT；实测 40 条（单源最大）；前端/测试向',
  }),
  Object.freeze({
    owner: 'addyosmani', repo: 'agent-skills', ref: 'main',
    commitSha: '57d90c8b288b6d87787e6451f24af6e095ef4488',
    why: 'MIT；实测 26 条；性能/前端向',
  }),
  Object.freeze({
    owner: 'JuliusBrussee', repo: 'caveman', ref: 'main',
    commitSha: 'c1b12c1771c2314a7f2ea0ec7d503f50e323f6c4',
    why: 'Apache-2.0；实测 28 条',
  }),
])

/** 未内置但已核对过的候选（记录以免下轮重复盘点）：条目太少或形态不对。 */
export const WATCHLIST = Object.freeze([
  Object.freeze({ owner: 'Shubhamsaboo', repo: 'awesome-llm-apps', entries: 7, reason: '主体是应用示例仓，技能条目太少' }),
  Object.freeze({ owner: 'Graphify-Labs', repo: 'graphify', entries: 3, reason: '仅 3 条，且默认分支是 v8（非 main）' }),
])

/** 内置源的运行时形状（带 `builtin` 标记，供面板区分「内置 / 自配」）。 */
export function defaultSources() {
  return DEFAULT_SOURCES.map(item => ({ ...makeSource(item), builtin: true }))
}

/** 内置源 id 集合（判定某条持久化记录是不是我们种下的）。 */
export function defaultSourceIds() {
  return new Set(defaultSources().map(item => item.id))
}

/**
 * 首屏排序权重：用户自配的源排最前（他们刚加的源必须立刻被扫），内置按表内顺序其后。
 * 返回数字越小越优先。
 */
export function sourceRank(source) {
  const index = DEFAULT_SOURCES.findIndex(
    item => item.owner === source?.owner && item.repo === source?.repo,
  )
  return index < 0 ? -1 : index
}

/**
 * 种内置源：**仅当 `sources.json` 不存在**时写入。返回判定细节，调用方（路由挂载处）只记账不报错。
 *
 * @param {object} config normalizeConfig 产物（要 `dshHome`）
 * @returns {{seeded:boolean, reason?:string, added:string[], file?:string}}
 */
export function seedDefaultSources(config) {
  const file = sourcesFile(config)
  if (existsSync(file)) {
    return { seeded: false, reason: 'sources-exists', added: [], file }
  }
  const sources = defaultSources()
  writeSources(config, sources)
  return { seeded: true, added: sources.map(item => `${item.owner}/${item.repo}`), file }
}
