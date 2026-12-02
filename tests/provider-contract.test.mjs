/**
 * provider 契约闸 —— 把宿主 `validateCandidate` / `validateDefinition` 的规则逐条钉死。
 *
 * 0.6.0 的事故形态：15 个测试文件没有一个把 provider 输出喂给宿主的校验规则，
 * 于是「缺 provider 字段 / description 可能是 undefined」一路带到真机并整页白屏。
 * 本文件是那条缺失的闸：宿主规则在这里逐条复刻（行号见各断言注释），
 * 任何一条候选不合规都必须让测试变红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { installProvider } from '../src/provider/lifecycle.js'
import { normalizeConfig } from '../src/config.js'
import { apply as applyPlugin } from '../src/index.js'
import { PROVIDER_NAME, SKILL_NAME_RE, isValidSkillName, toCandidate } from '../src/provider/candidates.js'

// ---------------------------------------------------------------- 宿主规则副本
// packages/skill/skill/src/index.ts:710-742
function validateCandidate(candidate, providerName) {
  if (typeof candidate.name !== 'string') throw new Error('non-string skill name')
  if (!SKILL_NAME_RE.test(candidate.name)) throw new Error(`invalid skill name "${candidate.name}"`)
  if (typeof candidate.description !== 'string') throw new Error(`skill "${candidate.name}" with a non-string description`)
  if (candidate.description.length === 0) throw new Error(`skill "${candidate.name}" without a description`)
  const invocation = candidate.invocation
  if (invocation !== undefined) {
    if (typeof invocation !== 'object' || invocation === null || Array.isArray(invocation)) {
      throw new Error(`skill "${candidate.name}" with a non-object invocation policy`)
    }
    if (typeof invocation.modelInvocable !== 'boolean') throw new Error(`skill "${candidate.name}" with a non-boolean invocation.modelInvocable`)
    if (typeof invocation.userInvocable !== 'boolean') throw new Error(`skill "${candidate.name}" with a non-boolean invocation.userInvocable`)
  }
  if (candidate.whenToUse !== undefined && typeof candidate.whenToUse !== 'string') throw new Error('non-string whenToUse')
  if (typeof candidate.source !== 'string') throw new Error(`skill "${candidate.name}" with a non-string source`)
  if (typeof candidate.rank !== 'number' || !Number.isFinite(candidate.rank)) throw new Error(`skill "${candidate.name}" with an invalid rank`)
  if (typeof candidate.provider !== 'string') throw new Error(`skill "${candidate.name}" with a non-string provider`)
  if (candidate.provider !== providerName) throw new Error(`skill "${candidate.name}" for provider "${candidate.provider}"`)
  if (candidate.path !== undefined && typeof candidate.path !== 'string') throw new Error(`skill "${candidate.name}" with a non-string path`)
}

// packages/skill/skill/src/index.ts:751-770
function validateDefinition(skill) {
  assert.equal(typeof skill.name, 'string', 'loaded skill name must be a string')
  assert.match(skill.name, SKILL_NAME_RE)
  assert.equal(typeof skill.description, 'string')
  assert.notEqual(skill.description, '')
  assert.equal(typeof skill.invocation.modelInvocable, 'boolean')
  assert.equal(typeof skill.invocation.userInvocable, 'boolean')
  assert.equal(typeof skill.source, 'string')
  assert.equal(typeof skill.provider, 'string')
  assert.equal(typeof skill.content, 'string')
  if (skill.path !== undefined) assert.equal(typeof skill.path, 'string')
}

// ---------------------------------------------------------------- 夹具
function makeRoot() {
  return mkdtempSync(join(tmpdir(), 'harbor-contract-'))
}

function writeSkill(root, dir, { name, description, extra = [] }) {
  mkdirSync(join(root, dir), { recursive: true })
  const lines = ['---', `name: ${name}`]
  if (description !== undefined) lines.push(`description: ${description}`)
  lines.push(...extra)
  lines.push('---', '', `Body of ${name}.`, '')
  writeFileSync(join(root, dir, 'SKILL.md'), lines.join('\n'), 'utf8')
}

function makeCtx({ uid = 1, warnings = [], listImpl } = {}) {
  const ctx = {
    fiber: { uid },
    logger: { warn(...args) { warnings.push(args.map(String).join(' ')) } },
    effect(fn) {
      const dispose = fn()
      return () => { if (typeof dispose === 'function') dispose() }
    },
    skills: {
      registerProvider(create) { ctx._create = create; return () => { ctx._create = undefined } },
      list: listImpl ?? (async () => []),
    },
    warnings,
  }
  return ctx
}

/** 固定根：不依赖真实 cwd 的目录布局。 */
const rootsFactoryFor = root => () => [{ source: 'project-dsh', rank: 100, path: root }]

