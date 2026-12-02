/**
 * dsh-skill-harbor — client half.
 *
 * 注册 id **必须**等于 npm 包名，否则 DSH 静默忽略整个客户端半。
 * 注册必须发生在 apply 期顶层，关在任何 inject 回调里 = 失活。
 *
 * 本文件是 ESM 源：测试可以直接 import，宿主**不能**直接跑。
 * 宿主把一批插件的源码拼进同一个 classic `<script>`，顶层 import/export 会
 * 直接 SyntaxError。因此发布产物由 `scripts/build-client.mjs` 把本文件及其
 * 相对依赖拓扑内联进一个 IIFE，产出 `lib/client.js`。改这里之后必须
 * `npm run build`，别改 lib/。
 */
import { React } from './client/react.js'
import { createPanel } from './client/panel.js'
import { LOCALES, LOCALE_IDS } from './client/locales.js'
import { HarborPanel } from './client/mount.js'

const id = 'dsh-skill-harbor'

const inject = ['slots']

/**
 * 把面板挂到插件详情页的配置区。
 *
 * `plugins.bundle.config` 是 keyed 槽，key = **包名**：
 * `PluginManagerPage.tsx` 用 `pkg.name` 派发，写别的 key 永远不渲染。
 * 该区只在宿主 `configForms.describe()` 认到这个 entry 时出现 —— 前提是
 * host 半导出了 schemastery `Config`（见 src/index.js）。
 */
function apply(ctx) {
  const slots = ctx?.slots ?? ctx?.get?.('slots')
  if (slots === undefined || slots === null) return

  slots.inject('plugins.bundle.config', () => slots.register(
    { name: 'plugins.bundle.config', key: id },
    () => React.createElement(HarborPanel),
  ))
}

function factory(_require) {
  return {
    id,
    inject,
    apply,
    locales: LOCALES,
    localeIds: LOCALE_IDS,
    /** 对外 helper：宿主之外（回归测试 / 手工嵌入）仍可直接拿裸面板。 */
    createPanel,
  }
}

export { id, inject, apply, factory, createPanel }
