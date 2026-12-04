/**
 * rc.1：链接创建库 + 本地目录收集。
 *
 * B 系列铁律：建一个入口 / 只碰入口不碰目标 / 目标必须含 SKILL.md / 不落在根内 /
 * 同名一律拒 / 建后自检失败清理半成品 / 只读位置允许 link 但零写入。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync, mkdirSync, writeFileSync, existsSync, symlinkSync, rmSync, readdirSync, readFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { validateLinkTarget, createLink, isInsideAnyRoot } from '../src/collect/link-create.js'
import { isLinkPath, removeLink } from '../src/collect/disable-link.js'
import { collectDirectory } from '../src/collect/local-dir.js'
import { skillsFromDirectory } from '../src/market/install.js'
import { IMPORT_LIMITS } from '../src/market/zip.js'

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')

function box() {
  const base = mkdtempSync(join(tmpdir(), 'harbor-lc-'))
  const root = join(base, 'skills')
  mkdirSync(root)
  const target = join(base, 'ext', 'my-skill')
  mkdirSync(target, { recursive: true })
  writeFileSync(join(target, 'SKILL.md'), '---\nname: my-skill\ndescription: d\n---\nbody')
  return { base, root, target, roots: [{ path: root, source: 'user-agents' }] }
}

// B1 + B7：外部只读位置的目录允许建链
test('B1/B7 正常目标建 junction → isLinkPath 真，目标字节不变', () => {
  const b = box()
  try {
    const linkPath = join(b.root, 'my-skill')
    const before = sha(join(b.target, 'SKILL.md'))
    const out = createLink({ target: b.target, linkPath, roots: b.roots })
    assert.equal(out.ok, true)
    assert.ok(isLinkPath(linkPath), 'B1：入口必须是链接')
    assert.ok(existsSync(join(linkPath, 'SKILL.md')), '链接能读穿到目标')
    assert.equal(sha(join(b.target, 'SKILL.md')), before, 'B7：目标零写入')
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

// B2：与 removeLink 对称——摘入口不碰目标
test('B2 createLink → removeLink 摘入口后目标完好', () => {
  const b = box()
  try {
    const linkPath = join(b.root, 'my-skill')
    createLink({ target: b.target, linkPath, roots: b.roots })
    const removed = removeLink(linkPath)
    assert.equal(removed.ok, true)
    assert.equal(existsSync(linkPath), false, '入口已摘')
    assert.ok(existsSync(join(b.target, 'SKILL.md')), '目标仍在（回归 F7 语义）')
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

// B3：无 SKILL.md 拒绝，且不建半成品
test('B3 目标无 SKILL.md → 拒绝，不留半成品入口', () => {
  const b = box()
  try {
    const empty = join(b.base, 'ext', 'empty')
    mkdirSync(empty, { recursive: true })
    const linkPath = join(b.root, 'empty')
    const out = createLink({ target: empty, linkPath, roots: b.roots })
    assert.equal(out.ok, false)
    assert.equal(out.reason, 'target-no-skill-md')
    assert.equal(existsSync(linkPath), false, '不得留下空入口')
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

// B4：目标落在根内部 / 是根本身 → 拒（防递归/自指）
test('B4 目标在根内或为根 → target-inside-root', () => {
  const b = box()
  try {
    const inside = join(b.root, 'nested')
    mkdirSync(inside, { recursive: true })
    writeFileSync(join(inside, 'SKILL.md'), '---\nname: nested\n---\nx')
    const r1 = validateLinkTarget({ target: inside, roots: b.roots })
    assert.equal(r1.ok, false)
    assert.equal(r1.reason, 'target-inside-root', '根内部的目录不能当链接目标')

    const r2 = validateLinkTarget({ target: b.root, roots: [{ path: b.root, source: 'user-agents' }] })
    assert.equal(r2.ok, false, '目标=根本身也要拒')

    assert.equal(isInsideAnyRoot(b.root, b.roots), true)
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

// B5：同名已存在（真目录或链接）→ name-conflict
test('B5 同名已存在（真目录 / 链接）→ name-conflict，不覆盖', () => {
  const b = box()
  try {
    const realDir = join(b.root, 'my-skill')
    mkdirSync(realDir, { recursive: true })
    writeFileSync(join(realDir, 'SKILL.md'), '---\nname: other\n---\nx')
    const out = createLink({ target: b.target, linkPath: realDir, roots: b.roots })
    assert.equal(out.ok, false)
    assert.equal(out.reason, 'name-conflict')
    assert.equal(readFileSync(join(realDir, 'SKILL.md'), 'utf8').includes('other'), true, '真目录未被覆盖')

    // 已存在链接的情况
    rmSync(realDir, { recursive: true, force: true })
    symlinkSync(b.target, realDir, 'junction')
    const out2 = createLink({ target: b.target, linkPath: realDir, roots: b.roots })
    assert.equal(out2.reason, 'name-conflict', '已存在链接也拒')
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

// 磁盘根拒绝
test('validateLinkTarget 拒绝磁盘根', () => {
  const rootPath = process.platform === 'win32' ? 'C:\\' : '/'
  const r = validateLinkTarget({ target: rootPath, roots: [] })
  assert.equal(r.ok, false, '磁盘根不能作为目标')
})

// ── local-dir：collectDirectory + skillsFromDirectory ────────────────
test('collectDirectory 递归收集、跳过符号链接与隐藏目录', () => {
  const b = box()
  try {
    writeFileSync(join(b.target, 'extra.md'), 'x')
    mkdirSync(join(b.target, '.hidden'), { recursive: true })
    writeFileSync(join(b.target, '.hidden', 'SKILL.md'), 'nope')
    // 一个符号链接（跳过）
    try { symlinkSync(b.root, join(b.target, 'loop'), 'junction') } catch { /* ignore */ }

    const { files, skippedSymlinks } = collectDirectory(b.target)
    const names = files.map(f => f.name)
    assert.ok(names.some(n => n.toLowerCase().endsWith('skill.md')), '应收到 SKILL.md')
    assert.ok(names.some(n => n.endsWith('extra.md')), '同级普通文件也收')
    assert.ok(!names.some(n => n.includes('.hidden')), '隐藏目录被跳过')
    assert.ok(skippedSymlinks >= 1, '符号链接计入 skipped')
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

test('collectDirectory 上限：单文件超限抛 skill-too-large', () => {
  const b = box()
  try {
    writeFileSync(join(b.target, 'big.md'), 'a'.repeat(IMPORT_LIMITS.skillBytes + 10))
    assert.throws(() => collectDirectory(b.target), (err) => err.code === 'skill-too-large')
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})

test('skillsFromDirectory 产出与 parseSkillsFromArchive 同形的技能', () => {
  const b = box()
  try {
    const { skills } = skillsFromDirectory(b.target)
    assert.equal(skills.length, 1)
    assert.equal(skills[0].name, 'my-skill', '技能名取自顶层目录名')
    assert.ok(skills[0].content.includes('name: my-skill'))
    assert.ok(Array.isArray(skills[0].siblings))
  } finally {
    rmSync(b.base, { recursive: true, force: true })
  }
})
