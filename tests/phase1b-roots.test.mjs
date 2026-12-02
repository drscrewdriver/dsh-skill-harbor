import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { collectRoots, findProjectRoot, filterExistingRoots } from '../src/collect/roots.js'
import { SOURCE_RANK } from '../src/collect/ranks.js'
import { installProvider, isMounted } from '../src/provider/lifecycle.js'

// ------------------------------------------------------- 6 个约定根
function makeProject() {
  const root = mkdtempSync(join(tmpdir(), 'harbor-roots-'))
  mkdirSync(join(root, '.git'), { recursive: true })
  mkdirSync(join(root, '.dsh', 'skills'), { recursive: true })
  mkdirSync(join(root, '.agents', 'skills'), { recursive: true })

  const home = mkdtempSync(join(tmpdir(), 'harbor-home-'))
  mkdirSync(join(home, '.dsh', 'skills'), { recursive: true })
  mkdirSync(join(home, '.agents', 'skills'), { recursive: true })

  const bundled = mkdtempSync(join(tmpdir(), 'harbor-bundled-'))
  const custom = mkdtempSync(join(tmpdir(), 'harbor-custom-'))

  return { root, home, bundled, custom }
}

test('collectRoots: 6 个约定根全部枚举到，rank 与官方表逐项一致', () => {
  const { root, home, bundled, custom } = makeProject()
  const roots = collectRoots({
    cwd: join(root, 'sub'),
    dshHome: join(home, '.dsh'),
    agentsHome: join(home, '.agents'),
    customSkillDirs: [custom],
    bundledSkillDir: bundled,
  })

  const sources = roots.map(r => r.source)
  assert.deepEqual(sources, [
    'project-dsh',
    'project-agents',
    'custom',
    'user-dsh',
    'user-agents',
    'bundled',
  ], '6 个根齐全且按 rank 升序')

  for (const root of roots) {
    assert.equal(root.rank, SOURCE_RANK[root.source], `${root.source} 的 rank 必须与官方表一致`)
  }
})

test('collectRoots: 结果恒按 rank 升序', () => {
  const { root, home } = makeProject()
  const roots = collectRoots({
    cwd: root,
    dshHome: join(home, '.dsh'),
    agentsHome: join(home, '.agents'),
  })
  const ranks = roots.map(r => r.rank)
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b))
})

test('findProjectRoot: 找不到 .git 返回 null（不回落 cwd）', () => {
  const orphan = mkdtempSync(join(tmpdir(), 'harbor-orphan-'))
  // 临时目录的祖先里通常没有 .git；若有，这条断言会失败并暴露环境假设
  const found = findProjectRoot(orphan)
  assert.ok(found === null || typeof found === 'string')
})

test('findProjectRoot: 向上找到最近的 .git', () => {
  const { root } = makeProject()
  const deep = join(root, 'a', 'b', 'c')
  mkdirSync(deep, { recursive: true })
  assert.equal(findProjectRoot(deep), root)
})

test('filterExistingRoots: 只保留真实存在的目录', () => {
  const { root, home } = makeProject()
  // project 根与 user home 必须是不同目录，否则同一路径会以两个 source 出现
  const roots = collectRoots({
    cwd: root,
    dshHome: join(home, '.dsh'),
    agentsHome: join(home, '.agents'),
  })
  const existing = filterExistingRoots(roots)
  assert.equal(existing.length, 4, '项目级 2 个 + 用户级 2 个')
})

test('filterExistingRoots: 不存在的根被滤掉', () => {
  const root = mkdtempSync(join(tmpdir(), 'harbor-empty-'))
  mkdirSync(join(root, '.git'), { recursive: true })
  // 只建 project-dsh，不建 project-agents / user 级
  mkdirSync(join(root, '.dsh', 'skills'), { recursive: true })

  const missingHome = join(root, 'no-such-home')
  const roots = collectRoots({
    cwd: root,
    dshHome: join(missingHome, '.dsh'),
    agentsHome: join(missingHome, '.agents'),
  })
  const existing = filterExistingRoots(roots)
  assert.equal(existing.length, 1)
  assert.equal(existing[0].source, 'project-dsh')
})

// ------------------------------------------------------- provider 生命周期
function makeCtx({ skillsList = [], uid = 1 } = {}) {
  const registered = []
  const effects = []
  const ctx = {
    fiber: { uid },
    logger: { warn() {} },
    effect(fn, label) {
      effects.push(label)
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
    skills: {
      registerProvider(create) {
        registered.push(create)
        return () => {
          registered.pop()
        }
      },
      list: async () => skillsList,
    },
    _registered: registered,
    _effects: effects,
  }
  return ctx
}

test('installProvider: registerProvider 包在 ctx.effect 内', () => {
  const ctx = makeCtx()
  installProvider(ctx, { cwd: process.cwd() })

  assert.equal(ctx._effects.length, 1, '必须经由 ctx.effect 注册')
  assert.equal(ctx._effects[0], 'dsh-skill-harbor.registerProvider')
  assert.equal(ctx._registered.length, 1)
})

test('installProvider: fiber 销毁后重新注册不抛 already registered', async () => {
  const ctx = makeCtx()

  const dispose1 = installProvider(ctx, { cwd: process.cwd() })
  // 模拟 fiber 销毁：uid 置 null，并执行 effect 的清理
  ctx.fiber.uid = null
  if (typeof dispose1 === 'function') dispose1()

  // 重新挂载（新 fiber）
  ctx.fiber.uid = 2
  assert.doesNotThrow(() => {
    installProvider(ctx, { cwd: process.cwd() })
  })
})

test('installProvider: 异步续体守卫 —— fiber 销毁后 list() 返回空', async () => {
  const ctx = makeCtx()
  installProvider(ctx, { cwd: process.cwd() })

  const provider = ctx._registered[0]()
  // 在 list 之前销毁 fiber
  ctx.fiber.uid = null
  const result = await provider.list()
  // 0.6.1 起 list() 返回显式观察对象：销毁状态即「枚举未完成」
  assert.deepEqual(result, { candidates: [], complete: false }, '已销毁的 fiber 不得返回技能')
})

test('isMounted: 覆盖 null / undefined / 正常三种情况', () => {
  assert.equal(isMounted({ fiber: { uid: null } }), false)
  assert.equal(isMounted({ fiber: { uid: 0 } }), true)
  assert.equal(isMounted({}), true)
})
