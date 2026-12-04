/**
 * 禁用语义（rc.0）：入口 move 进 `<root>/.disabled/` + 磁盘真源 + 四键重建即清理 + 迁移。
 *
 * 取代旧的「改名 `<name>.disabled`」——那是假禁用（宿主 discoverRoot 只扫第一层、
 * 身份取 frontmatter、无 .disabled 过滤，改名后的 junction 仍在层1 → 照旧加载）。
 * 本文件用 `hostSkillNames()` 复刻宿主第一层发现逻辑，验证「禁用后 host 真看不见」。
 *
 * 覆盖 checklist A1–A12 中可单测的部分；A8/A9 的 HTTP 409/403 在 integration-http.test.mjs。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync, mkdirSync, writeFileSync, existsSync, symlinkSync, readdirSync, rmSync,
  readFileSync, unlinkSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { scanRoot, FILE_STATE } from '../src/collect/observe.js'
import {
  DISABLED_SUFFIX, isLinkPath, removeLink, disableEntry, enableEntry, clearDisabledEntry, sweepRebuiltLinks,
} from '../src/collect/disable-link.js'
import {
  DISABLED_DIR, disabledDir, indexPath, fingerprintOf, isBlockedByDisabled, reconcile, listQuarantine,
  migrateLegacyDisabled, collectDisabledAcrossRoots,
} from '../src/collect/quarantine.js'

const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')

/** 复刻宿主 `discoverRoot` 的第一层发现：目录含 SKILL.md 或平铺 .md 才算技能。 */
function hostSkillNames(rootPath) {
  const names = []
  for (const e of readdirSync(rootPath)) {
    const p = join(rootPath, e)
    if (existsSync(join(p, 'SKILL.md'))) names.push(e)
    else if (e.toLowerCase().endsWith('.md')) names.push(e)
  }
  return names
}

/** 造沙盒：root/ 下有一个指向 target/ 的链接 `demo`。 */
function linkBox() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-dis-'))
  const root = join(base, 'skills')
  const target = join(base, 'real-target')
  mkdirSync(root)
  mkdirSync(target)
  writeFileSync(join(target, 'SKILL.md'), '---\nname: demo\ndescription: d\n---\nbody')
  const link = join(root, 'demo')
  try {
    symlinkSync(target, link, 'junction')
  } catch {
    symlinkSync(target, link, 'dir')
  }
  return { base, root, target, link, config: { dshHome: base } }
}

/** 造沙盒：root/ 下有一个 copy 装进来的真目录 `demo`（editable）。 */
function copyBox() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-dis-'))
  const root = join(base, 'skills')
  const dir = join(root, 'demo')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), '---\nname: demo\ndescription: d\n---\nbody')
  return { base, root, dir, config: { dshHome: base } }
}

