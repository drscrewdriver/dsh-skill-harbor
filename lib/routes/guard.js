/**
 * 统一路由闸 —— 全插件唯一 HTTP 入口。
 *
 * 顺序**固定**，不可调换（每一步的语义都依赖前一步已通过）：
 *  1. 信任栅栏：能力探测 `ctx.connection`，缺失时退化到「回环 + sec-fetch-site + Origin 同源」
 *  2. 方法检查：在 CSRF **之前**，让 OPTIONS/PUT 得到语义正确的 405（而不是 403）
 *  3. CSRF 头：写接口要求 `x-dsh-skill-harbor: 1`
 *     —— 跨站表单能用 text/plain 发 POST 绕过预检，但**设不了自定义头**
 *  4. JSON body 解析
 */

export const CSRF_HEADER = 'x-dsh-skill-harbor'
export const CSRF_VALUE = '1'

/** 路由前缀。 */
export const ROUTE_PREFIX = '/dsh-skill-harbor/api'

function isLoopback(address) {
  if (typeof address !== 'string') return false
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1' || address === 'localhost'
}

/** 同源判定：Origin 存在时必须与 Host 一致。 */
function isSameOrigin(req) {
  const origin = req.headers?.origin
  if (typeof origin !== 'string' || origin === '') return true // 无 Origin（同源导航/非浏览器）放行，靠后面的 CSRF 兜
  try {
    const parsed = new URL(origin)
    const host = req.headers?.host
    return typeof host === 'string' && parsed.host === host
  } catch {
    return false
  }
}

/**
 * 第 1 步：信任栅栏。
 * @returns {boolean} 是否允许继续
 */
export function passesTrustGate(ctx, req) {
  // 能力探测：宿主若提供 connection 服务，用它判定（与 /api 同模型）
  const connection = typeof ctx?.get === 'function' ? ctx.get('connection') : undefined
  if (connection !== undefined && connection !== null) {
    if (typeof connection.isTrusted === 'function') {
      return connection.isTrusted(req) === true
    }
    if (typeof connection.trusted === 'boolean') {
      return connection.trusted
    }
  }

  // 退化：回环 + sec-fetch-site + Origin 同源
  const remote = req.socket?.remoteAddress
  if (!isLoopback(remote)) return false
  const site = req.headers?.['sec-fetch-site']
  if (typeof site === 'string' && site !== 'same-origin' && site !== 'none') return false
  return isSameOrigin(req)
}

/**
 * 第 2 步：方法检查。
 * OPTIONS / 非允许方法一律 405（在 CSRF 之前，语义正确）。
 */
export function checkMethod(req, allowed) {
  const method = String(req.method ?? '').toUpperCase()
  if (!allowed.includes(method)) {
    return { ok: false, status: 405, reason: 'method-not-allowed', headers: { allow: allowed.join(', ') } }
  }
  return { ok: true, method }
}

/** 第 3 步：CSRF 自定义头（仅写方法）。 */
export function checkCsrf(req, method) {
  if (method === 'GET' || method === 'HEAD') return { ok: true }
  const value = req.headers?.[CSRF_HEADER]
  if (value !== CSRF_VALUE) {
    return { ok: false, status: 403, reason: 'missing-csrf-header' }
  }
  return { ok: true }
}

/** 第 4 步：读 JSON body（带上限，防内存打爆）。 */
export const MAX_BODY_BYTES = 1024 * 1024

export async function readJsonBody(req) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > MAX_BODY_BYTES) {
      return { ok: false, status: 413, reason: 'body-too-large' }
    }
    chunks.push(chunk)
  }
  if (total === 0) return { ok: true, value: {} }
  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  } catch {
    return { ok: false, status: 400, reason: 'invalid-json' }
  }
}

/** 统一响应写出。 */
export function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(body)
}

/**
 * 生成一个受闸保护的处理函数。
 * @param {object} ctx
 * @param {{ methods: string[], auth?: 'anonymous'|'required' }} options
 * @param {(req, res, body, method) => Promise<void>|void} handler
 */
export function guarded(ctx, options, handler) {
  const { methods } = options

  return async function route(req, res) {
    if (!passesTrustGate(ctx, req)) {
      sendJson(res, 403, { error: 'untrusted-origin' })
      return
    }

    const methodCheck = checkMethod(req, methods)
    if (!methodCheck.ok) {
      for (const [key, value] of Object.entries(methodCheck.headers ?? {})) res.setHeader(key, value)
      sendJson(res, methodCheck.status, { error: methodCheck.reason })
      return
    }

    const csrfCheck = checkCsrf(req, methodCheck.method)
    if (!csrfCheck.ok) {
      sendJson(res, csrfCheck.status, { error: csrfCheck.reason })
      return
    }

    let body = {}
    if (methodCheck.method !== 'GET' && methodCheck.method !== 'HEAD') {
      const parsed = await readJsonBody(req)
      if (!parsed.ok) {
        sendJson(res, parsed.status, { error: parsed.reason })
        return
      }
      body = parsed.value
    }

    try {
      await handler(req, res, body, methodCheck.method)
    } catch (error) {
      sendJson(res, 500, { error: 'internal', message: String(error?.message ?? error) })
    }
  }
}
