/**
 * 页内设置视图契约（0.9.69 切片）。
 * 每例对应一次真实误判：默认值写死一份随宿主漂移、越界/看不懂的值被猜成开启、
 * 缺席被当成「下限」、没有变化也发一次写、入口没注册却画成「已注册」。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { Config } from '../src/index.js'
import { DEFAULT_BUDGET_LIMIT, normalizeConfig } from '../src/config.js'
import {
  ENTRY_KINDS,
  SETTINGS_CLASS,
  SETTINGS_FIELDS,
  diffPatch,
  entryPresence,
  readBoolean,
  readList,
  readNumber,
  renderSettingsView,
  settingsModel,
} from '../src/client/settings-view.js'

function fakeDoc() {
  const node = (tag) => ({
    tag,
    children: [],
    attributes: {},
    className: '',
    textContent: '',
    appendChild(child) { this.children.push(child) },
    addEventListener(name, fn) { (this.listeners ??= {})[name] = fn },
    setAttribute(name, value) { this.attributes[name] = String(value) },
  })
  return { createElement: (tag) => node(tag) }
}

function walk(node, out = []) {
  out.push(node)
  for (const child of node.children ?? []) walk(child, out)
  return out
}

test('默认值与 src/config.js 同源 —— 不出现第二份默认值', () => {
  const host = normalizeConfig({})
  const model = settingsModel({}, { defaults: host })
  assert.equal(model.values.budgetLimit, host.budgetLimit)
  assert.equal(model.values.budgetLimit, DEFAULT_BUDGET_LIMIT)
  assert.equal(model.values.announceToSystemPrompt, host.announceToSystemPrompt)
  assert.equal(model.values.managementOnly, host.managementOnly)
  assert.deepEqual(model.values.customSkillDirs, host.customSkillDirs)
  assert.deepEqual(model.changed, {}, '全默认 → 没有任何「与默认值不同」的键')
  assert.deepEqual(model.invalid, [], '缺席不是无效值，也不能被夹成下限')
})

test('字段表与宿主 Config schema 一一对应（volatile/重挂标记不各说一套）', () => {
  assert.deepEqual(
    SETTINGS_FIELDS.map(f => f.key).sort(),
    Object.keys(Config.dict ?? {}).sort(),
    '页内设置覆盖宿主配置全部字段，且不多出宿主没有的键',
  )
  for (const field of SETTINGS_FIELDS) {
    const schemaField = Config.dict?.[field.key]
    const hostVolatile = schemaField.meta?.volatile !== undefined
    assert.equal(field.volatile, hostVolatile, `${field.key} 的 volatile 标记与宿主不一致`)
    assert.equal(field.needsRemount, !hostVolatile, `${field.key} 非 volatile 就必须标「重挂后生效」`)
  }
})

test('布尔判值只认白名单，其余回默认值（不猜）', () => {
  assert.equal(readBoolean(true), true)
  assert.equal(readBoolean(false), false)
  assert.equal(readBoolean('on'), true)
  assert.equal(readBoolean(' OFF '), false)
  assert.equal(readBoolean('true'), true)
  for (const junk of [1, 0, 'yes', 'no', 'null', 'maybe', '', [], {}, null, undefined]) {
    assert.equal(readBoolean(junk), undefined, `${JSON.stringify(junk)} 不能被猜成布尔`)
  }
  const model = settingsModel({ announceToSystemPrompt: 'maybe' }, { defaults: normalizeConfig({}) })
  assert.equal(model.values.announceToSystemPrompt, false, '看不懂 → 宿主的默认 false')
  assert.deepEqual(model.invalid, ['announceToSystemPrompt'], '看不懂的键要进 invalid（给界面提示）')
})

test('数字判值夹到 schema 区间，缺席/非数回默认值而不是下限', () => {
  assert.equal(readNumber(2500, { min: 1, max: 1_000_000 }), 2500)
  assert.equal(readNumber('0'), 1, '下限之下夹到 1')
  assert.equal(readNumber(-42), 1)
  assert.equal(readNumber(9_999_999), 1_000_000, '上限之上夹到 schema max')
  assert.equal(readNumber(' 3000 '), 3000)
  assert.equal(readNumber(undefined), undefined, '缺席不是 0，也不是下限')
  assert.equal(readNumber(''), undefined)
  assert.equal(readNumber('abc'), undefined)
  assert.equal(readNumber(Number.POSITIVE_INFINITY), undefined, 'Infinity 不是合法上限')
  assert.equal(readNumber(Number.NaN), undefined)
  const model = settingsModel({ budgetLimit: 'abc' }, { defaults: normalizeConfig({}) })
  assert.equal(model.values.budgetLimit, DEFAULT_BUDGET_LIMIT)
  assert.deepEqual(model.invalid, ['budgetLimit'])
})

test('列表判值按内容归一，字符串按逗号切', () => {
  assert.deepEqual(readList([' a ', 'b', '', 3]), ['a', 'b'])
  assert.deepEqual(readList('~/.agents/skills, /opt/skills'), ['~/.agents/skills', '/opt/skills'])
  assert.equal(readList('   '), undefined)
  assert.equal(readList(42), undefined)
})

test('diffPatch 只回变化的键，没变化就是 null（空对象会让写者误发一次写）', () => {
  const before = { budgetLimit: 4000, announceToSystemPrompt: false, managementOnly: false, customSkillDirs: [] }
  assert.equal(diffPatch(before, before), null)
  assert.equal(diffPatch(before, { ...before, budgetLimit: 5000 }).budgetLimit, 5000)
  assert.deepEqual(diffPatch(before, { ...before, announceToSystemPrompt: true }), { announceToSystemPrompt: true })
  assert.deepEqual(diffPatch(before, { ...before, customSkillDirs: ['x'] }), { customSkillDirs: ['x'] }, '列表变了要算变化')
  assert.equal(diffPatch({ customSkillDirs: ['x'] }, { customSkillDirs: [' x '] }), null, '内容相同不算变化（引用不同也不行）')
})

test('入口显隐是读数：没账本就是 unknown，不画成已注册', () => {
  const unknown = entryPresence(undefined)
  assert.equal(unknown.known, false)
  assert.deepEqual(unknown.entries.map(e => e.state), ['unknown', 'unknown', 'unknown'])
  assert.deepEqual(unknown.entries.map(e => e.kind), ENTRY_KINDS)

  const partial = entryPresence([
    { event: 'apply:registering' },
    { event: 'settings-section:registered' },
    { event: 'noise' },
  ])
  assert.equal(partial.known, true)
  const byKind = Object.fromEntries(partial.entries.map(e => [e.kind, e.state]))
  assert.equal(byKind.configArea, 'missing', '有账本但没这条注册记录 → missing，不是 unknown')
  assert.equal(byKind.settingsSection, 'registered')
  assert.equal(byKind.sidebarSeat, 'missing')
})

test('渲染：热改字段可改，重挂字段带徽标且禁用，入口三行带状态', () => {
  const doc = fakeDoc()
  const model = settingsModel({ budgetLimit: 5000, customSkillDirs: ['/opt/skills'] }, { defaults: normalizeConfig({}) })
  const view = renderSettingsView(doc, model, entryPresence([{ event: 'seat:installed' }]), {})
  const nodes = walk(view)

  const byField = (key) => nodes.filter(n => n.attributes['data-field'] === key && n.tag === 'input')
  assert.equal(byField('budgetLimit')[0].attributes.value, '5000')
  assert.equal(byField('budgetLimit')[0].attributes.disabled, undefined, 'volatile 数字可改')
  assert.equal(byField('customSkillDirs')[0].attributes.value, '/opt/skills')
  assert.equal(byField('customSkillDirs')[0].attributes.disabled, 'disabled', '非 volatile 不给热开关（假面）')
  assert.equal(byField('announceToSystemPrompt')[0].attributes.disabled, undefined)

  const badges = nodes.filter(n => n.className === SETTINGS_CLASS.badge)
  assert.equal(badges.length, 1, '只有重挂字段带徽标')
  assert.equal(badges[0].textContent, '重挂后生效')

  const hint = nodes.find(n => n.className === SETTINGS_CLASS.hint)
  assert.equal(hint.attributes['data-changed'], 'true')
  assert.match(hint.textContent, /budgetLimit/)
  assert.match(hint.textContent, /customSkillDirs/)

  const entries = nodes.filter(n => n.attributes['data-kind'] !== undefined)
  assert.equal(entries.length, 3)
  const seen = Object.fromEntries(entries.map(e => [e.attributes['data-kind'], e.attributes['data-state']]))
  assert.equal(seen.sidebarSeat, 'registered')
  assert.equal(seen.configArea, 'missing')
})
