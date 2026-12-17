import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFakeSlots } from './helpers/fake-slots.mjs'
import {
  FOOTER_SEAT,
  MAIN_SEAT,
  PANEL_ID,
  ROW_DEFAULT_ORDER,
  ROW_SEAT,
  createSeatShell,
  installSeat,
  rowLabel as harborRowLabel,
  selectPanel,
  seatKindOf,
} from '../src/client/seat.js'

const PANEL_SEAT = 'sidebar.panellist'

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
function fakeLayout(options = {}) {
  const calls = []
  return {
    calls,
    selectPanel(id) {
      calls.push(id)
      if (options.throwOn !== undefined && id === options.throwOn) throw new Error('not a registered main key')
    },
  }
}

function fakeHost() {
  return {
    appended: [],
    cleared: false,
    append(node) { this.appended.push(node) },
    replaceChildren() { this.cleared = true },
  }
}

test('seatKindOf/selectPanel are honest about what a host line offers', () => {
  assert.equal(seatKindOf(undefined), 'none')
  assert.equal(seatKindOf({}), 'none')
  assert.equal(seatKindOf({ specDynamic: (name) => (name === FOOTER_SEAT ? {} : undefined) }), 'footer')
  assert.equal(seatKindOf({ specDynamic: (name) => (name === ROW_SEAT ? {} : undefined) }), 'none')
  assert.equal(selectPanel(undefined, PANEL_ID), false)
  assert.equal(selectPanel({}, PANEL_ID), false)
})

test('page shape: registers a main page and the panellist row, nothing on the footer seat', () => {
  const fake = createFakeSlots([MAIN_SEAT, ROW_SEAT])
  const seat = installSeat({}, { slots: fake.slots, render: () => 'PAGE' })
  assert.equal(seat.kind, 'page')
  const [main] = fake.entriesFor(MAIN_SEAT)
  const [row] = fake.entriesFor(ROW_SEAT)
  assert.equal(main.meta.key, PANEL_ID)
  assert.equal(row.meta.id, PANEL_ID)
  assert.equal(row.meta.id, main.meta.key)
  assert.equal(row.meta.order, ROW_DEFAULT_ORDER)
  assert.equal(typeof row.meta.label, 'function')
  assert.equal(fake.labelOf(row), harborRowLabel())
  assert.equal(fake.entriesFor(FOOTER_SEAT).length, 0)
  assert.equal(main.component(), 'PAGE')
  seat.dispose()
  assert.equal(fake.entries.length, 0)
})

test('the panellist row gets the icon render, never the page', () => {
  const fake = createFakeSlots([MAIN_SEAT, ROW_SEAT])
  const seen = []
  const seat = installSeat({}, {
    slots: fake.slots,
    render: () => 'PAGE',
    renderRow: (props) => {
      seen.push(props)
      return 'ICON'
    },
  })
  const [main] = fake.entriesFor(MAIN_SEAT)
  const [row] = fake.entriesFor(ROW_SEAT)
  assert.equal(main.component(), 'PAGE')
  assert.deepEqual(seen, [], 'the main page render and the row render are separate components')
  assert.equal(row.component({ size: 18, active: true }), 'ICON')
  assert.deepEqual(seen, [{ size: 18, active: true }], 'the host props reach the row render')
  seat.dispose()
})

test('footer shape: an old line gets one footer button and cannot open a page', () => {
  const fake = createFakeSlots([FOOTER_SEAT])
  const layout = fakeLayout()
  const seat = installSeat({}, { slots: fake.slots, layout, render: () => 'FOOTER' })
  assert.equal(seat.kind, 'footer')
  assert.equal(fake.entriesFor(FOOTER_SEAT).length, 1)
  assert.equal(fake.entriesFor(MAIN_SEAT).length, 0)
  assert.equal(seat.open(), false)
  assert.deepEqual(layout.calls, [])
  seat.dispose()
})

test('no seat at all: registers nothing instead of leaking an entry', () => {
  const fake = createFakeSlots([])
  const seat = installSeat({}, { slots: fake.slots, render: () => 'X' })
  assert.equal(seat.kind, 'none')
  assert.equal(fake.entries.length, 0)
  assert.equal(seat.open(), false)
  seat.dispose()
})

test('open/close address the main key and absorb the host throw', () => {
  const fake = createFakeSlots([MAIN_SEAT, ROW_SEAT])
  const layout = fakeLayout()
  const seat = installSeat({}, { slots: fake.slots, layout, render: () => 'PAGE' })
  assert.equal(seat.open(), true)
  seat.close()
  assert.deepEqual(layout.calls, [PANEL_ID, null])
  const throwing = fakeLayout({ throwOn: PANEL_ID })
  const second = installSeat({}, { slots: fake.slots, layout: throwing, render: () => 'PAGE' })
  assert.equal(second.open(), false, 'a host throw is a refusal, not an exception')
  second.dispose()
  seat.dispose()
})

