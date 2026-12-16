/*!
 * 宿主语言席位（0.9.70 切片）。
 *
 * 本插件的 10 语字典以前只能靠 `navigator.language` 猜，宿主切了语言面板不跟；
 * 反过来宿主**没有** locale 服务的老线上，猜不到就抛更是灾难。这一片钉三条：
 *
 * 1. **服务缺席不抛**：`ctx.get('locale')` 拿不到（老宿主/沙箱/无 ctx）时退回
 *    `detectLang()` 的静态探测，返回的席位照常可用，`source` 老实写 `fallback`。
 * 2. **切换即时生效**：宿主 `subscribe/onChange` 一响，`t()` 立刻用新语言；
 *    `'zh-CN'`/`'en_US'` 这类带地区的码按基码归一，认不出的语言回 `fallbackLang`。
 * 3. **键缺失不吞成空白**：本语言缺键 → 回 `fallbackLang` 字典 → 再缺就回键名
 *    本身（界面上看见的是键名，不是空白，便于发现漏翻）。
 *
 * 只读宿主服务（soft probe），不 inject；字典由调用方注入（本仓 = locales.js）。
 */

export const LOCALE_SEAT_NS = 'dsh-skill-harbor'

/** 语言码归一：`zh-CN`/`ZH_hans` → `zh`；认不出（不在 dicts 里）→ fallback。 */
export function normalizeLang(raw, available = [], fallbackLang = 'zh') {
  const text = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  const base = text.split(/[-_]/)[0] ?? ''
  if (base !== '' && available.includes(base)) return base
  return available.includes(fallbackLang) ? fallbackLang : (available[0] ?? fallbackLang)
}

/** 从服务读数里抠出语言码（string / {lang} / {current} / {get()} 四种形态）。 */
function readLangValue(service) {
  try {
    if (service === null || typeof service !== 'object') return undefined
    if (typeof service.get === 'function') return service.get()
    return service.lang ?? service.current
  } catch {
    return undefined
  }
}

/**
 * 建一个语言席位（纯对象，不发请求、不碰 DOM）。
 * @param {{dicts?: object, fallbackLang?: string, detect?: () => string, service?: object}} options
 */
export function createLocaleSeat(options = {}) {
  const dicts = options.dicts ?? {}
  const available = Object.keys(dicts)
  const fallbackLang = normalizeLang(options.fallbackLang, available, available.includes('en') ? 'en' : (available[0] ?? 'zh'))
  const detect = typeof options.detect === 'function' ? options.detect : () => 'zh'
  const listeners = new Set()
  let source = 'fallback'
  let lang = normalizeLang(detect(), available, fallbackLang)

  const apply = (raw) => {
    const next = normalizeLang(raw, available, fallbackLang)
    const changed = next !== lang
    lang = next
    if (changed) for (const listener of listeners) {
      try { listener(lang) } catch { /* 监听器抛不能拖垮别人 */ }
    }
    return changed
  }

  const seat = {
    ns: LOCALE_SEAT_NS,
    get lang() { return lang },
    get source() { return source },
    get available() { return available.slice() },
    /** 翻译：本语言 → fallbackLang → 键名本身（绝不返回空白、绝不抛）。 */
    t(key, params) {
      const keyText = typeof key === 'string' ? key : String(key ?? '')
      const dict = dicts[lang] ?? {}
      const back = dicts[fallbackLang] ?? {}
      const template = typeof dict[keyText] === 'string'
        ? dict[keyText]
        : (typeof back[keyText] === 'string' ? back[keyText] : keyText)
      if (params === undefined || params === null) return template
      return template.replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole))
    },
    /** 宿主推来新语言（订阅回调/手动调用都走这里）。 */
    setLang(raw) { return apply(raw) },
    /** 宿主服务到位后接上：读数一次 + 订阅变化。返回解绑函数。 */
    attach(service) {
      const raw = readLangValue(service)
      if (raw !== undefined) { source = 'host'; apply(raw) }
      const subscribe = service?.subscribe ?? service?.onChange
      if (typeof subscribe !== 'function') return () => {}
      let off
      try {
        const detach = subscribe.call(service, (value) => { source = 'host'; apply(value) })
        if (typeof detach === 'function') off = detach
      } catch {
        off = undefined
      }
      return () => { try { off?.() } catch { /* 解绑不能抛 */ } }
    },
    onLang(listener) {
      if (typeof listener !== 'function') return () => {}
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispose() { listeners.clear() },
  }
  return seat
}

/**
 * 接宿主 locale 服务（soft probe：`ctx.get('locale')` 或 `ctx.locale`）。
 * 服务缺席就只剩静态探测——绝不抛、绝不阻止插件装配。
 * @returns {{seat: object, dispose: () => void, registered: boolean, boundTranslator: boolean}}
 */
export function bindHostLocale(ctx, options = {}) {
  const seat = createLocaleSeat(options)
  let service
  try {
    service = typeof ctx?.get === 'function' ? ctx.get('locale') : undefined
  } catch {
    service = undefined
  }
  if (service === undefined || service === null) service = ctx?.locale
  if (service === undefined || service === null || typeof service !== 'object') {
    return { seat, dispose: () => seat.dispose(), registered: false, boundTranslator: false }
  }
  let registered = false
  try {
    if (typeof service.register === 'function') {
      service.register(LOCALE_SEAT_NS, options.dicts ?? {})
      registered = true
    }
  } catch {
    registered = false
  }
  const detach = seat.attach(service)
  let done = false
  return {
    seat,
    registered,
    boundTranslator: seat.source === 'host',
    dispose: () => {
      if (done) return
      done = true
      try { detach() } catch { /* ignore */ }
      seat.dispose()
    },
  }
}
