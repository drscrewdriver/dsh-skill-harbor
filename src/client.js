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
import { HarborPanel, HarborSettingsSection } from './client/mount.js'
import { HarborRowIcon, HarborSettingsIcon } from './client/row-icon.js'
import { createSeatShell, installSeat } from './client/seat.js'
import { detectLang } from './client/lang.js'
import { report } from './client/diag.js'

const id = 'dsh-skill-harbor'

/** 席位用的 React 包裹壳：React 只在 react.js 取一次（共享模块表的静态项）。 */
const HarborSeat = createSeatShell(React)

const inject = ['slots']

/**
 * 把面板挂到插件详情页的配置区 + 设置侧栏独立节。
 *
 * `plugins.bundle.config` 是 keyed 槽，key = **包名**：
 * `PluginManagerPage.tsx` 用 `pkg.name` 派发，写别的 key 永远不渲染。
 * 该区只在宿主 `configForms.describe()` 认到这个 entry 时出现 —— 前提是
 * host 半导出了 schemastery `Config`（见 src/index.js）。
 *
 * 设置侧栏独立节（R2，照 dsh-browser-cdp）：`settings.section`（内容）+
 * `settings.section.icon`（导航图标）**成对**注册；id 用包名，order=240
 * （browser-cdp 用 210，错开避免冲突）。
 */
function apply(ctx) {
  const slots = ctx?.slots ?? ctx?.get?.('slots')
  if (slots === undefined || slots === null) {
    console.warn('[dsh-skill-harbor] client apply: slots unavailable; config slot will NOT register')
    report('apply:no-slots', { hasSlots: false, inject: ctx?.fiber?.inject })
    return
  }
  const disposers = []
  try {
    report('apply:registering', { hasSlots: true, inject: ctx?.fiber?.inject })
    // `slots.inject(name, fn)` = 等 owner 出现才执行 fn。
    // 关键诊断：上报必须放在**回调内部**，否则无法区分「apply 跑过」与
    // 「register 回调真的执行了」——上一版就是栽在这里（回调可能永不执行）。
    const dispose = slots.inject('plugins.bundle.config', () => {
      report('inject-callback:fired', { hasSlots: true })
      try {
        const reg = slots.register(
          { name: 'plugins.bundle.config', key: id },
          () => React.createElement(HarborPanel),
        )
        // 决定性回读：宿主 `keysOf('plugins.bundle.config')` 用的就是
        // `slots.entries(name)`。若这里读得到 key，账本必然认；读不到说明
        // 注册进了别的注册表（或 key 被吞），设置卡永远不会渲染。
        let entries = null
        try {
          const list = slots.entries('plugins.bundle.config')
          entries = Array.isArray(list)
            ? list.map(e => ({
                key: e?.options?.key ?? null,
                name: e?.options?.name ?? null,
                id: e?.options?.id ?? null,
              }))
            : String(list)
        } catch (error) {
          entries = 'entries-threw: ' + String(error?.message ?? error)
        }
        report('register:done', { hasSlots: true, extra: { key: id, entries } })
        return reg
      } catch (error) {
        report('register:threw', { hasSlots: true, error: String(error?.message ?? error) })
        throw error
      }
    })
    disposers.push(dispose)
    report('apply:injected', { hasSlots: true })

    // ---- R2：设置侧栏独立节（两槽成对，上报必须在回调内 —— F4）----
    const sectionLabel = () => (LOCALES[detectLang()] ?? LOCALES.zh).panelTitle
    try {
      const disposeSection = slots.inject('settings.section', () => {
        const reg = slots.register(
          {
            name: 'settings.section',
            id,
            order: 240,
            label: sectionLabel,
            inject: () => ({}),
          },
          () => React.createElement(HarborSettingsSection),
        )
        report('settings-section:registered', { hasSlots: true, extra: { id, order: 240 } })
        return reg
      }, 'dsh-skill-harbor: own settings section')
      if (typeof disposeSection === 'function') disposers.push(disposeSection)

      const disposeIcon = slots.inject('settings.section.icon', () => {
        const reg = slots.register(
          { name: 'settings.section.icon', id, order: 240, inject: () => ({}) },
          HarborSettingsIcon,
        )
        report('settings-section-icon:registered', { hasSlots: true, extra: { id } })
        return reg
      }, 'dsh-skill-harbor: settings section icon')
      if (typeof disposeIcon === 'function') disposers.push(disposeIcon)
      report('settings-section:injected', { hasSlots: true })
    } catch (error) {
      // 设置节注册失败不能拖垂插件详情页配置区（主面已注册完）
      report('settings-section:register-failed', { hasSlots: true, error: String(error?.message ?? error) })
    }

    // ---- 0.9.60：侧栏席位（入口首次可见）----
    // 宿主同时给 `main` + `sidebar.panellist` 才注册整页 + 侧栏行；只有 footer 的老线
    // 退成单按钮；都没有就什么都不注册（注册进不存在的槽 = 永不渲染的账本记录）。
    // ⚠️ `sidebar.panellist` 是**行图标**的 list（16/18px，宿主 PanelIcon.tsx）：
    // 面板本体只进 `main`，行里只放 `HarborRowIcon`——否则整块面板被塞进侧栏那一行。
    try {
      const seat = installSeat(ctx, {
        render: () => React.createElement(HarborSeat),
        renderRow: (props) => React.createElement(HarborRowIcon, props),
      })
      disposers.push(() => seat.dispose())
      report('seat:installed', { hasSlots: true, extra: { kind: seat.kind } })
    } catch (error) {
      // 席位装不上不能拖累已经注册好的配置区
      report('seat:failed', { hasSlots: true, error: String(error?.message ?? error) })
    }

    return () => {
      for (const disposeOne of disposers) {
        try {
          disposeOne()
        } catch {
          /* ignore */
        }
      }
    }
  } catch (error) {
    console.error('[dsh-skill-harbor] client apply: slot registration failed', error)
    report('apply:register-failed', { hasSlots: true, error: String(error?.message ?? error) })
  }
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
