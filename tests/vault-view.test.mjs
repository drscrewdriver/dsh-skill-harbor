/**
 * 统筹矩阵视图契约（0.9.68 切片）。
 * 每例对应一次真实误判：空矩阵看着像加载中、未知格子装成「有」、向导退不回去。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  VAULT_VIEW_CLASS,
  matrixModel,
  renderVaultMatrix,
  renderWizard,
  wizardBack,
  wizardNext,
  wizardState,
  wizardSteps,
} from '../src/client/vault-view.js'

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
    getAttribute(name) { return this.attributes[name] },
  })
  return { createElement: node }
}

const PAYLOAD = {
  columns: [
    { key: 'claude', label: 'Claude', tier: 'primary' },
    { key: 'codex', label: 'Codex', tier: 'secondary' },
  ],
  rows: [
    { name: 'pdf-tools', ssot: true, cells: [{ agent: 'claude', state: 'present' }, { agent: 'codex', state: 'missing' }] },
    { name: 'legacy-skill', ssot: false, cells: [{ agent: 'claude', realpath: '/x/legacy' }] },
  ],
  summary: { agents: 2 },
}

test('matrixModel aligns cells to columns and fills a missing cell as unknown', () => {
  const model = matrixModel(PAYLOAD)
  assert.equal(model.empty, false)
  assert.deepEqual(model.columns.map(c => c.key), ['claude', 'codex'])
  assert.equal(model.rows[0].ssot, true)
  assert.deepEqual(model.rows[0].cells, [
    { agent: 'claude', state: 'present', tone: 'ok' },
    { agent: 'codex', state: 'missing', tone: 'plain' },
  ])
  // codex 没给格子：必须是 unknown，不能算 missing 之外的任何状态
  assert.deepEqual(model.rows[1].cells[1], { agent: 'codex', state: 'unknown', tone: 'unknown' })
  assert.equal(model.rows[1].cells[0].state, 'present')
})

test('matrixModel reports an empty matrix instead of an empty table', () => {
  for (const payload of [{}, { rows: [{ name: 'x', cells: [] }] }, { columns: [{ key: 'a' }] }]) {
    const model = matrixModel(payload)
    assert.equal(model.empty, true)
    assert.equal(model.emptyText, '统筹矩阵为空')
  }
})

test('matrixModel never guesses a cell state from an unrecognised word', () => {
  const model = matrixModel({
    columns: [{ key: 'a', label: 'A' }],
    rows: [{ name: 'x', cells: [{ agent: 'a', state: 'maybe' }] }],
  })
  assert.equal(model.rows[0].cells[0].state, 'unknown')
})

test('wizardState clamps the index and gates the ends', () => {
  const steps = wizardSteps()
  assert.equal(steps.length, 3)
  const first = wizardState(0, steps)
  assert.equal(first.canBack, false)
  assert.equal(first.canNext, true)
  assert.equal(first.done, false)
  const last = wizardState(9, steps)
  assert.equal(last.index, 2)
  assert.equal(last.canNext, false)
  assert.equal(last.done, true)
  assert.equal(wizardState(-4, steps).index, 0)
  assert.equal(wizardState(Number.NaN, steps).index, 0)
})

test('wizardNext and wizardBack are pure and stop at the ends', () => {
  const first = wizardState(0)
  const forward = wizardNext(first)
  assert.equal(forward.index, 1)
  assert.equal(first.index, 0)
  assert.equal(wizardNext(forward).index, 2)
  assert.equal(wizardNext(wizardState(2)).index, 2)
  assert.equal(wizardBack(first).index, 0)
  const back = wizardBack(wizardState(2))
  assert.equal(back.index, 1)
  assert.equal(back.canBack, true)
})

test('renderVaultMatrix puts the sticky class on the first column and data-state on cells', () => {
  const doc = fakeDoc()
  const table = renderVaultMatrix(doc, matrixModel(PAYLOAD), {})
  assert.equal(table.className, VAULT_VIEW_CLASS.matrix)
  const thead = table.children[0]
  const headRow = thead.children[0]
  assert.ok(String(headRow.children[0].className).includes(VAULT_VIEW_CLASS.sticky))
  assert.equal(headRow.children[1].attributes['data-agent'], 'claude')
  const bodyRow = table.children[1].children[0]
  assert.equal(bodyRow.attributes['data-name'], 'pdf-tools')
  assert.equal(bodyRow.children[1].attributes['data-state'], 'present')
  assert.equal(bodyRow.children[2].attributes['data-state'], 'missing')

  const empty = renderVaultMatrix(doc, matrixModel({}), {})
  assert.equal(empty.className, VAULT_VIEW_CLASS.empty)
})

test('renderWizard marks done and active steps and wires the three buttons', () => {
  const doc = fakeDoc()
  const seen = []
  const mid = renderWizard(doc, wizardState(1), { next: () => seen.push('next'), back: () => seen.push('back') })
  const rail = mid.children[0]
  assert.equal(rail.children[0].className.includes(VAULT_VIEW_CLASS.stepDone), true)
  assert.equal(rail.children[1].attributes['data-active'], 'true')
  const actions = mid.children[1]
  actions.children[0].listeners.click()
  actions.children[1].listeners.click()
  assert.deepEqual(seen, ['back', 'next'])

  const last = renderWizard(doc, wizardState(2), { apply: () => seen.push('apply') })
  assert.equal(last.children[1].children[0].attributes.disabled, undefined)
  assert.equal(last.children[1].children[1].textContent, '执行')
  last.children[1].children[1].listeners.click()
  assert.deepEqual(seen, ['back', 'next', 'apply'])
})