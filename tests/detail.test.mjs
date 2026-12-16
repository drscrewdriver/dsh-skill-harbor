/**
 * 详情抽屉契约（0.9.65）。
 * 每例对应一次真机症状：抽屉把列表滚动带走了、Esc 关不掉、链接态给出「删除文件」、
 * 缺键条目把整表抛穿。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { DETAIL_CLASS, createDrawer, detailActions, detailFacts } from '../src/client/detail.js'

function fakeDoc() {
  const doc = {
    keydown: [],
    addEventListener(type, fn) { if (type === 'keydown') this.keydown.push(fn) },
    press(key) { for (const fn of this.keydown.slice()) fn({ key }) },
    createElement(tag) {
      return {
        tagName: tag,
        className: '',
        textContent: '',
        children: [],
        props: {},
        listeners: {},
        append(child) { this.children.push(child); return child },
        replaceChildren() { this.children.length = 0 },
        setAttribute(name, value) { this.props[name] = value },
        getAttribute(name) { return this.props[name] },
        addEventListener(type, fn) { this.listeners[type] = fn },
        click(event) { this.listeners.click?.(event ?? { target: this }) },
      }
    },
  }
  return doc
}

const LINKED = { name: 'vault-writer', source: 'user-dsh', fileState: 'linked', path: '/u/.dsh/skills/vault-writer', linkTarget: '../vault/ssot', canDisable: true, writable: false, modelInvocable: true, announcementChars: 900, rank: 2 }
const VIRTUAL = { name: 'zebra', source: 'custom', fileState: 'virtual', path: 'vault/ssot/SKILL.md', writable: true, modelInvocable: false, announcementChars: 500, rank: 3 }
const READONLY = { name: 'audit', source: 'project-dsh', fileState: 'provider-file', path: '/p/.dsh/skills/audit/SKILL.md', writable: false, modelInvocable: true, announcementChars: 120, rank: 1 }

test('facts skip missing keys instead of printing undefined', () => {
  const facts = detailFacts(READONLY)
  const keys = facts.map((f) => f.key)
  assert.ok(keys.includes('name'))
  assert.ok(!keys.some((k) => k.startsWith('frontmatter')), 'no frontmatter key when the row has none')
  for (const fact of facts) assert.equal(typeof fact.value, 'string')
  assert.ok(!facts.some((f) => f.value === 'undefined' || f.value === 'null'))
  assert.deepEqual(detailFacts(undefined), [])
  assert.deepEqual(detailFacts(null), [])
})

test('facts keep a stable order regardless of insertion order', () => {
  const shuffled = { ...READONLY, shadowedBy: { source: 'user-dsh' } }
  assert.deepEqual(detailFacts(shuffled).map((f) => f.key), detailFacts(READONLY).map((f) => f.key).slice(0, 8).concat(['shadowedBy']))
})

test('a shadowed row shows who shadows it, in the warn tone', () => {
  const facts = detailFacts({ ...READONLY, shadowedBy: { source: 'user-dsh' } })
  const shadow = facts.find((f) => f.key === 'shadowedBy')
  assert.equal(shadow.value, 'user-dsh')
  assert.equal(shadow.tone, 'warn')
})

test('frontmatter is flattened one level in sorted key order', () => {
  const facts = detailFacts({ ...VIRTUAL, frontmatter: { zeta: 'z', alpha: 'a', model: 'x', tags: ['one', 'two'] } })
  const keys = facts.filter((f) => f.key.startsWith('frontmatter.')).map((f) => f.key)
  assert.deepEqual(keys, ['frontmatter.alpha', 'frontmatter.model', 'frontmatter.tags', 'frontmatter.zeta'])
  const tags = facts.find((f) => f.key === 'frontmatter.tags')
  assert.equal(tags.value, '["one","two"]', 'arrays stay readable, not [object Object]')
})

test('an audit that did not pass is not coloured as success', () => {
  const pass = detailFacts(VIRTUAL, { audit: { verdict: 'pass', findings: [] } })
  assert.equal(pass.find((f) => f.key === 'audit.verdict').tone, undefined)
  const fail = detailFacts(VIRTUAL, { audit: { verdict: 'fail', findings: [{ rule: 'budget', message: 'too big' }, { rule: 'name', message: 'bad' }] } })
  assert.equal(fail.find((f) => f.key === 'audit.verdict').tone, 'warn')
  assert.equal(fail.find((f) => f.key === 'audit.findings').value, 'budget too big; name bad')
})

test('a linked skill offers disable and delete-link, never delete-content', () => {
  const ids = detailActions(LINKED).map((a) => a.id)
  assert.deepEqual(ids, ['openDir', 'toggle', 'remove'])
  const remove = detailActions(LINKED).find((a) => a.id === 'remove')
  assert.equal(remove.danger, true)
  assert.equal(remove.label, 'Delete link', 'the label must say link, not delete content')
})

test('a linked skill that cannot be disabled still exposes delete-link', () => {
  const ids = detailActions({ ...LINKED, canDisable: false }).map((a) => a.id)
  assert.deepEqual(ids, ['openDir', 'remove'])
})

test('a virtual writable row flips its toggle label with the current state', () => {
  assert.equal(detailActions(VIRTUAL).find((a) => a.id === 'toggle').label, 'Enable')
  assert.equal(detailActions({ ...VIRTUAL, modelInvocable: true }).find((a) => a.id === 'toggle').label, 'Disable')
})

test('a read-only provider row gets no write control at all', () => {
  assert.deepEqual(detailActions(READONLY).map((a) => a.id), ['openDir'])
  assert.deepEqual(detailActions({ ...READONLY, path: undefined }).map((a) => a.id), [])
})

test('labels come from the caller dictionary', () => {
  const ids = detailActions(VIRTUAL, { enable: '启用', delete: '删除' })
  assert.equal(ids.find((a) => a.id === 'toggle').label, '启用')
  assert.equal(ids.find((a) => a.id === 'remove').label, '删除')
})

test('opening fills the drawer and closing hides it again', () => {
  const drawer = createDrawer({ doc: fakeDoc() })
  assert.equal(drawer.isOpen(), false)
  assert.equal(drawer.node.getAttribute('hidden'), 'true')
  drawer.open(VIRTUAL)
  assert.equal(drawer.isOpen(), true)
  assert.equal(drawer.node.getAttribute('hidden'), 'false')
  assert.equal(drawer.title.textContent, 'zebra')
  assert.ok(drawer.node.props.role === undefined, 'the overlay itself is not the dialog')
  drawer.close()
  assert.equal(drawer.isOpen(), false)
  drawer.close()
  assert.equal(drawer.isOpen(), false, 'a second close is a no-op')
})

test('Escape closes the drawer, and only while it is open', () => {
  const doc = fakeDoc()
  let closes = 0
  const drawer = createDrawer({ doc, onClose: () => { closes += 1 } })
  doc.press('Escape')
  assert.equal(closes, 0, 'a closed drawer must not react')
  drawer.open(VIRTUAL)
  doc.press('Escape')
  assert.equal(drawer.isOpen(), false)
  assert.equal(closes, 1)
})

test('reopening does not stack a second keydown listener', () => {
  const doc = fakeDoc()
  const drawer = createDrawer({ doc })
  for (let i = 0; i < 3; i += 1) {
    drawer.open(VIRTUAL)
    drawer.close()
  }
  assert.equal(doc.keydown.length, 1, 'one listener for the life of the drawer')
})

test('a backdrop click closes, a click inside the panel does not', () => {
  const drawer = createDrawer({ doc: fakeDoc() })
  drawer.open(VIRTUAL)
  drawer.node.click({ target: drawer.panel })
  assert.equal(drawer.isOpen(), true)
  drawer.node.click({ target: drawer.node })
  assert.equal(drawer.isOpen(), false)
})

test('action buttons dispatch their id together with the open row', () => {
  const calls = []
  const drawer = createDrawer({ doc: fakeDoc(), onAction: (id, skill) => calls.push([id, skill?.name]) })
  drawer.open(LINKED)
  const buttons = drawer.panel.children[2].children
  assert.deepEqual(buttons.map((b) => b.getAttribute('data-action')), ['openDir', 'toggle', 'remove'])
  for (const button of buttons) button.click()
  assert.deepEqual(calls, [['openDir', 'vault-writer'], ['toggle', 'vault-writer'], ['remove', 'vault-writer']])
})

test('reopening swaps the rows instead of appending to them', () => {
  const drawer = createDrawer({ doc: fakeDoc() })
  drawer.open(LINKED)
  const first = drawer.panel.children[2].children.length
  drawer.open(READONLY)
  assert.equal(first, 3, 'the linked row had three actions')
  assert.equal(drawer.panel.children[2].children.length, 1, 'the read-only row swaps down to openDir only')
  assert.equal(drawer.title.textContent, 'audit')
})

test('a document-less environment fails loudly instead of a half drawer', () => {
  assert.throws(() => createDrawer({}), /no document/)
})

test('every class name comes from the shared vocabulary', () => {
  for (const [key, value] of Object.entries(DETAIL_CLASS)) {
    assert.equal(typeof value, 'string')
    assert.ok(value.includes('dshh-detail') || value.startsWith('dshh-btn'), key + ' must use the dshh namespace')
  }
})
