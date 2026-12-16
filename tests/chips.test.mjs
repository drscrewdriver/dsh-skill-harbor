/**
 * 胶囊组契约（0.9.72）：计数、选中态、键盘切换、空分类不渲染。
 * 每例对应一次真机症状：切分类后计数缩水、滚到最后「全部」被滚走、无分类留空壳。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { CHIP_ALL, CHIP_STYLE, chipAriaPressed, chipGroups, nextChip, normalizeSelection, renderChips } from '../src/client/chips.js'

const ROWS = [
  { name: 'a', fileState: 'editable' },
  { name: 'b', fileState: 'editable' },
  { name: 'c', fileState: 'linked' },
  { name: 'd', fileState: 'virtual' },
  { name: 'e' },
  { name: 'f', fileState: '' },
  null,
  'not-a-row',
]

function fakeDoc() {
  function make(tag) {
    const node = {
      tagName: tag,
      className: '',
      textContent: '',
      children: [],
      props: {},
      listeners: {},
      focused: 0,
      append(child) { this.children.push(child); return child },
      setAttribute(name, value) { this.props[name] = value },
      getAttribute(name) { return this.props[name] },
      addEventListener(type, fn) { this.listeners[type] = fn },
      click() { this.listeners.click?.({}) },
      focus() { this.focused += 1 },
      fire(type, event) { this.listeners[type]?.(event) },
    }
    return node
  }
  return { createElement: make }
}

function chipsOf(node) {
  const list = []
  const walk = (entry) => {
    if (entry.props?.['data-chip'] !== undefined) list.push(entry)
    for (const child of entry.children ?? []) walk(child)
  }
  walk(node)
  return list
}

test('counts come from the rows and skip missing or malformed values', () => {
  const groups = chipGroups(ROWS)
  assert.deepEqual(groups, [
    { value: 'editable', count: 2 },
    { value: 'linked', count: 1 },
    { value: 'virtual', count: 1 },
  ])
  assert.deepEqual(chipGroups(undefined), [])
  assert.deepEqual(chipGroups(ROWS, 'source'), [], 'a dimension nobody filled in yields no chips')
})

test('equal counts keep a stable order so re-renders do not shuffle', () => {
  const rows = [{ fileState: 'zulu' }, { fileState: 'alpha' }, { fileState: 'mike' }]
  assert.deepEqual(chipGroups(rows).map((g) => g.value), ['alpha', 'mike', 'zulu'])
  assert.deepEqual(chipGroups(rows).map((g) => g.value), chipGroups(rows).map((g) => g.value))
})

test('a selection pointing at a gone category falls back to all instead of an empty list', () => {
  const groups = chipGroups(ROWS)
  assert.equal(normalizeSelection(groups, 'linked'), 'linked')
  assert.equal(normalizeSelection(groups, 'deleted'), CHIP_ALL)
  assert.equal(normalizeSelection(groups, ''), CHIP_ALL)
  assert.equal(normalizeSelection(groups, undefined), CHIP_ALL)
})

test('aria-pressed follows the selection, never a string guess', () => {
  assert.equal(chipAriaPressed('editable', 'editable'), 'true')
  assert.equal(chipAriaPressed('editable', 'linked'), 'false')
  assert.equal(chipAriaPressed(CHIP_ALL, CHIP_ALL), 'true')
})

test('arrow keys walk all → categories → back to all, wrapping at both ends', () => {
  const groups = chipGroups(ROWS)
  assert.equal(nextChip(groups, CHIP_ALL, 1), 'editable')
  assert.equal(nextChip(groups, 'editable', 1), 'linked')
  assert.equal(nextChip(groups, 'virtual', 1), CHIP_ALL)
  assert.equal(nextChip(groups, CHIP_ALL, -1), 'virtual')
  assert.equal(nextChip(groups, 'missing', -1), 'virtual', 'an unknown current value starts from all')
})

test('no categories renders nothing at all — not an empty shell', () => {
  assert.equal(renderChips(fakeDoc(), { rows: [] }), null)
  assert.equal(renderChips(fakeDoc(), { rows: [{ name: 'x' }] }), null)
})

test('rendering pins all outside the scrolling rail and keeps the total count', () => {
  const view = renderChips(fakeDoc(), { rows: ROWS, allLabel: '全部' })
  assert.ok(view !== null)
  const pinned = chipsOf(view.pinned)
  assert.equal(pinned.length, 1)
  assert.equal(pinned[0].props['data-chip'], CHIP_ALL)
  assert.equal(pinned[0].textContent, '全部 4', 'the total is the number of classifiable rows')
  const rail = chipsOf(view.rail)
  assert.deepEqual(rail.map((chip) => chip.textContent), ['editable 2', 'linked 1', 'virtual 1'])
  assert.match(view.rail.props.style, /overflow-x:auto/)
  assert.match(CHIP_STYLE, /scroll-snap-type:x proximity/)
})

test('clicking a chip selects it once and reports it; the counts stay whole', () => {
  const seen = []
  const view = renderChips(fakeDoc(), { rows: ROWS, onSelect: (value) => seen.push(value) })
  assert.equal(view.selected(), CHIP_ALL)
  const linked = chipsOf(view.node).find((chip) => chip.props['data-chip'] === 'linked')
  linked.click()
  assert.deepEqual(seen, ['linked'])
  assert.equal(view.selected(), 'linked')
  assert.equal(linked.props['aria-pressed'], 'true')
  linked.click()
  assert.deepEqual(seen, ['linked'], 'clicking the already selected chip does not fire again')
  assert.deepEqual(view.groups().map((g) => g.count), [2, 1, 1], 'counts never shrink with the selection')
})

test('the keyboard moves the focus and the selection together', () => {
  const view = renderChips(fakeDoc(), { rows: ROWS })
  const all = chipsOf(view.pinned)[0]
  let prevented = 0
  all.fire('keydown', { key: 'ArrowRight', preventDefault: () => { prevented += 1 } })
  assert.equal(view.selected(), 'editable')
  assert.equal(prevented, 1)
  const editable = chipsOf(view.rail)[0]
  assert.equal(editable.focused, 1, 'focus follows the new selection')
  editable.fire('keydown', { key: 'Escape' })
  assert.equal(view.selected(), 'editable', 'other keys are left to the page')
})
