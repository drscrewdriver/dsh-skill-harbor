import { test } from 'node:test'
import assert from 'node:assert/strict'

import { SOURCE_RANK, SOURCES, rankOf, outranks } from '../src/collect/ranks.js'
import { findProjectRoot } from '../src/collect/roots.js'
import { parseBool, parseFrontmatter, splitFrontmatter, extractSkillMeta } from '../src/collect/frontmatter.js'
import { applyShadowing, visibleSkills } from '../src/collect/shadow.js'
import { FILE_STATE, isWritable, announcementChars } from '../src/collect/observe.js'
import { isMounted } from '../src/provider/lifecycle.js'

// ---------------------------------------------------------------- rank 表钉死
test('rank 表与官方向量完全一致（7 项，含 runtime=250）', () => {
  assert.deepEqual({ ...SOURCE_RANK }, {
    'project-dsh': 100,
    'project-agents': 200,
    runtime: 250,
    custom: 300,
    'user-dsh': 400,
    'user-agents': 500,
    bundled: 600,
  })
  assert.equal(SOURCES.length, 7)
})

test('runtime 夹在 project-agents 与 custom 之间，不是最后', () => {
  assert.ok(rankOf('runtime') > rankOf('project-agents'))
  assert.ok(rankOf('runtime') < rankOf('custom'))
  assert.ok(rankOf('bundled') > rankOf('user-agents'))
})

test('outranks: 小者胜；未知 source 永不获胜', () => {
  assert.equal(outranks('project-dsh', 'bundled'), true)
  assert.equal(outranks('bundled', 'project-dsh'), false)
  assert.equal(rankOf('unknown-source'), Number.MAX_SAFE_INTEGER)
  assert.equal(outranks('unknown-source', 'bundled'), false)
})

// ---------------------------------------------------------------- frontmatter
test('布尔六种写法全部收敛', () => {
  for (const v of ['true', 'TRUE', '1', 'yes', 'YES', 'on', 'On']) assert.equal(parseBool(v), true, v)
  for (const v of ['false', '0', 'no', 'off', 'OFF']) assert.equal(parseBool(v), false, v)
  assert.equal(parseBool('maybe'), undefined)
  assert.equal(parseBool(undefined), undefined)
})

test('块标量 | 保留换行，> 折叠为空格', () => {
  const literal = parseFrontmatter('description: |\n  line one\n  line two')
  assert.equal(literal.description, 'line one\nline two')

  const folded = parseFrontmatter('description: >\n  line one\n  line two')
  assert.equal(folded.description, 'line one line two')
})

test('frontmatter 分隔只认文件开头，正文含 --- 不受影响', () => {
  const text = '---\nname: foo\n---\nbody\n---\nmore'
  const { raw, body } = splitFrontmatter(text)
  assert.equal(raw, 'name: foo')
  assert.ok(body.includes('more'))
})

test('extractSkillMeta: whenToUse 两种写法都认，布尔默认值正确', () => {
  const a = extractSkillMeta('---\nname: a\ndescription: d\nwhenToUse: w\n---\nbody')
  assert.equal(a.whenToUse, 'w')
  assert.equal(a.disableModelInvocation, false)
  assert.equal(a.userInvocable, true)

  const b = extractSkillMeta('---\nname: b\nwhen_to_use: w2\ndisable-model-invocation: yes\nuser-invocable: off\n---\n')
  assert.equal(b.whenToUse, 'w2')
  assert.equal(b.disableModelInvocation, true)
  assert.equal(b.userInvocable, false)
})

// ---------------------------------------------------------------- 三态 + 遮蔽
test('announcementChars 只算三层字段，不含正文', () => {
  const a = announcementChars({ name: 'ab', description: 'cde', whenToUse: 'f' })
  assert.equal(a, 6)
})

test('isWritable: 只有 editable 且带 path 才可写', () => {
  assert.equal(isWritable({ fileState: FILE_STATE.EDITABLE, path: '/x/SKILL.md' }), true)
  assert.equal(isWritable({ fileState: FILE_STATE.EDITABLE }), false)
  assert.equal(isWritable({ fileState: FILE_STATE.PROVIDER_FILE, path: '/x' }), false)
  assert.equal(isWritable({ fileState: FILE_STATE.VIRTUAL }), false)
})

test('遮蔽：同名三文件 rank 100/300/600 → 只有 100 无 shadowedBy', () => {
  const input = [
    { name: 'dup', source: 'project-dsh' },
    { name: 'custom', source: 'bundled' },
    { name: 'shadowed-custom', source: 'custom' },
  ]
  const observations = [
    { name: 'dup', source: 'custom', rank: 300 },
    { name: 'dup', source: 'project-dsh', rank: 100 },
    { name: 'dup', source: 'bundled', rank: 600 },
  ]
  const out = applyShadowing(observations)
  const winner = out.find(o => o.source === 'project-dsh')
  assert.equal(winner.shadowedBy, undefined)
  for (const o of out.filter(x => x.source !== 'project-dsh')) {
    assert.deepEqual(o.shadowedBy, { source: 'project-dsh', rank: 100 })
  }
  assert.equal(visibleSkills(out).length, 1)
})

test('遮蔽：rank 相同视为并列，互不遮蔽', () => {
  const out = applyShadowing([
    { name: 'tie', source: 'custom', rank: 300 },
    { name: 'tie', source: 'custom', rank: 300 },
  ])
  assert.ok(out.every(o => o.shadowedBy === undefined))
})

test('遮蔽：名字大小写不敏感（Windows 语义）', () => {
  const out = applyShadowing([
    { name: 'Foo', source: 'project-dsh', rank: 100 },
    { name: 'foo', source: 'bundled', rank: 600 },
  ])
  const loser = out.find(o => o.source === 'bundled')
  assert.deepEqual(loser.shadowedBy, { source: 'project-dsh', rank: 100 })
})

// ---------------------------------------------------------------- mounted 守卫
test('isMounted: uid 为 null 表示已销毁（不是 undefined）', () => {
  assert.equal(isMounted({ fiber: { uid: 7 } }), true)
  assert.equal(isMounted({ fiber: { uid: 0 } }), true, '根 fiber uid=0 算存活')
  assert.equal(isMounted({ fiber: { uid: null } }), false)
  assert.equal(isMounted({}), true, '无 fiber 概念的环境放行')
})
