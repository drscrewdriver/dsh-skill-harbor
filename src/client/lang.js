/**
 * 界面语言探测。
 *
 * 宿主把多个语种打包进同一份产物，运行期按浏览器语言挑字典；
 * 命中不到（含 it/ko 之外的陌生语种、非浏览器环境）一律回落 zh。
 */
import { LOCALES } from './locales.js'

export function detectLang() {
  try {
    const raw = typeof navigator !== 'undefined' && navigator && navigator.language
      ? String(navigator.language)
      : ''
    const base = raw.toLowerCase().split('-')[0]
    if (base !== '' && Object.prototype.hasOwnProperty.call(LOCALES, base)) return base
  } catch {
    /* 非浏览器环境（node --test / SSR）走回落 */
  }
  return 'zh'
}
