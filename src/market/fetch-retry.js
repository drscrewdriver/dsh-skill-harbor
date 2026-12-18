/**
 * 有界瞬时重试（0.9.98 切片）：GitHub raw 偶发超时/连接重置会让 SKILL.md
 * 被判 pending（缺说明、audit unknown）。这里只重试瞬时传输失败，4xx 与
 * 超限保持终态，避免拿坏源烧配额。
 */
/** 重试前等待（毫秒）：总尝试 3 次。 */
export const FETCH_RETRY_DELAYS_MS = Object.freeze([150, 450])

/** 只有这些失败值得再试一次。 */
export function isTransientFetchReason(reason) {
  return reason === 'timeout' || reason === 'fetch-failed' || reason === 'http-429' || /^http-5[0-9][0-9]$/.test(String(reason ?? ''))
}

/** 执行 operation 直到成功/终态失败或用尽次数；返回最后一次结果。 */
export async function retryTransientFetch(operation, delays = FETCH_RETRY_DELAYS_MS) {
  let last
  const waits = Array.isArray(delays) ? delays : FETCH_RETRY_DELAYS_MS
  for (let attempt = 0; attempt <= waits.length; attempt += 1) {
    if (attempt > 0) await new Promise(resolve => setTimeout(resolve, waits[attempt - 1]))
    last = await operation()
    if (!last || last.ok || !isTransientFetchReason(last.reason)) return last
  }
  return last
}