test('the enabled gate is read inside the mount callback, not at install time', () => {
  const mounts = []
  const entries = []
  const slots = {
    specDynamic: (name) => (name === MAIN_SEAT || name === ROW_SEAT ? { name } : undefined),
    inject(name, mount) { mounts.push({ name, mount }); return () => {} },
    register(meta, component) { entries.push({ meta, component }); return () => {} },
  }
  let on = false
  const seat = installSeat({}, { slots, render: () => 'PAGE', enabled: () => on })
  for (const entry of mounts) assert.equal(entry.mount(), undefined)
  assert.equal(entries.length, 0, 'a hidden seat mounts nothing while the switch is off')
  on = true
  const main = mounts.find((entry) => entry.name === MAIN_SEAT)
  main.mount()
  assert.equal(entries.length, 1, 'a seat re-shown after the switch turned on mounts again')
  assert.equal(entries[0].meta.key, PANEL_ID)
  seat.dispose()
})

test('the shell mounts the panel into the ref container and tears it down again', () => {
  const effects = []
  const React = {
    useRef: (initial) => ({ current: initial }),
    useEffect: (fn) => { effects.push(fn) },
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  }
  const destroyed = []
  const host = fakeHost()
  const HarborSeat = createSeatShell(React, {
    createPanel: () => ({ node: { id: 'panel-node' }, destroy: () => destroyed.push('destroy') }),
  })
  const element = HarborSeat()
  assert.equal(element.type, 'div')
  assert.equal(element.props.ref.current, null, 'the ref must really be wired to the element')
  element.props.ref.current = host
  const cleanup = effects[0]()
  assert.equal(host.appended.length, 1)
  assert.equal(host.appended[0].id, 'panel-node')
  cleanup()
  assert.deepEqual(destroyed, ['destroy'])
  assert.equal(host.cleared, true)
})

test('the shell reports and skips mounting when the ref never landed', () => {
  const effects = []
  const React = {
    useRef: (initial) => ({ current: initial }),
    useEffect: (fn) => { effects.push(fn) },
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  }
  const created = []
  const HarborSeat = createSeatShell(React, { createPanel: () => { created.push('panel'); return { node: {}, destroy() {} } } })
  HarborSeat()
  assert.equal(effects[0](), undefined)
  assert.equal(created.length, 0, 'no node means no panel: the rc.6 blank-card failure mode')
})

test('晚声明的槽位：footer 之后 panellist 到达，先拆 footer 再注册整页', () => {
  const fake = createFakeSlots([FOOTER_SEAT])
  const queued = []
  const cancels = []
  const handle = installSeat(undefined, {
    render: () => null,
    slots: fake.slots,
    schedule: (run) => {
      queued.push(run)
      return queued.length
    },
    cancel: (token) => {
      cancels.push(token)
    },
  })
  assert.equal(handle.kind, 'footer')
  assert.equal(fake.entriesFor(FOOTER_SEAT).length, 1)
  fake.slots.show(MAIN_SEAT)
  fake.slots.show(PANEL_SEAT)
  queued.shift()()
  assert.equal(handle.kind, 'page')
  // 暂定的 footer 记录必须被拆掉，不能和整页并列
  assert.equal(fake.entriesFor(FOOTER_SEAT).length, 0)
  assert.equal(fake.entriesFor(MAIN_SEAT).length, 1)
  assert.equal(fake.entriesFor(PANEL_SEAT).length, 1)
  assert.equal(fake.entries.length, 2)
  handle.dispose()
  assert.equal(fake.entries.length, 0)
})

test('什么都没声明时按预算复查，之后定形为 none', () => {
  const fake = createFakeSlots([])
  const queued = []
  const handle = installSeat(undefined, {
    render: () => null,
    slots: fake.slots,
    attempts: 2,
    schedule: (run) => {
      queued.push(run)
      return queued.length
    },
    cancel: () => {},
  })
  assert.equal(handle.kind, 'none')
  let spent = 0
  while (queued.length > 0) {
    queued.shift()()
    spent += 1
  }
  assert.equal(spent, 2)
  assert.equal(handle.kind, 'none')
  assert.equal(fake.entries.length, 0)
})

test('dispose 之后，晚到的重试不再挂载', () => {
  const fake = createFakeSlots([])
  const queued = []
  const cancels = []
  const handle = installSeat(undefined, {
    render: () => null,
    slots: fake.slots,
    schedule: (run) => {
      queued.push(run)
      return queued.length
    },
    cancel: (token) => {
      cancels.push(token)
    },
  })
  handle.dispose()
  assert.equal(cancels.length, 1)
  fake.slots.show(MAIN_SEAT)
  fake.slots.show(PANEL_SEAT)
  for (const fn of queued.splice(0)) fn()
  assert.equal(fake.entries.length, 0)
  assert.equal(handle.kind, 'none')
})

