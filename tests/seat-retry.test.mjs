import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RETRY_ATTEMPTS, RETRY_MS, startRetry } from '../src/client/seat-retry.js'

/** 确定性调度：重试排队，测试说了才算。 */
function queue() {
  const cbs = []
  const cancels = []
  return {
    cbs,
    cancels,
    plan: {
      schedule: (run) => {
        cbs.push(run)
        return cbs.length
      },
      cancel: (token) => {
        cancels.push(token)
      },
    },
    runNext() {
      const fn = cbs.shift()
      if (!fn) return false
      fn()
      return true
    },
  }
}

test('立刻求值一次，step 报定形后不再排重试', () => {
  const q = queue()
  let settled = false
  const retry = startRetry(q.plan, () => settled)
  // 已声明槽位的宿主不付等待代价：第一次求值发生在任何定时器之前
  assert.equal(retry.tries, 1)
  assert.equal(q.cbs.length, 1)
  settled = true
  assert.equal(q.runNext(), true)
  assert.equal(retry.tries, 1)
  assert.equal(q.cbs.length, 0)
  retry.stop()
})

test('预算是上界：用完就停，不再排定时器', () => {
  const q = queue()
  const retry = startRetry({ ...q.plan, attempts: 3 }, () => false)
  let spent = 0
  while (q.runNext()) spent += 1
  assert.equal(spent, 3)
  assert.equal(retry.tries, 3)
  assert.equal(q.cbs.length, 0)
})

test('stop 取消在途定时器，晚到的回调不再求值', () => {
  const q = queue()
  let calls = 0
  const retry = startRetry(q.plan, () => {
    calls += 1
    return false
  })
  const queued = q.cbs.slice()
  retry.stop()
  assert.equal(q.cancels.length, 1)
  for (const fn of queued) fn()
  assert.equal(calls, 1)
  assert.equal(q.cbs.length, queued.length)
  retry.stop()
  assert.equal(q.cancels.length, 2)
})

test('默认值就是真宿主上跑的那组（40 × 250ms）', () => {
  assert.equal(RETRY_ATTEMPTS, 40)
  assert.equal(RETRY_MS, 250)
})
