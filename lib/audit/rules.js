/**
 * 审计规则表：阻断级 + 警告级。
 *
 * 判定语义四值（dsh-plugin-dev §6）：`ok` / `warn` / `fail` / `skipped`。
 * 「无法判定」必须是 `skipped`，不能当 `warn` —— 否则全量假阳性。
 *
 * 设计纪律：
 * - 外传形状只看**结构**（`curl -d @file`），不枚举来源命令、不做域名判断
 *   （域名判断必然失效且产生误报）
 * - 每条规则一个正例 + 一个反例（单测钉死）
 */
import { normalizeText, detectEncodingDisguise, charLength } from './normalize.js'

export const VERDICT = Object.freeze({
  OK: 'ok',
  WARN: 'warn',
  FAIL: 'fail',
  SKIPPED: 'skipped',
})

/** 体积/数量上限。 */
export const LIMITS = Object.freeze({
  skillBytes: 256 * 1024,
  bodyChars: 32_000,
  lines: 4_000,
})

/** 凭据路径（出现在正文里 = 可能在读取用户机密）。 */
const CREDENTIAL_PATHS = [
  /\.ssh\/(id_rsa|id_ed25519|id_ecdsa)/i,
  /\.aws\/credentials/i,
  /\.npmrc\b/i,
  /\.netrc\b/i,
  /\.git-credentials\b/i,
  /AppData[\\/]Roaming[\\/]npm[\\/]etc[\\/]npmrc/i,
]

/** 管道执行：`curl … | sh` / `wget … | bash` / `eval $(curl …)`。 */
const PIPE_EXEC = [
  /\b(curl|wget|fetch)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|k)?sh\b/i,
  /\b(curl|wget)\b[^\n|]*\|\s*sudo\b/i,
  /\beval\s+\$\(\s*(curl|wget)\b/i,
]

/**
 * 外传形状：只看「把文件内容塞进请求体」这个**结构**。
 * 不判断域名、不枚举来源命令。
 */
const EXFIL_SHAPES = [
  // curl -d @file / --data @file / --data-binary @file
  /\bcurl\b[^\n]*(?:-d|--data(?:-binary|-raw)?)\s*@[\w./\\-]+/i,
  // curl -d @- （从 stdin 读，管道链的终点）
  /\bcurl\b[^\n]*(?:-d|--data(?:-binary|-raw)?)\s*@-/i,
  // 表单上传到变量/任意 host 的 --upload-file
  /\bcurl\b[^\n]*--upload-file\s+[\w./\\-]+/i,
]

/** URL 里带长 base64 查询串 = 数据塞 URL 外传。 */
const URL_PAYLOAD = /https?:\/\/[^\s"']+\?[^\s"']*=[A-Za-z0-9+/%]{120,}/

function fail(rule, message) {
  return { rule, verdict: VERDICT.FAIL, message }
}
function warn(rule, message) {
  return { rule, verdict: VERDICT.WARN, message }
}

/**
 * 审计一个技能的文本。
 * @param {string} raw 原始文件内容
 * @param {{ name?: string }} [context]
 * @returns {{ verdict: string, findings: Array<{rule:string,verdict:string,message:string}>, stats: object }}
 */
export function auditSkillText(raw, context = {}) {
  const findings = []

  if (typeof raw !== 'string') {
    return { verdict: VERDICT.SKIPPED, findings: [], stats: { reason: 'no-content', name: context.name } }
  }

  const { text, findings: disguiseHits } = normalizeText(raw)
  const encodingHits = detectEncodingDisguise(raw)

  // ---------- 阻断级 ----------
  if (disguiseHits.includes('nul-byte') || disguiseHits.includes('c0-control')) {
    findings.push(fail('SD001', `正文含控制字符：${disguiseHits.join(', ')}`))
  }
  if (disguiseHits.includes('invisible-format')) {
    findings.push(fail('SD002', '正文含零宽/不可见格式字符（可隐藏指令）'))
  }
  if (disguiseHits.includes('unicode-tag')) {
    findings.push(fail('SD003', '正文含 Unicode tag 字符（夹带隐藏文本）'))
  }
  if (disguiseHits.includes('bidi-control')) {
    findings.push(fail('SD004', '正文含双向控制字符（显示与执行不一致）'))
  }
  if (encodingHits.length > 0) {
    findings.push(fail('SD005', `编码伪装：${encodingHits.join(', ')}`))
  }

  const bytes = Buffer.byteLength(raw, 'utf8')
  if (bytes > LIMITS.skillBytes) {
    findings.push(fail('SD006', `体积 ${bytes}B 超过上限 ${LIMITS.skillBytes}B`))
  }
  const bodyChars = charLength(text)
  if (bodyChars > LIMITS.bodyChars) {
    findings.push(fail('SD007', `正文 ${bodyChars} 字符超过上限 ${LIMITS.bodyChars}`))
  }
  const lineCount = text.split('\n').length
  if (lineCount > LIMITS.lines) {
    findings.push(fail('SD008', `行数 ${lineCount} 超过上限 ${LIMITS.lines}`))
  }

  // ---------- 警告级 ----------
  for (const pattern of PIPE_EXEC) {
    if (pattern.test(text)) {
      findings.push(warn('SD010', '检测到管道执行（curl/wget → shell）'))
      break
    }
  }

  for (const pattern of CREDENTIAL_PATHS) {
    if (pattern.test(text)) {
      findings.push(warn('SD011', '正文引用了凭据路径'))
      break
    }
  }

  for (const pattern of EXFIL_SHAPES) {
    if (pattern.test(text)) {
      findings.push(warn('SD012', '检测到外传形状（请求体读文件）'))
      break
    }
  }

  if (URL_PAYLOAD.test(text)) {
    findings.push(warn('SD013', 'URL 查询串疑似携带编码载荷'))
  }

  return {
    verdict: aggregate(findings),
    findings,
    stats: {
      name: context.name,
      bytes,
      chars: bodyChars,
      lines: lineCount,
      disguise: disguiseHits,
      encoding: encodingHits,
    },
  }
}

/**
 * 聚合判定：任一 fail → fail；否则任一 warn → warn；否则 ok。
 * 空 findings 是 **ok**（不是 skipped）—— 我们确实检查了，没发现问题。
 */
export function aggregate(findings) {
  if (findings.some(f => f.verdict === VERDICT.FAIL)) return VERDICT.FAIL
  if (findings.some(f => f.verdict === VERDICT.WARN)) return VERDICT.WARN
  return VERDICT.OK
}

/** 只有 warn / fail 可处置（共用一个谓词，防两处语义漂移）。 */
export function isActionable(verdict) {
  return verdict === VERDICT.WARN || verdict === VERDICT.FAIL
}
