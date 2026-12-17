/**
 * 市场视图契约（0.9.67 切片）。
 * 每例对应一次真实事故：空目录画成空白、失败把表单抹掉、进度条越过 100%。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  MARKET_VIEW_CLASS,
  cardModel,
  filterEntries,
  gridModel,
  installPhase,
  renderInstallProgress,
  renderMarketGrid,
} from '../src/client/market-view.js'

function fakeDoc() {
  const node = (tag) => ({
    tag,
    children: [],
    attributes: {},
    className: '',
    textContent: '',
    style: '',
    appendChild(child) { this.children.push(child) },
    addEventListener(name, fn) { (this.listeners ??= {})[name] = fn },
    setAttribute(name, value) { this.attributes[name] = String(value) },
    getAttribute(name) { return this.attributes[name] },
  })
  return { createElement: node }
}

const ENTRIES = [
  { id: 'a', name: 'alpha-skill', displayName: 'Alpha', description: 'finds things', sourceId: 'dir', sourceLabel: '本地目录', auditVerdict: 'allow', bytes: 2048 },
  { id: 'b', name: 'beta-skill', displayName: 'Beta', description: 'writes notes', sourceId: 'npm', sourceLabel: 'npm', auditVerdict: 'review', installed: { stale: true } },
  { id: 'c', name: 'gamma', displayName: 'Gamma', description: 'reads logs', sourceId: 'dir', sourceLabel: '本地目录', auditVerdict: 'block', nameValid: false },
]

test('filterEntries matches a case-insensitive substring across four fields', () => {
  assert.deepEqual(filterEntries(ENTRIES, { query: 'ALPHA' }).map(e => e.id), ['a'])
  assert.deepEqual(filterEntries(ENTRIES, { query: '本地' }).map(e => e.id), ['a', 'c'])
  assert.deepEqual(filterEntries(ENTRIES, { query: 'notes' }).map(e => e.id), ['b'])
  assert.deepEqual(filterEntries(ENTRIES, {}).map(e => e.id), ['a', 'b', 'c'])
})

test('filterEntries narrows by source and treats all/missing as no filter', () => {
  assert.deepEqual(filterEntries(ENTRIES, { source: 'dir' }).map(e => e.id), ['a', 'c'])
  assert.deepEqual(filterEntries(ENTRIES, { source: 'all' }).map(e => e.id), ['a', 'b', 'c'])
  assert.deepEqual(filterEntries(null, {}), [])
})

test('cardModel carries the badges the old row drew, and the install gate', () => {
  const alpha = cardModel(ENTRIES[0])
  assert.equal(alpha.name, 'Alpha')
  assert.equal(alpha.meta, 'alpha-skill @ 本地目录')
  assert.equal(alpha.installed, 'no')
  assert.equal(alpha.installable, true)
  assert.deepEqual(alpha.badges.map(b => b.text), ['allow', '2KB'])

  const beta = cardModel(ENTRIES[1])
  assert.equal(beta.installed, 'stale')
  assert.equal(beta.installable, false)
  assert.ok(beta.badges.some(b => b.text === 'update' && b.tone === 'warn'))
  assert.ok(beta.badges.some(b => b.text === 'review' && b.tone === 'warn'))

  const gamma = cardModel(ENTRIES[2])
  assert.ok(gamma.badges.some(b => b.text === 'name!' && b.tone === 'unknown'))
  assert.equal(gamma.badges.find(b => b.text === 'block')?.tone, 'error')
})

test('cardModel appends version/license/source to meta only when present', () => {
  const rich = cardModel({
    id: 'r', name: 'rich-skill', displayName: 'Rich', sourceLabel: 'Local', sourceId: 's1',
    description: 'rich card', version: '1.2.3', license: 'MIT', source: 'github', auditVerdict: 'ok',
  })
  assert.equal(rich.meta, 'rich-skill @ Local · 1.2.3 · MIT · github')
  assert.equal(rich.version, '1.2.3')
  assert.equal(rich.license, 'MIT')
  assert.equal(rich.source, 'github')
  const plain = cardModel({ name: 'plain', sourceLabel: 'Local' })
  assert.equal(plain.meta, 'plain @ Local')
  assert.equal(plain.version, '')
  const same = cardModel({ name: 'same', sourceLabel: 'github', source: 'github' })
  assert.equal(same.meta, 'same @ github', 'source repeated in sourceLabel is not printed twice')
})

test('gridModel separates an empty catalogue from an empty filter result', () => {
  const empty = gridModel({ entries: [] })
  assert.equal(empty.empty, true)
  assert.equal(empty.filteredEmpty, false)
  assert.equal(empty.emptyText, '市场目录为空')
  assert.equal(empty.kind, 'empty')

  const filtered = gridModel({ entries: ENTRIES, query: 'nothing-matches' })
  assert.equal(filtered.empty, false)
  assert.equal(filtered.filteredEmpty, true)
  assert.equal(filtered.emptyText, '没有匹配的技能')
  assert.equal(filtered.kind, 'filtered-empty')

  const full = gridModel({ entries: ENTRIES, source: 'dir' })
  assert.equal(full.cards.length, 2)
  assert.equal(full.kind, 'ready')
})

test('installPhase reads a running job and clamps the ratio', () => {
  assert.deepEqual(installPhase(null), { phase: 'idle', ratio: 0, label: '', keepForm: false })
  const half = installPhase({ state: 'running', progress: 0.5 })
  assert.equal(half.phase, 'running')
  assert.equal(half.label, '50%')
  assert.equal(half.keepForm, false)
  assert.equal(installPhase({ state: 'running', progress: 7 }).ratio, 1)
  assert.equal(installPhase({ state: 'running', progress: -3 }).ratio, 0)
  assert.equal(installPhase({ state: 'running', progress: Number.NaN }).ratio, 0)
})

test('installPhase keeps the preview form when the job failed or was cancelled', () => {
  const failed = installPhase({ state: 'failed', progress: 0.9 })
  assert.equal(failed.phase, 'failed')
  assert.equal(failed.keepForm, true)
  assert.equal(failed.retryable, true)
  assert.equal(failed.label, '安装失败')

  const cancelled = installPhase({ state: 'cancelled' })
  assert.equal(cancelled.keepForm, true)

  const done = installPhase({ state: 'done', progress: 1 })
  assert.equal(done.keepForm, false)
  assert.equal(done.label, '已安装')
})

test('installPhase maps unknown states honestly instead of guessing success', () => {
  const weird = installPhase({ state: 'weird' })
  assert.equal(weird.phase, 'unknown')
  assert.equal(weird.label, '状态未知')
  assert.equal(weird.retryable, true)
  assert.equal(weird.keepForm, true)
  assert.equal(installPhase({ state: 'weird', done: true }).phase, 'done')
  assert.equal(weird.ratio, 0)
})

test('renderMarketGrid draws one card per model and an empty state otherwise', () => {
  const doc = fakeDoc()
  const grid = renderMarketGrid(doc, gridModel({ entries: ENTRIES }), {})
  assert.equal(grid.className, MARKET_VIEW_CLASS.grid)
  assert.equal(grid.children.length, 3)
  const card = grid.children[1]
  assert.equal(card.className, MARKET_VIEW_CLASS.card)
  assert.equal(card.attributes['data-id'], 'b')
  const button = card.children.at(-1)
  assert.equal(button.attributes['data-installable'], 'false')
  assert.equal(button.attributes.disabled, 'disabled')

  const empty = renderMarketGrid(doc, gridModel({ entries: [] }), {})
  assert.equal(empty.className, MARKET_VIEW_CLASS.empty)
  assert.equal(empty.attributes['data-state'], 'empty')
})

test('renderMarketGrid forwards a preview click with the card id', () => {
  const doc = fakeDoc()
  const seen = []
  const grid = renderMarketGrid(doc, gridModel({ entries: ENTRIES }), { preview: id => seen.push(id) })
  grid.children[0].children.at(-1).listeners.click()
  assert.deepEqual(seen, ['a'])
})

test('renderInstallProgress carries the phase and a clamped bar width', () => {
  const doc = fakeDoc()
  const bar = renderInstallProgress(doc, installPhase({ state: 'running', progress: 1.4 }), {})
  assert.equal(bar.attributes['data-phase'], 'running')
  assert.equal(bar.children[0].attributes.style, 'width:100%')
  assert.equal(bar.children[0].attributes['aria-valuenow'], '100')

  const retried = []
  const failed = renderInstallProgress(doc, installPhase({ state: 'failed', progress: 0.2 }), { retry: () => retried.push('retry') })
  const retry = failed.children.at(-1)
  retry.listeners.click()
  assert.deepEqual(retried, ['retry'])

  const done = renderInstallProgress(doc, installPhase({ state: 'done', progress: 1 }), {})
  assert.equal(done.children.length, 2)
})