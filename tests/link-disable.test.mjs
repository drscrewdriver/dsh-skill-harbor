/**
 * 链接式技能：识别 → 改名禁用 → 重建即清理。
 *
 * 这三条是本功能的契约，任何一条破了都会让「禁用了但 DSH 还能读」重现：
 * 1. 链接必须被**识别**（旧代码静默跳过 → 面板不显示、DSH 却在用）
 * 2. 禁用必须**只改名**，目标目录毫发无损（反篡改）
 * 3. 外部重建同名链接时，**只摘新建的那条**，`.disabled` 保持
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync, mkdirSync, writeFileSync, existsSync, symlinkSync, readdirSync, rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { scanRoot, FILE_STATE } from '../src/collect/observe.js'
import {
  DISABLED_SUFFIX, disableLink, enableLink, sweepRebuiltLinks, readDisabled, isLinkPath,
} from '../src/collect/disable-link.js'

/** 造沙盒：root/ 下有一个指向 target/ 的链接 `demo`。 */
function sandbox() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-link-'))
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

test('链接被识别为 linked（不再静默跳过）', () => {
  const box = sandbox()
  try {
    const hits = scanRoot({ path: box.root, source: 'user-agents', rank: 500 })
    const demo = hits.find(h => h.name === 'demo')
    assert.ok(demo, '链接目录必须出现在扫描结果里（旧代码 isSymbolicLink() 直接 continue）')
    assert.equal(demo.linked, true, '必须标记 linked')
    assert.ok(typeof demo.linkTarget === 'string' && demo.linkTarget.length > 0, '必须解析出目标')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('禁用只改名：链接变成 .disabled，目标目录毫发无损', () => {
  const box = sandbox()
  try {
    const out = disableLink(box.config, box.root, 'demo')
    assert.equal(out.ok, true)
    assert.equal(readdirSync(box.root).join(','), `demo${DISABLED_SUFFIX}`)
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标必须完好（反篡改底线）')
    assert.ok(isLinkPath(join(box.root, `demo${DISABLED_SUFFIX}`)), '改名后仍是链接')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('禁用记 tombstone，enable 能恢复原名并清记录', () => {
  const box = sandbox()
  try {
    disableLink(box.config, box.root, 'demo')
    assert.equal(readDisabled(box.config).demo !== undefined, true, '必须留 tombstone 以保持禁用态')

    const back = enableLink(box.config, box.root, 'demo')
    assert.equal(back.ok, true)
    assert.ok(existsSync(box.link), '原名必须回来')
    assert.equal(readDisabled(box.config).demo, undefined, '电梯记录必须清掉')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('外部重建链接 → 巡检只摘新建那条，.disabled 与目标都保留', () => {
  const box = sandbox()
  try {
    disableLink(box.config, box.root, 'demo')
    // 模拟外部程序重新装回来
    symlinkSync(box.target, box.link, 'junction')
    assert.deepEqual(readdirSync(box.root).sort(), ['demo', `demo${DISABLED_SUFFIX}`])

    const swept = sweepRebuiltLinks(box.config, box.root)
    assert.deepEqual(swept.cleaned, ['demo'], '必须摘掉重建的那条')
    assert.deepEqual(readdirSync(box.root), [`demo${DISABLED_SUFFIX}`], '禁用版本必须保留')
    assert.ok(existsSync(join(box.target, 'SKILL.md')), '目标始终不动')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

test('真目录永不被动：对非链接调用 disable 必须拒绝', () => {
  const base = mkdtempSync(join(tmpdir(), 'harbor-link-'))
  const root = join(base, 'skills')
  mkdirSync(join(root, 'real'), { recursive: true })
  try {
    const out = disableLink({ dshHome: base }, root, 'real')
    assert.equal(out.ok, false)
    assert.equal(out.reason, 'not-a-link', '普通目录必须拒绝，否则就成了删用户技能')
    assert.ok(existsSync(join(root, 'real')), '目录必须原样保留')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('LINKED 状态不是可写状态（目标只读）', () => {
  assert.notEqual(FILE_STATE.LINKED, FILE_STATE.EDITABLE)
  assert.equal(FILE_STATE.LINKED, 'linked')
})
