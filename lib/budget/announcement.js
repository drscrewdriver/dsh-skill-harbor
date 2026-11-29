/**
 * 字符预算 —— 渐进披露第一层到底占多少上下文。
 *
 * 只算 `name + description + whenToUse` 三层字段，**正文不计入**：
 * 正文是第二层（按需加载），把它算进公告预算会系统性高估。
 */
import { charLength } from '../audit/normalize.js'

/** 单条技能的公告字符数。 */
export function announcementCharsOf(skill) {
  if (skill === null || typeof skill !== 'object') return 0
  return (
    charLength(skill.name ?? '') +
    charLength(skill.description ?? '') +
    charLength(skill.whenToUse ?? '')
  )
}

/**
 * 整个目录的字符账。
 * 分开统计「全部」与「模型可见」—— 遮蔽掉的与 disable-model-invocation
 * 关掉的都不进模型上下文，混在一起会误导用户。
 */
export function budgetReport(observations, options = {}) {
  const { perSkillLimit = 4000 } = options

  const rows = observations.map(observation => {
    const chars = announcementCharsOf(observation)
    return {
      name: observation.name,
      source: observation.source,
      chars,
      overLimit: chars > perSkillLimit,
      modelInvocable: observation.modelInvocable === true,
      shadowed: observation.shadowedBy !== undefined,
    }
  })

  const announced = rows.filter(row => !row.shadowed && row.modelInvocable)
  const skipped = rows.filter(row => row.shadowed || !row.modelInvocable)

  return {
    total: rows.reduce((sum, row) => sum + row.chars, 0),
    announcedTotal: announced.reduce((sum, row) => sum + row.chars, 0),
    skippedTotal: skipped.reduce((sum, row) => sum + row.chars, 0),
    count: rows.length,
    announcedCount: announced.length,
    skippedCount: skipped.length,
    perSkillLimit,
    overLimit: announced.filter(row => row.overLimit),
    rows,
  }
}
