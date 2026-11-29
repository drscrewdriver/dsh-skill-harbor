/**
 * 同名遮蔽判定。
 *
 * 规则：同名技能在多个 source 出现时，rank 最小（数字最小）者为胜者，
 * 败者携带 `shadowedBy: { source, rank }` 指向胜者。rank 相同视为并列，
 * **都不标记遮蔽**（谁也没赢，报遮蔽会误导用户）。
 *
 * Windows 路径大小写不敏感 —— 但遮蔽判定按 **技能名** 而非路径，
 * 因此这里只对名字做大小写不敏感比较（Windows 上 `Foo` 与 `foo` 是同一个技能）。
 */
import { rankOf } from './ranks.js'

/** 名字归一化：Windows 语义下大小写不敏感。 */
function normalizeName(name) {
  return String(name).trim().toLowerCase()
}

/**
 * @param {Array<object>} observations
 * @param {{ caseInsensitive?: boolean }} [options]
 * @returns {Array<object>} 新数组，胜者 shadowedBy 为 undefined
 */
export function applyShadowing(observations, options = {}) {
  const { caseInsensitive = true } = options
  const keyOf = caseInsensitive ? normalizeName : name => String(name).trim()

  // name-key -> 当前胜者
  const winners = new Map()

  for (const observation of observations) {
    const key = keyOf(observation.name)
    const current = winners.get(key)
    if (current === undefined) {
      winners.set(key, observation)
      continue
    }
    // rank 更小者胜；相等则保持先到者，且不互相遮蔽
    if (rankOf(observation.source) < rankOf(current.source)) {
      winners.set(key, observation)
    }
  }

  return observations.map(observation => {
    const key = keyOf(observation.name)
    const winner = winners.get(key)
    if (winner === undefined) {
      return { ...observation, shadowedBy: undefined }
    }
    // 只有胜者 rank **严格更小**才算遮蔽；并列不遮蔽（谁也没赢）
    if (rankOf(winner.source) < rankOf(observation.source)) {
      return {
        ...observation,
        shadowedBy: { source: winner.source, rank: rankOf(winner.source) },
      }
    }
    return { ...observation, shadowedBy: undefined }
  })
}

/** 只保留胜者（未被遮蔽的）。 */
export function visibleSkills(observations) {
  return observations.filter(observation => observation.shadowedBy === undefined)
}

/** 是否真能被模型看见：胜者 且 未被 disable-model-invocation 关掉。 */
export function modelVisibleSkills(observations) {
  return visibleSkills(observations).filter(observation => observation.modelInvocable === true)
}