function mount(ctx, root, deps = {}) {
  installProvider(ctx, { cwd: root }, { rootsFactory: rootsFactoryFor(root), ...deps })
  return ctx._create()
}

/** 建临时根并在回调结束（含异步）后清理；同步/异步回调都支持。 */
function withRoot(fn) {
  const root = makeRoot()
  const cleanup = () => rmSync(root, { recursive: true, force: true })
  let result
  try {
    result = fn(root)
  } catch (error) {
    cleanup()
    throw error
  }
  if (result !== null && typeof result?.then === 'function') return result.finally(cleanup)
  cleanup()
  return result
}

// ---------------------------------------------------------------- R2 候选契约
test('provider-contract: list() 返回显式观察对象，且每条候选通过宿主 validateCandidate', () => {
  withRoot(root => {
    writeSkill(root, 'alpha-skill', { name: 'alpha-skill', description: 'Alpha skill' })
    writeSkill(root, 'beta-skill', { name: 'beta-skill', description: 'Beta skill' })
    writeSkill(root, 'gamma-skill', { name: 'gamma-skill', description: 'Gamma skill' })

    const ctx = makeCtx()
    const provider = mount(ctx, root)
    return provider.list().then(output => {
      assert.equal(Array.isArray(output), false, '不得再返回裸数组')
      assert.equal(output.complete, true)
      assert.equal(output.candidates.length, 3)

      for (const candidate of output.candidates) {
        assert.doesNotThrow(() => validateCandidate(candidate, PROVIDER_NAME))
        assert.equal(candidate.provider, PROVIDER_NAME)
        assert.equal(typeof candidate.invocation.modelInvocable, 'boolean')
        assert.equal(typeof candidate.invocation.userInvocable, 'boolean')
        assert.equal(typeof candidate.source, 'string')
        assert.equal(Number.isFinite(candidate.rank), true)
        assert.equal(typeof candidate.path, 'string')
        assert.equal(typeof candidate.locator, 'object')
        assert.equal(candidate.locator.path, candidate.path)
      }
    })
  })
})

test('provider-contract: 反例 —— 缺 provider / provider 不等于注册名时校验必红', () => {
  withRoot(root => {
    writeSkill(root, 'alpha-skill', { name: 'alpha-skill', description: 'Alpha skill' })
    return mount(makeCtx(), root).list().then(output => {
      const candidate = output.candidates[0]
      const noProvider = { ...candidate }
      delete noProvider.provider
      assert.throws(() => validateCandidate(noProvider, PROVIDER_NAME), /non-string provider/)
      assert.throws(() => validateCandidate({ ...candidate, provider: 'other-plugin' }, PROVIDER_NAME), /for provider "other-plugin"/)
    })
  })
})

test('provider-contract: 大写目录名被丢弃并有计数，其余候选仍正常返回', () => {
  withRoot(root => {
    writeSkill(root, 'alpha-skill', { name: 'alpha-skill', description: 'Alpha skill' })
    writeSkill(root, 'BadName', { name: 'BadName', description: 'Uppercase dir name' })
    writeSkill(root, 'under_score', { name: 'under_score', description: 'Underscore name' })

    const ctx = makeCtx()
    return mount(ctx, root).list().then(output => {
      assert.deepEqual(output.candidates.map(c => c.name), ['alpha-skill'])
      assert.equal(output.complete, true, '个别条目被丢弃不应让整轮枚举变成不完整')
      const warning = ctx.warnings.find(line => line.includes('候选契约不合规'))
      assert.ok(warning !== undefined, '必须有计数告警')
      assert.match(warning, /2 个技能/)
      assert.match(warning, /BadName/)
    })
  })
})