// ── A1 / A3：禁用后 host 第一层真看不见，且目标零写入 ──────────────────
test('A1/A3 禁用 linked：入口进 .disabled/，host 第一层不再发现，target 字节不变', () => {
  const box = linkBox()
  try {
    const before = sha(join(box.target, 'SKILL.md'))
    assert.ok(hostSkillNames(box.root).includes('demo'), '禁用前 host 能发现')

    const out = disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    assert.equal(out.ok, true)

    assert.ok(!hostSkillNames(box.root).includes('demo'), 'A1：禁用后 host 第一层不得再发现该技能')
    assert.ok(existsSync(join(box.root, DISABLED_DIR, 'demo')), 'A2：入口搬进了 .disabled/')
    assert.equal(sha(join(box.target, 'SKILL.md')), before, 'A3：目标零写入')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── 统一禁用：copy 真目录同样 move 进 .disabled/ ───────────────────────
test('copy 真目录也能禁用：move 进 .disabled/ 后 host 不见，恢复后回来', () => {
  const box = copyBox()
  try {
    const before = sha(join(box.dir, 'SKILL.md'))
    const out = disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    assert.equal(out.ok, true)
    assert.ok(!hostSkillNames(box.root).includes('demo'), '禁用后 host 不见')
    assert.equal(sha(join(box.root, DISABLED_DIR, 'demo', 'SKILL.md')), before, '目录内容零写入')

    const q = listQuarantine(box.root)
    assert.equal(q[0].mode, 'copy', 'copy 态 mode 必须为 copy')

    const back = enableEntry(box.config, box.root, 'demo')
    assert.equal(back.ok, true)
    assert.ok(hostSkillNames(box.root).includes('demo'), '恢复后 host 重新可见')
    assert.equal(sha(join(box.dir, 'SKILL.md')), before, '恢复也不改内容')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── A4：恢复 ──────────────────────────────────────────────────────────
test('A4 enable 把入口 move 回第一层，host 重新可见，target 仍零写入', () => {
  const box = linkBox()
  try {
    const before = sha(join(box.target, 'SKILL.md'))
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    const back = enableEntry(box.config, box.root, 'demo')
    assert.equal(back.ok, true)
    assert.ok(existsSync(box.link), '原位置链接回来')
    assert.ok(hostSkillNames(box.root).includes('demo'), '恢复后 host 可见')
    assert.ok(!existsSync(join(box.root, DISABLED_DIR, 'demo')), '禁用库条目已清空')
    assert.equal(sha(join(box.target, 'SKILL.md')), before, 'A4：恢复也不写目标')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── A5：INDEX 被删后以磁盘重建 ────────────────────────────────────────
test('A5 手删 INDEX 后 reconcile/listQuarantine 仍凭磁盘重建条目', () => {
  const box = linkBox()
  try {
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    const fp = fingerprintOf(box.target)
    unlinkSync(indexPath(box.root))
    assert.ok(existsSync(indexPath(box.root)) === false, 'INDEX 已删')

    const q = listQuarantine(box.root)
    assert.equal(q.length, 1, '磁盘条目仍在，重建回来')
    assert.equal(q[0].dirName, 'demo')
    assert.equal(q[0].mode, 'link')
    assert.equal(q[0].fingerprint, fp, '指纹与目标 SKILL.md 一致')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── A6：四键各命中一次 ────────────────────────────────────────────────
test('A6 四键 name / dirName / targetRealpath / fingerprint 各命中一次均判 blocked', () => {
  const box = linkBox()
  try {
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    const entry = listQuarantine(box.root)[0]

    assert.ok(isBlockedByDisabled(box.root, { name: 'DEMO' }), 'name 命中（大小写不敏感）')
    assert.ok(isBlockedByDisabled(box.root, { dirName: 'demo' }), 'dirName 命中')
    assert.ok(isBlockedByDisabled(box.root, { targetRealpath: entry.targetRealpath }), 'targetRealpath 命中')
    assert.ok(isBlockedByDisabled(box.root, { fingerprint: entry.fingerprint }), 'fingerprint 命中')
    assert.equal(isBlockedByDisabled(box.root, { name: 'other', dirName: 'other' }), null, '无关候选不命中')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── A7：重建即清理（只摘新链接，不碰目标）───────────────────────────
test('A7 外部重建同名链接 → sweepRebuiltLinks 只摘新入口，禁用库与目标保留', () => {
  const box = linkBox()
  try {
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    // 模拟外部重装
    symlinkSync(box.target, box.link, 'junction')
    const swept = sweepRebuiltLinks(box.config, box.root)
    assert.deepEqual(swept.cleaned, ['demo'], '必须摘掉重建的那条')
    assert.equal(existsSync(box.link), false, '重建入口已消失')
    assert.ok(existsSync(join(box.root, DISABLED_DIR, 'demo')), '禁用库条目保留')
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标不动')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── A10：.disabled 被真技能占用 → quarantine-conflict ────────────────
test('A10 .disabled 已被真技能占用（含 SKILL.md）→ 拒绝禁用', () => {
  const box = linkBox()
  try {
    mkdirSync(disabledDir(box.root), { recursive: true })
    writeFileSync(join(disabledDir(box.root), 'SKILL.md'), '---\nname: hijack\n---\nx')
    const out = disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    assert.equal(out.ok, false)
    assert.equal(out.reason, 'quarantine-conflict', '不静默换库')
    assert.ok(existsSync(box.link), '入口保持原样')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── clearDisabledEntry：永久清理 ──────────────────────────────────────
test('清理禁用条目：链接用 removeLink，真目录 rm 且断言在 .disabled 内', () => {
  const box = linkBox()
  try {
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    const out = clearDisabledEntry(box.config, box.root, 'demo')
    assert.equal(out.ok, true)
    assert.equal(listQuarantine(box.root).length, 0, '禁用库已空')
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标仍在（只摘了链接入口）')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('clearDisabledEntry 越界防护：dirName 指向库外一律拒绝', () => {
  const box = copyBox()
  try {
    const out = clearDisabledEntry(box.config, box.root, '../demo')
    assert.equal(out.ok, false, '不得删到 .disabled 之外')
    assert.ok(existsSync(box.dir), '真目录必须保住')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── A11：旧改名尾巴 + 旧 disabled.json 迁移 ──────────────────────────
test('A11 迁移旧 `<name>.disabled` 尾巴 + disabled.json → .disabled/，二次运行幂等', () => {
  const base = mkdtempSync(join(tmpdir(), 'harbor-mig-'))
  const root = join(base, 'skills')
  mkdirSync(root, { recursive: true })
  const legacy = join(root, `demo${DISABLED_SUFFIX}`)
  mkdirSync(legacy)
  writeFileSync(join(legacy, 'SKILL.md'), '---\nname: demo\ndescription: d\n---\nbody')
  // 一个无 tombstone 的尾巴 → unknown-disabled
  const orphan = join(root, `ghost${DISABLED_SUFFIX}`)
  mkdirSync(orphan)
  writeFileSync(join(orphan, 'SKILL.md'), '---\nname: ghost\n---\nx')
  const config = { dshHome: base }

  const table = { demo: { disabledAt: 123, rootPath: root } }
  const run = () => migrateLegacyDisabled(config, [{ path: root }], {
    tableFor: () => table,
    legacyStatePath: () => join(base, 'skill-harbor', 'disabled.json'),
  })

  try {
    const r1 = run()
    assert.deepEqual(r1.moved, ['demo'], '有 tombstone 的搬入并记 moved')
    assert.deepEqual(r1.unknown, ['ghost'], '无 tombstone 的标 unknown-disabled')
    assert.ok(!existsSync(legacy) && !existsSync(orphan), '旧尾巴已不在原处')
    const q = listQuarantine(root)
    assert.equal(q.find(e => e.dirName === 'demo').disabledAt, 123, 'tombstone 的 disabledAt 带入')
    assert.equal(q.find(e => e.dirName === 'ghost').unknown, true, 'ghost 标 unknown')

    const before = readdirSync(disabledDir(root)).sort()
    const r2 = run()
    assert.deepEqual(r2.moved, [], '二次运行无新 move')
    assert.deepEqual(readdirSync(disabledDir(root)).sort(), before, '禁用库物理结构不变（幂等）')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// ── A12：不同根同名互不干扰 ──────────────────────────────────────────
test('A12 根 A 禁用 demo 不影响根 B 的 demo（各根一份 .disabled 库）', () => {
  const base = mkdtempSync(join(tmpdir(), 'harbor-two-'))
  const rootA = join(base, 'a')
  const rootB = join(base, 'b')
  for (const r of [rootA, rootB]) {
    mkdirSync(join(r, 'demo'), { recursive: true })
    writeFileSync(join(r, 'demo', 'SKILL.md'), '---\nname: demo\ndescription: d\n---\nbody')
  }
  const config = { dshHome: base }
  try {
    disableEntry(config, rootA, 'demo', { name: 'demo' })
    assert.ok(hostSkillNames(rootB).includes('demo'), '根 B 不受影响')
    assert.ok(!hostSkillNames(rootA).includes('demo'), '根 A 已禁用')

    const agg = collectDisabledAcrossRoots([{ path: rootA }, { path: rootB }])
    assert.equal(agg.length, 1, '跨根聚合只根 A 有一条')
    assert.equal(agg[0].rootPath, rootA)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// ── reconcile 以磁盘为准，INDEX 落后时对齐 ───────────────────────────
test('reconcile 对齐磁盘：外部直接往 .disabled 塞目录也能被纳入', () => {
  const box = copyBox()
  try {
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    // 外部直接建一个禁用目录
    mkdirSync(join(disabledDir(box.root), 'manual'), { recursive: true })
    writeFileSync(join(disabledDir(box.root), 'manual', 'SKILL.md'), '---\nname: manual\n---\nx')
    const entries = reconcile(box.root)
    assert.ok(entries.manual, 'reconcile 把外部条目纳入')
    assert.equal(entries.manual.mode, 'copy')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── 回归：禁用库目录本身不算技能（不被 scanRoot 列出）──────────────
test('scanRoot 跳过 .disabled（隔离库不进技能列表）', () => {
  const box = copyBox()
  try {
    disableEntry(box.config, box.root, 'demo', { name: 'demo' })
    const hits = scanRoot({ path: box.root, source: 'user-agents', rank: 500 })
    assert.equal(hits.find(h => h.name === DISABLED_DIR), undefined, '.disabled 不作为目录技能')
    assert.equal(hits.find(h => h.name === 'demo'), undefined, '禁用库内的 demo 不被扫到')
    assert.equal(hits.length, 0, '该根禁用后无技能')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})
