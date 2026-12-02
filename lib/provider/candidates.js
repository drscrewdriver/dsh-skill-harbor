/**
 * SkillObservation（本插件的 UI 语义）→ SkillCandidate（宿主枚举契约）的**唯一转换点**。
 *
 * 宿主 `validateCandidate`（packages/skill/skill/src/index.ts:710-742）在 provider 的
 * try/catch **之外**执行，任何一条不合规都会让 `ctx.skills.list()` 整体 reject ——
 * 这是 0.6.0 白屏的直接原因。因此这里逐字段收敛，且不合规的条目由调用方丢弃，
 * 绝不让半成品进入候选数组。
 *
 * 契约要点（宿主原文）：
 * - `name` 必须匹配 kebab-case
 * - `description` 必须是非空字符串（空描述回落技能名，面板另行标注缺失）
 * - `invocation` 必须是 `{ modelInvocable, userInvocable }` 两个 boolean
 * - `provider` 必须与注册名完全一致
 * - `source` 字符串 / `rank` 有限数 / `path` 若存在必须是字符串
 */
import { rankOf } from '../collect/ranks.js'

/** 注册给宿主的 provider 名；必须与 provider 对象上的 `name` 一致。 */
export const PROVIDER_NAME = 'dsh-skill-harbor'

/** 宿主 `SKILL_NAME` 的正则副本（packages/skill/skill/src/index.ts:23 起）。 */
export const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * 技能名是否合规（宿主会拒绝不合规的名字）。
 * @param name - 待检查的名字
 * @returns 是否匹配 kebab-case 正则
 */
export function isValidSkillName(name) {
  return typeof name === 'string' && SKILL_NAME_RE.test(name)
}

/**
 * 把一条 observation 转成宿主契约候选。
 * @param observation - observeSkills() 产出的条目
 * @param providerName - 注册名，候选的 `provider` 必须等于它
 * @returns `{ ok: true, candidate }` 或 `{ ok: false, reason, name }`（调用方丢弃）
 */
export function toCandidate(observation, providerName = PROVIDER_NAME) {
  if (observation === null || typeof observation !== 'object') {
    return { ok: false, reason: 'not-an-object', name: undefined }
  }

  const name = observation.name
  if (typeof name !== 'string') {
    return { ok: false, reason: 'non-string-name', name: undefined }
  }
  if (!SKILL_NAME_RE.test(name)) {
    return { ok: false, reason: 'invalid-name', name }
  }

  // 空描述 → 回落技能名（宿主只要求非空；缺描述这件事由审计/预算页标注）
  const description = typeof observation.description === 'string' && observation.description.trim() !== ''
    ? observation.description
    : name

  const whenToUse = typeof observation.whenToUse === 'string' && observation.whenToUse !== ''
    ? observation.whenToUse
    : undefined

  const source = typeof observation.source === 'string' && observation.source !== ''
    ? observation.source
    : 'runtime'

  const rank = typeof observation.rank === 'number' && Number.isFinite(observation.rank)
    ? observation.rank
    : rankOf(source)

  const path = typeof observation.path === 'string' && observation.path !== ''
    ? observation.path
    : undefined

  return {
    ok: true,
    candidate: {
      name,
      description,
      ...whenToUse === undefined ? {} : { whenToUse },
      invocation: {
        modelInvocable: observation.modelInvocable === true,
        userInvocable: observation.userInvocable !== false,
      },
      source,
      rank,
      provider: providerName,
      ...path === undefined ? {} : { path },
      // 不透明句柄：get() 只从这里取路径/名字，不再回头读 UI 语义字段
      locator: {
        ...path === undefined ? {} : { path },
        name,
        fileState: observation.fileState,
      },
    },
  }
}