test('provider-contract: 空描述回落技能名（非空），不会把 undefined 递给宿主', () => {
  withRoot(root => {
    writeSkill(root, 'no-desc', { name: 'no-desc', description: '' })
    return mount(makeCtx(), root).list().then(output => {
      assert.equal(output.candidates.length, 1)
      assert.equal(output.candidates[0].description, 'no-desc')
      assert.doesNotThrow(() => validateCandidate(output.candidates[0], PROVIDER_NAME))
    })
  })
})

test('provider-contract: 缺 description 键时同样回落（旧代码在这里传 undefined）', () => {
  withRoot(root => {
    writeSkill(root, 'bare-skill', { name: 'bare-skill' })
    return mount(makeCtx(), root).list().then(output => {
      assert.equal(output.candidates[0].description, 'bare-skill')
    })
  })
})

test('provider-contract: disable-model-invocation 映射进 invocation.modelInvocable', () => {
  withRoot(root => {
    writeSkill(root, 'hidden-skill', { name: 'hidden-skill', description: 'Hidden', extra: ['disable-model-invocation: true'] })
    return mount(makeCtx(), root).list().then(output => {
      assert.equal(output.candidates[0].invocation.modelInvocable, false)
      assert.equal(output.candidates[0].invocation.userInvocable, true)
    })
  })
})

test('provider-contract: toCandidate 反例 —— 非字符串名 / 非法名 / 非对象', () => {
  assert.equal(isValidSkillName('alpha-skill'), true)
  assert.equal(isValidSkillName('Alpha-skill'), false)
  assert.equal(isValidSkillName('alpha_skill'), false)
  assert.equal(isValidSkillName(''), false)

  assert.equal(toCandidate({ name: 42 }).ok, false)
  assert.equal(toCandidate({ name: 'Bad Name', description: 'x' }).ok, false)
  assert.equal(toCandidate({ name: 'Bad Name', description: 'x' }).reason, 'invalid-name')
  assert.equal(toCandidate(null).ok, false)
})

// ---------------------------------------------------------------- R4 可加载
test('provider-contract: get() 返回去 frontmatter 的正文，并通过宿主 validateDefinition', () => {
  withRoot(async root => {
    writeSkill(root, 'alpha-skill', { name: 'alpha-skill', description: 'Alpha skill', extra: ['whenToUse: 当需要 Alpha 时'] })
    const provider = mount(makeCtx(), root)
    const output = await provider.list()
    const candidate = output.candidates[0]
    const definition = await provider.get(candidate)

    assert.doesNotThrow(() => validateDefinition(definition))
    assert.equal(definition.name, candidate.name, '宿主断言 definition.name === candidate.name')
    assert.equal(definition.provider, PROVIDER_NAME)
    assert.equal(definition.path, candidate.path)
    assert.equal(definition.content.includes('---'), false, 'content 必须去掉 frontmatter')
    assert.match(definition.content, /Body of alpha-skill/)
    assert.equal(definition.metadata.disableModelInvocation, false)
  }).then(result => result)
})

test('provider-contract: get() 无本地文件 / 读失败都抛带码错误', async () => {
  await withRoot(async root => {
    const provider = mount(makeCtx(), root)
    await assert.rejects(
      () => provider.get({ name: 'ghost-skill', description: 'ghost', locator: { name: 'ghost-skill' } }),
      error => error.code === 'SKILL_NO_LOCAL_FILE' && error.name === 'SkillError',
    )
    await assert.rejects(
      () => provider.get({ name: 'ghost-skill', description: 'ghost', locator: { path: join(root, 'missing.md') } }),
      error => error.code === 'SKILL_READ_FAILED' && error.name === 'SkillError',
    )
  })
})

