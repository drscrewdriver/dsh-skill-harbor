/**
 * 界面语言探测。
 *
 * 宿主把多个语种打包进同一份产物，运行期按**宿主实际界面语言**挑字典：
 * `document.documentElement.lang` 优先（宿主切换语言时会更新它），其次浏览器
 * `navigator.language`；命中不到一律回落 zh。
 */
import { LOCALES } from './locales.js'

function knownBase(raw) {
  const base = String(raw ?? '').trim().toLowerCase().split(/[-_]/)[0]
  if (base !== '' && Object.prototype.hasOwnProperty.call(LOCALES, base)) return base
  return ''
}

export function detectLang() {
  try {
    const htmlTag = typeof document !== 'undefined' && document.documentElement
      ? String(document.documentElement.lang ?? '')
      : ''
    const navTag = typeof navigator !== 'undefined' && navigator && navigator.language
      ? String(navigator.language)
      : ''
    return knownBase(htmlTag) || knownBase(navTag) || 'zh'
  } catch {
    /* 非浏览器环境（node --test / SSR）走回落 */
  }
  return 'zh'
}

/**
 * 订阅界面语言变化（宿主切换语言会改 `<html lang>`），返回解绑函数。
 * 没有 DOM/MutationObserver 的环境是安全的 no-op。
 */
export function subscribeLangChange(listener) {
  if (typeof listener !== 'function') return () => {}
  if (typeof document === 'undefined' || typeof MutationObserver !== 'function' || !document.documentElement) return () => {}
  let last = detectLang()
  const check = () => {
    const next = detectLang()
    if (next === last) return
    last = next
    try { listener(next) } catch { /* 监听器抛不能拖垮界面 */ }
  }
  const observer = new MutationObserver(check)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
  const win = typeof window !== 'undefined' ? window : undefined
  win?.addEventListener?.('languagechange', check)
  return () => {
    try { observer.disconnect() } catch { /* ignore */ }
    win?.removeEventListener?.('languagechange', check)
  }
}
