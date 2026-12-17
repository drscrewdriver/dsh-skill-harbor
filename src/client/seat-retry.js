/**
 * dsh-skill-harbor — 席位安装背后的有界自愈循环（0.9.77 切片）。
 *
 * 宿主线的槽位是**后声明**的：插件 apply() 先跑，layout/sidebar 之后才把
 * `main` 与 `sidebar.panellist` 发出来。所以在安装时判一次形态，真宿主上恒为
 * `none`，面板永远不挂载。本模块补上这段窗口：调用方给出一个「是否已定形」的
 * step，这里按时间重试，直到定形或预算用尽。
 */

/** 定形为 footer/none 之前最多重试几次。 */
export const RETRY_ATTEMPTS = 40
/** 两次重试之间的间隔（40 × 250ms ≈ 10s 自愈窗口）。 */
export const RETRY_MS = 250

/** 默认调度：单个定时器；运行时支持 unref 时不吊住进程。 */
export const defaultSchedule = (run, ms) => {
  const token = globalThis.setTimeout?.(run, ms)
  token?.unref?.()
  return token
}

/** 取消在途重试。 */
export const defaultCancel = (token) => {
  if (token === undefined || token === null) return
  globalThis.clearTimeout?.(token)
}

/**
 * 立刻求值一次，然后按定时器续试，直到 step 报定形或预算用尽。
 * `stop()` 之后即使已排队的回调晚到也不会再求值。
 *
 * @param {{ attempts?: number, retryMs?: number, schedule?: Function, cancel?: Function }} [plan]
 * @param {() => boolean} step 返回 true 表示调用方没有要等的东西了
 * @returns {{ tries: number, stop: () => void }}
 */
export function startRetry(plan = {}, step) {
  const schedule = plan.schedule ?? defaultSchedule
  const cancel = plan.cancel ?? defaultCancel
  const attempts = plan.attempts ?? RETRY_ATTEMPTS
  const retryMs = plan.retryMs ?? RETRY_MS
  let stopped = false
  let tries = 0
  let pending

  const tick = () => {
    if (stopped) return
    if (step()) return
    if (tries >= attempts) return
    tries += 1
    pending = schedule(tick, retryMs)
  }

  tick()

  return {
    get tries() {
      return tries
    },
    stop() {
      stopped = true
      cancel(pending)
      pending = undefined
    },
  }
}
