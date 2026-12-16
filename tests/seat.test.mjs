import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFakeSlots } from './helpers/fake-slots.mjs'

const PANEL_SEAT = 'sidebar.panellist'
const MAIN_SEAT = 'main'
const FOOTER_SEAT = 'sidebar.footer.action'
const PANEL_ID = 'dsh-skill-harbor'

function mountSeat(fake, order, label) {
  const disposers = []
  disposers.push(fake.slots.inject(MAIN_SEAT, () => fake.slots.register({ name: MAIN_SEAT, key: PANEL_ID, locale: PANEL_ID }, {}), 'main'))
  disposers.push(fake.slots.inject(PANEL_SEAT, () => fake.slots.register({ name: PANEL_SEAT, id: PANEL_ID, order, label, locale: PANEL_ID }, {}), 'row'))
  return () => { for (const off of disposers.reverse()) off() }
}

test('records main page + panellist row with row id === main key', () => {
  const fake = createFakeSlots([MAIN_SEAT, PANEL_SEAT])
  const dispose = mountSeat(fake, 7, () => '技能面板')
  const main = fake.entriesFor(MAIN_SEAT)
  const rows = fake.entriesFor(PANEL_SEAT)
  assert.equal(main.length, 1)
  assert.equal(rows.length, 1)
  assert.equal(main[0].meta.key, PANEL_ID)
  assert.equal(rows[0].meta.id, PANEL_ID)
  assert.equal(rows[0].meta.id, main[0].meta.key)
  assert.equal(rows[0].meta.order, 7)
  assert.deepEqual(fake.entries.map((entry) => entry.seat), [MAIN_SEAT, PANEL_SEAT])
  dispose()
  assert.equal(fake.entries.length, 0)
})

test('label is read through the function so a locale switch re-renders', () => {
  const fake = createFakeSlots([MAIN_SEAT, PANEL_SEAT])
  let lang = 'zh'
  const dispose = mountSeat(fake, 7, () => (lang === 'zh' ? '技能面板' : 'Skill Panel'))
  const [row] = fake.entriesFor(PANEL_SEAT)
  assert.equal(fake.labelOf(row), '技能面板')
  lang = 'en'
  assert.equal(fake.labelOf(row), 'Skill Panel')
  dispose()
})

test('falls back to the footer entry when main/panellist seats are absent', () => {
  const fake = createFakeSlots([FOOTER_SEAT])
  const off = fake.slots.inject(FOOTER_SEAT, () => fake.slots.register({ name: FOOTER_SEAT, id: PANEL_ID, order: 7 }, {}), 'footer')
  assert.equal(fake.entriesFor(FOOTER_SEAT).length, 1)
  assert.equal(fake.entriesFor(MAIN_SEAT).length, 0)
  off()
  assert.equal(fake.entries.length, 0)
})

test('an absent seat is never registered into', () => {
  const fake = createFakeSlots([])
  fake.slots.inject(MAIN_SEAT, () => fake.slots.register({ name: MAIN_SEAT, key: PANEL_ID }, {}), 'main')
  assert.equal(fake.entries.length, 0)
  fake.slots.show(MAIN_SEAT)
  assert.deepEqual(fake.slots.specDynamic(MAIN_SEAT), { name: MAIN_SEAT })
  assert.equal(fake.slots.specDynamic(PANEL_SEAT), undefined)
})