// ---------------------------------------------------------------- R1 / R3 不重入
test('provider-contract: list() 绝不回调 ctx.skills.list()（重入即递归）', async () => {
  withRoot(async root => {
    writeSkill(root, 'alpha-skill', { name: 'alpha-skill', description: 'Alpha skill' })
    let calls = 0
    const ctx = makeCtx({ listImpl: async () => { calls += 1; throw new Error('registry must not be re-entered') } })
    const output = await mount(ctx, root).list()

    assert.equal(calls, 0, 'provider 枚举链上不得出现 ctx.skills.list()')
    assert.equal(output.candidates.length, 1)
  })
})

test('provider-contract: 注册表抛错也不影响 provider 枚举结果', async () => {
  withRoot(async root => {
    writeSkill(root, 'alpha-skill', { name: 'alpha-skill', description: 'Alpha skill' })
    const ctx = makeCtx({ listImpl: async () => { throw new Error('boom') } })
    const provider = mount(ctx, root)
    const output = await provider.list()
    assert.equal(output.candidates.length, 1)
  })
})

// ---------------------------------------------------------------- 生命周期
test('provider-contract: fiber 销毁后返回不完整的空观察（不再返回裸数组）', async () => {
  const ctx = makeCtx()
  const provider = mount(ctx, process.cwd())
  ctx.fiber.uid = null
  const output = await provider.list()
  assert.deepEqual(output, { candidates: [], complete: false })
})

test('provider-contract: 内部异常降级为 { candidates: [], complete: false }', async () => {
  const ctx = makeCtx()
  const provider = mount(ctx, process.cwd(), {
    collect() { throw new Error('scan blew up') },
  })
  const output = await provider.list()
  assert.deepEqual(output, { candidates: [], complete: false })
  assert.ok(ctx.warnings.some(line => line.includes('provider.list failed')))
})

// ---------------------------------------------------------------- R6 零回归：managementOnly
test('provider-contract: schemastery volatile 访问器被解包（真机上 managementOnly 曾是假开关）', () => {
  // 真机取证：.volatile() 字段经 schema 解析后是 { get() } 访问器，不是标量
  const accessor = value => ({ get: () => value })
  const config = normalizeConfig({
    managementOnly: accessor(true),
    budgetLimit: accessor(777),
    announceToSystemPrompt: accessor(true),
    customSkillDirs: accessor(['/tmp/x']),
  })
  assert.equal(config.managementOnly, true)
  assert.equal(config.budgetLimit, 777)
  assert.equal(config.announceToSystemPrompt, true)
  assert.deepEqual(config.customSkillDirs, ['/tmp/x'])

  // 标量形态照旧
  assert.equal(normalizeConfig({ managementOnly: true }).managementOnly, true)
  assert.equal(normalizeConfig({}).managementOnly, false)
})

test('provider-contract: managementOnly 为 true 时必须完全不注册 provider', () => {
  let registered = 0
  const ctx = {
    fiber: { uid: 1 },
    logger: { warn() {} },
    effect(fn) { const dispose = fn(); return () => { if (typeof dispose === 'function') dispose() } },
    inject() {},
    skills: { registerProvider() { registered += 1; return () => {} }, list: async () => [] },
  }
  applyPlugin(ctx, { managementOnly: { get: () => true } })
  assert.equal(registered, 0, 'managementOnly 时不得注册 provider')
})

// ---------------------------------------------------------------- 规模 / 性能
test('provider-contract: 30+ 技能目录在 200ms 内返回且不抛', async () => {
  withRoot(async root => {
    for (let i = 0; i < 32; i += 1) {
      writeSkill(root, `skill-${String(i).padStart(2, '0')}`, {
        name: `skill-${String(i).padStart(2, '0')}`,
        description: `Skill number ${i}`,
      })
    }
    const provider = mount(makeCtx(), root)
    const started = Date.now()
    const output = await provider.list()
    const elapsed = Date.now() - started
    assert.equal(output.candidates.length, 32)
    assert.ok(elapsed < 200, `list() 耗时 ${elapsed}ms，应在 200ms 内`)
    for (const candidate of output.candidates) validateCandidate(candidate, PROVIDER_NAME)
  })
})
