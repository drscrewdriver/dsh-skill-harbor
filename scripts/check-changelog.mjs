#!/usr/bin/env node
/**
 * changelog-vs-ladder 对账门禁（技能仓）。
 *
 * 每个已发布切片必须恰好有一个正式段（`## <version> ...`，标题后的分隔符允许空格、`(`、` - `、` — `）；
 * rc 段可有可无，但一旦存在，正文第一条非空行必须是「预发布」占位 —— 这挡的是发版脚本把
 * 版本字面量整体替换后，rc 段里躺着别的切片内容那一类账本骗人。
 *
 * 断言可被回退检伪：删掉补记段或把 rc 段写成正式内容，本脚本立刻非零退出。
 */
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(join(ROOT, 'scripts/bdd-ladder.json'), 'utf8'))
const changelog = readFileSync(join(ROOT, manifest.changelogFile ?? 'CHANGELOG.md'), 'utf8')

const blocks = []
let current = null
for (const line of changelog.split(/\r?\n/)) {
  if (line.startsWith('## ')) {
    if (current !== null) blocks.push(current)
    current = { header: line, body: [] }
    continue
  }
  if (current !== null) current.body.push(line)
}
if (current !== null) blocks.push(current)

const headOf = (block) => block.header.replace(/^## /, '').trim()
const VERSION_SEPARATORS = [' ', '(', ' - ', ' — ', '\t']

const findings = []
for (const slice of manifest.slices) {
  const hits = blocks.filter((block) => {
    const head = headOf(block)
    return head === slice.version || VERSION_SEPARATORS.some((sep) => head.startsWith(slice.version + sep))
  })
  if (hits.length === 0) findings.push(`${slice.version}: no changelog section`)
  else if (hits.length > 1) findings.push(`${slice.version}: ${hits.length} sections`)
}

// rc 占位规则只对阶梯内的切片生效：0.6.x/0.7.x 时代的 rc 段是各版真实内容，属于历史，不改写。
const ladderVersions = new Set(manifest.slices.map((slice) => slice.version))
for (const block of blocks) {
  const head = headOf(block).split(/[\s(—]/)[0]
  if (!head.includes('-rc.')) continue
  const base = head.replace(/-rc\.\d+$/, '')
  if (!ladderVersions.has(base)) continue
  // 0.9.60 之前的切片由旧流程发版，rc 段是真实内容；从 0.9.60 起 rc 段必须是纯占位。
  const numeric = (v) => v.split('.').map((part) => Number.parseInt(part, 10) || 0)
  const [maj, min, patch] = numeric(base)
  const flowStart = maj > 0 || min > 9 || (min === 9 && patch >= 60)
  if (!flowStart) continue
  const body = block.body.filter((line) => line.trim() !== '')
  if (body.length === 0 || !body[0].startsWith('- 预发布：')) {
    findings.push(`${head}: an rc section must hold only the prerelease placeholder`)
  }
}

if (findings.length > 0) {
  console.log(`check-changelog: ${findings.length} problem(s) (${manifest.package})`)
  for (const line of findings.slice(0, 20)) console.log('  - ' + line)
  process.exit(1)
}
console.log(`check-changelog: ${manifest.slices.length} slices covered by ${blocks.length} sections (${manifest.package})`)