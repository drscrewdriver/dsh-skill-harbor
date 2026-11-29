/**
 * 技能目录 watcher —— 增量感知，替代「每次请求全量重扫」。
 *
 * 设计取舍：
 * - 不做「精确到文件的 diff」：那需要维护一棵完整树，且 fs.watch 在 Windows 上
 *   对深层目录的事件并不可靠。这里只做**代数（generation）递增**：
 *   任何目录变动 → 代数 +1 → 快照缓存失效。
 * - 事件做 debounce 合并：一次保存会触发多个事件（创建/重命名/写入），
 *   不合并会连打多次重扫。
 * - watcher 失败（目录不存在 / 权限）不致命：降级为「无 watcher」，
 *   此时只靠 TTL 兜底，并把这个降级状态如实报告给调用方。
 */
import { watch } from 'node:fs'
import { existsSync } from 'node:fs'

export const DEBOUNCE_MS = 250

/**
 * 观察一组根目录。
 * @param {Array<{path:string, source:string}>} roots
 * @param {() => void} onInvalidate 变动时调用（已 debounce）
 * @param {{ debounceMs?: number }} [options]
 * @returns {{ generation: () => number, watching: string[], degraded: Array<{path:string,reason:string}>, close: () => void }}
 */
export function watchRoots(roots, onInvalidate, options = {}) {
  const debounceMs = options.debounceMs ?? DEBOUNCE_MS

  let generation = 0
  let timer = null
  const watchers = []
  const watching = []
  const degraded = []

  const bump = () => {
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      generation += 1
      try {
        onInvalidate(generation)
      } catch {
        /* 回调失败不应影响 watcher 本身 */
      }
    }, debounceMs)
    // 允许进程退出，不被 timer 挂住
    if (typeof timer.unref === 'function') timer.unref()
  }

  for (const root of roots) {
    if (!existsSync(root.path)) {
      degraded.push({ path: root.path, reason: 'not-exists' })
      continue
    }
    try {
      const watcher = watch(root.path, { recursive: true, persistent: false }, bump)
      watcher.on('error', error => {
        degraded.push({ path: root.path, reason: String(error?.code ?? error?.message ?? error) })
      })
      watchers.push(watcher)
      watching.push(root.path)
    } catch (error) {
      // recursive 在某些平台/网络盘不支持 → 记录降级，不抛
      degraded.push({ path: root.path, reason: String(error?.code ?? error?.message ?? error) })
    }
  }

  return {
    generation: () => generation,
    watching,
    degraded,
    close() {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      for (const watcher of watchers) {
        try {
          watcher.close()
        } catch {
          /* ignore */
        }
      }
      watchers.length = 0
    },
  }
}
