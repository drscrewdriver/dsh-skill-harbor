/**
 * 宿主 volatileForm 的最小复刻（零依赖）。
 *
 * 真源是 `packages/settings/settings/src/schema.ts:37-49`：只有被 .volatile() 标记的
 * 字段才进热改表单，其余字段连同父级一起被剥掉；一个 volatile 字段都没有时返回
 * undefined —— 此时宿主的 describe() 直接 return []，插件详情页整段配置区不渲染。
 *
 * 这里复刻是因为本仓没有 vendor 依赖，而这条语义恰恰是「有没有设置面」的判据。
 */
import z from '@deepseek-ai/schemastery'

function plainSchema(schema) {
  const result = new z(schema.toJSON())
  const walk = (node) => {
    delete node.meta.volatile
    for (const child of Object.values(node.dict ?? {})) walk(child)
    if (node.inner) walk(node.inner)
    for (const child of node.list ?? []) walk(child)
  }
  walk(result)
  return result
}

export function volatileForm(schema) {
  if (schema.meta.volatile) return plainSchema(schema)
  if (schema.type === 'object') {
    const dict = Object.fromEntries(Object.entries(schema.dict ?? {}).flatMap(([key, child]) => {
      const field = volatileForm(child)
      return field === undefined ? [] : [[key, field]]
    }))
    return Object.keys(dict).length === 0 ? undefined : z.object(dict)
  }
  return undefined
}
