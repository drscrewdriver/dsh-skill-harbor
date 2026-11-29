/**
 * dsh-skill-harbor — client half.
 *
 * 注册 id **必须**等于 npm 包名，否则 DSH 静默忽略整个客户端半。
 * 注册必须发生在 apply 期顶层，关在任何 inject 回调里 = 失活。
 */
import { createPanel } from './panel.js'
import { LOCALES, LOCALE_IDS } from './locales.js'

const id = 'dsh-skill-harbor'

function factory(_require) {
  return {
    id,
    locales: LOCALES,
    localeIds: LOCALE_IDS,
    /** 宿主调用此方法把面板挂到槽位。 */
    createPanel(options = {}) {
      return createPanel(options)
    },
  }
}

if (typeof window !== 'undefined' && window.__ModuleLoader__?.load) {
  window.__ModuleLoader__.load({ id, factory })
}

export { id, factory, createPanel }
