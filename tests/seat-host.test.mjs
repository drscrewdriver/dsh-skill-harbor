/**
 * 席位形态归一（seat-host.js）与「服务晚到」的回归测试 —— 0.9.78 切片。
 *
 * 两个断言都为真缺陷而设：
 * 1. 只认 specDynamic 的判形在 0.3.0-rc.2 上恒为 none（该线只有 spec）；删掉 spec 分支本条即红。
 * 2. 安装时抓一次的 slots 句柄在服务晚到时永远 undefined；把 liveService 换回一次性读取本条即红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFakeSlots } from './helpers/fake-slots.mjs'
import { liveService, specReader } from '../src/client/seat-host.js'
import {
  FOOTER_SEAT,
  MAIN_SEAT,
  PANEL_ID,
  ROW_SEAT,
  installSeat,
  seatKindOf,
} from '../src/client/seat.js'

/** 只有 spec(name) 的槽位面（0.3.0-rc.2 实测形态），this 绑定要能被断言。 */
function specOnlySlots(seats) {
  return {
    tag: 'spec-only',
    spec(name) {
      assert.equal(this.tag, 'spec-only', 'spec 必须以槽位服务为 this 调用')
      return seats.includes(name) ? { name } : undefined
    },
  }
}

test('specReader takes whichever spec surface the line exposes', () => {
  assert.equal(specReader(undefined), null)
  assert.equal(specReader({}), null)
  assert.equal(specReader({ specDynamic: 'nope', spec: 1 }), null)

  const dynamic = specReader({ specDynamic: (name) => (name === MAIN_SEAT ? 'dyn' : undefined), spec: () => 'spec' })
  assert.equal(dynamic(MAIN_SEAT), 'dyn', 'specDynamic 在场时优先')
  assert.equal(dynamic(ROW_SEAT), undefined)

  const plain = specReader(specOnlySlots([MAIN_SEAT]))
  assert.deepEqual(plain(MAIN_SEAT), { name: MAIN_SEAT })
  assert.equal(plain(FOOTER_SEAT), undefined)
})

test('a host that only declares spec (no specDynamic) still gets the page seat', () => {
  assert.equal(seatKindOf(specOnlySlots([MAIN_SEAT, ROW_SEAT])), 'page')
  assert.equal(seatKindOf(specOnlySlots([FOOTER_SEAT])), 'footer')
  assert.equal(seatKindOf(specOnlySlots([ROW_SEAT])), 'none')

  // 同一形态接上真正的 inject/register 之后，侧栏行与整页都要挂上
  const fake = createFakeSlots([MAIN_SEAT, ROW_SEAT])
  const slots = {
    spec: (name) => fake.slots.specDynamic(name),
    inject: fake.slots.inject.bind(fake.slots),
    register: fake.slots.register.bind(fake.slots),
  }
  const handle = installSeat(undefined, { slots, render: () => 'x', attempts: 1 })
  assert.equal(handle.kind, 'page')
  assert.equal(fake.entriesFor(MAIN_SEAT).length, 1)
  assert.equal(fake.entriesFor(ROW_SEAT).length, 1)
  handle.dispose()
  assert.equal(fake.entries.length, 0)
})

test('liveService resolves the service on every call', () => {
  assert.equal(liveService(undefined, undefined, 'slots'), undefined)
  assert.equal(liveService({}, undefined, 'slots'), undefined)
  assert.equal(liveService({ get: () => { throw new Error('boom') } }, undefined, 'slots'), undefined)
  assert.equal(liveService({ get: (name) => (name === 'slots' ? 'live' : undefined) }, undefined, 'slots'), 'live')
  assert.equal(liveService({ get: () => 'from-ctx' }, 'override', 'slots'), 'override', '显式覆盖优先')
})

test('a slots service that arrives after apply() is picked up on a retry tick', () => {
  const fake = createFakeSlots([])
  let arrived = false
  const ctx = {
    get(name) {
      if (!arrived) return undefined
      return name === 'slots' ? fake.slots : undefined
    },
  }
  const ticks = []
  const handle = installSeat(ctx, {
    render: () => 'x',
    retryMs: 1,
    schedule: (run) => { ticks.push(run); return run },
    cancel: () => {},
  })
  assert.equal(handle.kind, 'none', '服务不在时先什么都不注册')
  assert.equal(ticks.length, 1, '未定形要排一次复查')

  arrived = true
  fake.slots.show(MAIN_SEAT)
  fake.slots.show(ROW_SEAT)
  ticks.shift()()

  assert.equal(handle.kind, 'page')
  assert.equal(fake.entriesFor(MAIN_SEAT).length, 1)
  assert.equal(fake.entriesFor(PANEL_ID).length, 0, '整页 key 只注册一次')
  const rows = fake.entriesFor(ROW_SEAT)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].meta.id, PANEL_ID)
  handle.dispose()
  assert.equal(fake.entries.length, 0, 'dispose 要把两处都注销')
})
