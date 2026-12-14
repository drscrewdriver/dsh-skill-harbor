/**
 * 反篡改「禁用」摘链（src/collect/unlink.js）。
 *
 * 这是插件唯一会破坏性动文件系统的操作，规则四条规定必须守住：
 * 只对链接生效、绝不递归（Windows 上递归删会穿透 junction 删到目标）、
 * 删后目标必须还在、不跟随链接。
 *
 * 回退守护：把「只删链接」放宽成「删目录」、或改成递归删除、或去掉删后自检，
 * 本文件的断言都会红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync, mkdirSync, writeFileSync, existsSync, symlinkSync, rmSync, readFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { isRemovableLink, unlinkSkillLink } from '../src/collect/unlink.js'

/** 造沙盒：root/ 下有指向 target/ 的链接 demo，target 里有 SKILL.md。 */
function linkBox() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-unlink-'))
  const root = join(base, 'skills')
  const target = join(base, 'real-target')
  mkdirSync(root)
  mkdirSync(target)
  const content = '---\nname: demo\ndescription: d\n---\nbody'
  writeFileSync(join(target, 'SKILL.md'), content)
  const link = join(root, 'demo')
  try {
    symlinkSync(target, link, 'junction')
  } catch {
    symlinkSync(target, link, 'dir')
  }
  return { base, root, target, link, content }
}

/** 造沙盒：root/ 下是 copy 装进来的真目录（不可摘除）。 */
function realDirBox() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-unlink-'))
  const root = join(base, 'skills')
  const dir = join(root, 'demo')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), 'x')
  writeFileSync(join(dir, 'extra.txt'), 'keep me')
  return { base, root, dir }
}

// ── A：链接可摘，摘完目标字节不变（不跟随、不删穿） ──────────────
test('unlink: junction 判定为链接，摘除后入口消失而目标完好', () => {
  const box = linkBox()
  try {
    const check = isRemovableLink(box.link)
    assert.equal(check.ok, true, 'junction 必须被判为可摘链接')
    assert.equal(check.kind, 'symlink')

    const result = unlinkSkillLink(box.link, box.target)
    assert.deepEqual(result, { ok: true, kind: 'symlink' })
    assert.equal(existsSync(box.link), false, '入口本身必须消失')
    // 关键：目标目录连同 SKILL.md 必须还在且字节一致 —— 没有递归删除穿过去。
    assert.equal(existsSync(box.target), true, '目标目录必须还在')
    assert.equal(readFileSync(join(box.target, 'SKILL.md'), 'utf8'), box.content)
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── B：普通目录一律拒绝（否则就成了「删用户技能」） ──────────────
test('unlink: 普通目录判 not-a-link，拒绝摘除且目录内容原封不动', () => {
  const box = realDirBox()
  try {
    const check = isRemovableLink(box.dir)
    assert.equal(check.ok, false)
    assert.equal(check.reason, 'not-a-link')
    assert.equal(check.isDirectory, true)

    const result = unlinkSkillLink(box.dir)
    assert.deepEqual(result, { ok: false, reason: 'not-a-link' })
    assert.equal(existsSync(join(box.dir, 'SKILL.md')), true)
    assert.equal(readFileSync(join(box.dir, 'extra.txt'), 'utf8'), 'keep me')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── C：缺路径报 missing；目标就是链接自身时拒绝 ──────────────────
test('unlink: 路径不存在报 missing，target 与链接同名报 target-is-self 且不删', () => {
  const missing = join(mkdtempSync(join(tmpdir(), 'harbor-unlink-')), 'nope')
  assert.deepEqual(isRemovableLink(missing), { ok: false, reason: 'missing' })

  const box = linkBox()
  try {
    // 防「把目标当链接删掉」：target === linkPath 时必须在删之前拒绝。
    const self = unlinkSkillLink(box.link, box.link + '/')
    assert.deepEqual(self, { ok: false, reason: 'target-is-self' })
    assert.equal(existsSync(box.link), true, '被拒绝时链接必须还在')
    assert.equal(existsSync(box.target), true)
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})

// ── D：断链（目标已不在）不再拒删，但删后自检会报安全码 ──────────
test('unlink: 断链仍会摘掉入口，删后自检如实报 target-destroyed-after-unlink', () => {
  // 说明：本模块是早期实现（生产「禁用/清理」走 collect/disable-link.js 的 removeLink），
  // 它的删后自检（「目标必须还在」）无法区分「删穿」与「本来就断链」，断链时必然报安全码。
  // 这里如实断言这条路径：入口照样消失、不抛、失败码逐字可预期 —— 而不是假装成功。
  const box = linkBox()
  try {
    rmSync(box.target, { recursive: true, force: true })
    assert.equal(existsSync(box.target), false)

    let result
    assert.doesNotThrow(() => { result = unlinkSkillLink(box.link, box.target) })
    assert.equal(existsSync(box.link), false, '断链的入口仍然必须被摘掉')
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'target-destroyed-after-unlink', '自检码必须如实反映「删后目标不在」')
  } finally {
    rmSync(box.base, { recursive: true, force: true })
  }
})
