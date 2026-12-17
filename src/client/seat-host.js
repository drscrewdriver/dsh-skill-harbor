/**
 * dsh-skill-harbor — 席位安装要跨过的两种宿主形态（0.9.78 切片）。
 *
 * 宿主线在两件事上不一致，而席位两种都得活：
 * - 槽位服务把每个席位的定义暴露成 `specDynamic(name)`（多数线）或 `spec(name)`（0.3.0-rc.2
 *   实测：`specDynamic` 直接缺席，只认它的判形每次都得 `none`，面板从不注册）；
 * - `slots` / `layout` 服务可能在客户端 apply() 之后才发布，安装时抓一次的句柄会永远
 *   undefined，尽管服务随后就到。
 *
 * 两者都从这里读，席位逻辑本身保持形态无关。
 */

/**
 * 读一个席位定义：哪一面先存在就用哪一面，两面都没有就是这条线没有该席位。
 * @param {{ specDynamic?: (name: string) => unknown, spec?: (name: string) => unknown } | undefined} slots
 * @returns {((name: string) => unknown) | null}
 */
export function specReader(slots) {
  if (slots === undefined || slots === null) return null
  const dynamic = slots.specDynamic
  if (typeof dynamic === 'function') return (name) => dynamic.call(slots, name)
  const spec = slots.spec
  if (typeof spec === 'function') return (name) => spec.call(slots, name)
  return null
}

/**
 * 本次调用解析一个宿主服务：显式覆盖优先，否则每次都读 context（服务可能晚到）。
 * @param {{ get?: (name: string) => unknown } | undefined} ctx
 * @param {unknown} override
 * @param {string} name
 * @returns {unknown}
 */
export function liveService(ctx, override, name) {
  if (override !== undefined) return override
  if (ctx === undefined || ctx === null || typeof ctx.get !== 'function') return undefined
  try {
    return ctx.get(name)
  } catch {
    return undefined
  }
}
