/**
 * 目录冷源后台构建池（0.9.97）：市场首屏不再被慢 GitHub 源拖到客户端超时。
 *
 * - 同一源（id + commitSha）的并发请求共用一个 run，只抓一趟；
 * - 请求最多等 waitMs，未完成的 run 继续跑完并写缓存，调用方拿到 settled=false；
 * - 不在这里碰网络细节：build / onSuccess / onFailure 由路由注入，便于单测。
 */

/** 冷源目录最多让一趟请求等这么久；超时先回缓存与 warming，客户端下一趟接着等。 */
export const CATALOG_WARM_WAIT_MS = 8_000

export function createCatalogBuildPool({ build, onSuccess, onFailure }) {
  const runs = new Map()
  function start(source) {
    const existing = runs.get(source.id)
    if (existing !== undefined && existing.commitSha === source.commitSha) return existing
    const run = { commitSha: source.commitSha, settled: false, result: null, promise: null }
    run.promise = (async () => {
      let built
      try {
        built = await build(source)
      } catch (error) {
        built = { ok: false, reason: 'fetch-failed', message: String(error?.message ?? error) }
      }
      if (built.ok) onSuccess?.(source, built)
      else onFailure?.(source, built)
      run.result = built
      run.settled = true
      if (runs.get(source.id) === run) runs.delete(source.id)
      return built
    })()
    runs.set(source.id, run)
    return run
  }
  return { start, size: () => runs.size }
}

/** 等 runs 全部落定或到截止时间；返回是否全部已 settled。 */
export async function waitForCatalogBuilds(runs, waitMs) {
  if (!Array.isArray(runs) || runs.length === 0) return true
  let timer
  const deadline = new Promise(resolve => { timer = setTimeout(resolve, waitMs); timer.unref?.() })
  await Promise.race([Promise.all(runs.map(run => run.promise)), deadline])
  clearTimeout(timer)
  return runs.every(run => run.settled)
}
