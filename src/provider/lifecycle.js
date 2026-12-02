/**
 * provider 注册与生命周期。
 *
 * 三条硬约束（checklist Must Pass）：
 * 1. `registerProvider` 全部包在 `ctx.effect` 内 —— fiber 销毁时自动注销
 * 2. `mounted()` 守卫覆盖全部异步续体 —— 防止 fiber 已销毁后仍有异步回调注册
 *    （这正是 #24 的形态：`already registered in this scope`）
 * 3. `list()` **绝不**回调 `ctx.skills.list()` —— 宿主 `collect()` 只按 revision 缓存、
 *    没有 in-flight promise 去重（index.ts:522-545），重入即无限递归（0.6.0 实证：深度 401）
 *
 * 0.6.1 契约修复：输出走 `toCandidate()` 单点映射（宿主 validateCandidate 在 try/catch
 * 之外执行，一条不合规就整页白屏），并补 `get(candidate)` 让命中我们的技能能被真正加载。
 *
 * Phase 0 实测（findings）：`registerProvider` 全线返回 `() => void`，可直接当 disposer；
 * `ctx.fiber.uid` 在 dispose 时置 `null`，故用 `uid !== null` 判存活。
 */
import { readFile } from 'node:fs/promises'

import { collectRoots } from '../collect/roots.js'
import { observeSkills } from '../collect/observe.js'
import { applyShadowing } from '../collect/shadow.js'
import { extractSkillMeta } from '../collect/frontmatter.js'
import { PROVIDER_NAME, toCandidate } from './candidates.js'

/** provider 读取技能正文失败时的带码错误（宿主 `loadDefinition` 之后自行兜底）。 */
export class SkillReadError extends Error {
  /**
   * @param message - 面向日志的说明
   * @param code - 可识别的错误码
   * @param options - 透传给 Error 的 cause
   */
  constructor(message, code, options = {}) {
    super(message, options)
    this.name = 'SkillError'
    this.code = code
  }
}

/**
 * 判断当前 fiber 是否仍挂载。
 * Phase 0 实测：uid 类型是 `number | null`，**不是 optional**，
 * 所以判 `!== null`；用 `=== undefined` 会永远 false（假死守卫）。
 */
export function isMounted(ctx) {
  const fiber = ctx?.fiber
  if (fiber === undefined || fiber === null) return true // 无 fiber 概念的环境放行
  return fiber.uid !== null && fiber.uid !== undefined
}

/**
 * 注册 skill provider。
 * @param {object} ctx   cordis context
 * @param {object} config 插件配置（customSkillDirs / bundledSkillDir / dshHome / agentsHome）
 * @param {object} [deps] 注入点，便于单测（collect / rootsFactory / readSkillText）
 */
export function installProvider(ctx, config = {}, deps = {}) {
  const { collect = observeSkills, rootsFactory = collectRoots } = deps
  const readSkillText = deps.readSkillText ?? (path => readFile(path, 'utf8'))
  const logger = ctx?.logger ?? console

  const buildProvider = () => ({
    name: PROVIDER_NAME,

    /**
     * 枚举候选。返回显式观察对象，避免「数组即完整」的歧义。
     * 逐条映射失败只丢弃该条（一条坏数据不毁掉整批），外层异常降级为不缓存空结果。
     */
    async list() {
      // 异步续体守卫：fiber 已销毁时不再枚举
      if (!isMounted(ctx)) return { candidates: [], complete: false }
      try {
        const roots = rootsFactory({
          cwd: config.cwd ?? process.cwd(),
          dshHome: config.dshHome,
          agentsHome: config.agentsHome,
          customSkillDirs: config.customSkillDirs ?? [],
          bundledSkillDir: config.bundledSkillDir,
        })
        // 关键：不读注册表。registrySummaries 恒为空，provider-file / virtual 的补齐
        // 挪到 HTTP /list 路由（请求期调用一次，不在枚举链上）。
        const observations = collect({ roots, registrySummaries: [] })
        const visible = applyShadowing(observations).filter(observation => observation.shadowedBy === undefined)

        const candidates = []
        const skipped = []
        for (const observation of visible) {
          const mapped = toCandidate(observation, PROVIDER_NAME)
          if (!mapped.ok) {
            skipped.push({ name: typeof mapped.name === 'string' ? mapped.name : String(observation?.name), reason: mapped.reason })
            continue
          }
          candidates.push(mapped.candidate)
        }
        if (skipped.length > 0) {
          logger.warn?.(`[dsh-skill-harbor] ${skipped.length} 个技能因候选契约不合规未列入: ` +
            skipped.map(item => `${item.name}(${item.reason})`).join(', '))
        }
        return { candidates, complete: true }
      } catch (error) {
        logger.warn?.('[dsh-skill-harbor] provider.list failed', error)
        return { candidates: [], complete: false }
      }
    },

    /**
     * 加载候选正文。身份字段取自候选（宿主断言 definition.name === candidate.name），
     * 只有 `content` / `metadata` 来自文件 —— 避免列出与读取之间文件改名后被判无效。
     * @param candidate - `list()` 产出的候选，`locator.path` 指向技能 Markdown
     */
    async get(candidate) {
      const locator = candidate?.locator
      const path = locator !== null && typeof locator === 'object' ? locator.path : undefined
      const name = typeof candidate?.name === 'string' ? candidate.name : String(locator?.name ?? '')
      if (typeof path !== 'string' || path === '') {
        throw new SkillReadError(
          `skill "${name}" has no local instruction file to read`,
          'SKILL_NO_LOCAL_FILE',
        )
      }

      let text
      try {
        text = await readSkillText(path)
      } catch (error) {
        throw new SkillReadError(`skill "${name}" could not be read from ${path}`, 'SKILL_READ_FAILED', { cause: error })
      }
      if (typeof text !== 'string') {
        throw new SkillReadError(`skill "${name}" produced non-text content`, 'SKILL_READ_FAILED')
      }

      const meta = extractSkillMeta(text)
      const description = typeof candidate.description === 'string' && candidate.description !== ''
        ? candidate.description
        : name

      return {
        name,
        description,
        ...typeof candidate.whenToUse === 'string' ? { whenToUse: candidate.whenToUse } : {},
        invocation: candidate.invocation ?? { modelInvocable: true, userInvocable: true },
        source: typeof candidate.source === 'string' ? candidate.source : 'runtime',
        provider: PROVIDER_NAME,
        path,
        // 去 frontmatter：extractSkillMeta().body 就是正文
        content: meta.body,
        metadata: {
          ...meta.name === '' ? {} : { name: meta.name },
          ...meta.whenToUse === undefined ? {} : { whenToUse: meta.whenToUse },
          disableModelInvocation: meta.disableModelInvocation,
          userInvocable: meta.userInvocable,
        },
      }
    },
  })

  // 全部注册包在 effect 内：fiber 销毁 → 自动 dispose
  const dispose = ctx.effect(() => {
    const providerDisposer = ctx.skills.registerProvider(buildProvider)
    return () => {
      try {
        providerDisposer()
      } catch (error) {
        logger.warn?.('[dsh-skill-harbor] provider dispose failed', error)
      }
    }
  }, 'dsh-skill-harbor.registerProvider')

  return dispose
}
