/**
 * 规则包导出 / 回灌 —— 为 Phase 4 铺路。
 *
 * 导出的是**规则描述**而不是代码：只有 rule id、级别、正则源串与说明。
 * 回灌时逐条校验正则可编译、id 合法、级别在四值内；坏条目丢弃并报原因，
 * 不因为一条坏规则让整包失效。
 */

export const RULE_LEVELS = ['fail', 'warn']

/** 内置规则的可导出清单（与 audit/rules.js 的 id 对齐）。 */
export const EXPORTABLE_RULES = Object.freeze([
  // flags 必须随规则一起导出：`\u{E0000}` 这类码点转义在没有 u 标记时
  // 连 RegExp 都构造不出来 —— 导出的包会回灌失败。
  { id: 'SD001', level: 'fail', title: '控制字符', pattern: '[\\u0000-\\u0008]', flags: 'g' },
  { id: 'SD002', level: 'fail', title: '零宽字符', pattern: '[\\u200B-\\u200F]', flags: 'g' },
  { id: 'SD003', level: 'fail', title: 'Unicode tag', pattern: '[\\u{E0000}-\\u{E007F}]', flags: 'gu' },
  { id: 'SD004', level: 'fail', title: '双向控制', pattern: '[\\u202A-\\u202E]', flags: 'g' },
  { id: 'SD010', level: 'warn', title: '管道执行', pattern: '\\b(curl|wget)\\b[^\\n|]*\\|\\s*(ba|z)?sh\\b', flags: 'i' },
  { id: 'SD011', level: 'warn', title: '凭据路径', pattern: '\\.ssh/(id_rsa|id_ed25519)', flags: 'i' },
  { id: 'SD012', level: 'warn', title: '外传形状', pattern: '\\bcurl\\b[^\\n]*(?:-d|--data)\\s*@[-\\w./]+', flags: 'i' },
])

/** 导出为可回灌的 JSON。 */
export function exportRulePack(meta = {}) {
  return {
    format: 'dsh-skill-harbor/ruleset',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...meta,
    rules: EXPORTABLE_RULES.map(rule => ({ ...rule })),
  }
}

/** 校验单条规则；不合法返回原因。 */
export function validateRule(rule) {
  if (rule === null || typeof rule !== 'object') return { ok: false, reason: 'not-an-object' }
  if (typeof rule.id !== 'string' || !/^[A-Z]{2}\d{3}$/.test(rule.id)) {
    return { ok: false, reason: 'invalid-id' }
  }
  if (!RULE_LEVELS.includes(rule.level)) return { ok: false, reason: 'invalid-level' }
  if (typeof rule.pattern !== 'string' || rule.pattern === '') return { ok: false, reason: 'missing-pattern' }
  if (rule.flags !== undefined && typeof rule.flags !== 'string') return { ok: false, reason: 'invalid-flags' }
  try {
    // 只验证可编译，不在这里执行
    new RegExp(rule.pattern, rule.flags ?? '')
  } catch {
    return { ok: false, reason: 'uncompilable-pattern' }
  }
  return { ok: true }
}

/**
 * 回灌一个规则包。
 * @returns {{ ok: boolean, rules: Array, rejected: Array<{reason:string, rule?:any}> }}
 */
export function importRulePack(pack) {
  if (pack === null || typeof pack !== 'object') {
    return { ok: false, rules: [], rejected: [{ reason: 'not-an-object' }] }
  }
  if (pack.format !== 'dsh-skill-harbor/ruleset') {
    return { ok: false, rules: [], rejected: [{ reason: 'wrong-format', actual: pack.format }] }
  }
  if (!Array.isArray(pack.rules)) {
    return { ok: false, rules: [], rejected: [{ reason: 'rules-not-array' }] }
  }

  const rules = []
  const rejected = []
  const seen = new Set()

  for (const rule of pack.rules) {
    const check = validateRule(rule)
    if (!check.ok) {
      rejected.push({ reason: check.reason, rule })
      continue
    }
    if (seen.has(rule.id)) {
      rejected.push({ reason: 'duplicate-id', rule })
      continue
    }
    seen.add(rule.id)
    rules.push({
      id: rule.id,
      level: rule.level,
      title: String(rule.title ?? ''),
      pattern: rule.pattern,
      ...rule.flags === undefined ? {} : { flags: rule.flags },
    })
  }

  return { ok: rejected.length === 0, rules, rejected }
}

/** 把导出的规则编译成可执行的谓词表。 */
export function compileRules(rules) {
  const compiled = []
  for (const rule of rules) {
    const check = validateRule(rule)
    if (!check.ok) continue
    compiled.push({ ...rule, regex: new RegExp(rule.pattern, rule.flags ?? '') })
  }
  return compiled
}
