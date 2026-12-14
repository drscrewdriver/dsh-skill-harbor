/**
 * host 侧诊断落盘（src/routes/diag.js）。
 *
 * client 半上报的记录必须落到 $DSH_HOME/skill-harbor/diag.jsonl，一行一条 JSONL，
 * 重启后 host 侧能直接读文件复盘。且「诊断绝不能影响主功能」——写失败只返回 false。
 *
 * 回退守护：把 append 改成覆盖写、把 at 时间戳去掉、或让异常外抛，本文件都会红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { diagFile, appendDiag } from '../src/routes/diag.js'

// ── A：路径落在 skill-harbor/ 下，与 settings.json 同一个 base 目录 ──
test('diag route: diagFile 落在 <dshHome>/skill-harbor/diag.jsonl', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-diag-'))
  const file = diagFile({ dshHome: home })
  assert.equal(file, join(home, 'skill-harbor', 'diag.jsonl'))
  assert.equal(file.endsWith('diag.jsonl'), true)
})

// ── B：一行一条 JSONL，追加不覆盖，并带 at 时间戳 ────────────────
test('diag route: appendDiag 追加 JSONL（含 at），两次调用两行且字段保真', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-diag-'))
  const config = { dshHome: home }
  try {
    assert.equal(appendDiag(config, { stage: 'slots', hasSlots: false }), true)
    assert.equal(appendDiag(config, { stage: 'panel', error: 'x' }), true)

    const lines = readFileSync(diagFile(config), 'utf8').trim().split('\n')
    assert.equal(lines.length, 2, '必须是追加，不是覆盖')

    const first = JSON.parse(lines[0])
    assert.equal(first.stage, 'slots')
    assert.equal(first.hasSlots, false)
    assert.equal(Number.isNaN(Date.parse(first.at)), false, '每条都带可解析的 at 时间戳')

    const second = JSON.parse(lines[1])
    assert.equal(second.stage, 'panel')
    assert.equal(second.error, 'x')
    assert.equal(Number.isNaN(Date.parse(second.at)), false)
    assert.notEqual(first.at === undefined || second.at === undefined, true)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

// ── C：写不了就返回 false，绝不抛 ────────────────────────────────
test('diag route: 目录不可建时返回 false 而不是抛错', () => {
  const home = mkdtempSync(join(tmpdir(), 'harbor-diag-'))
  const blocker = join(home, 'skill-harbor')
  writeFileSync(blocker, 'not a dir')  // skill-harbor 是文件 → mkdir 必失败
  try {
    let result
    assert.doesNotThrow(() => { result = appendDiag({ dshHome: home }, { stage: 'slots' }) })
    assert.equal(result, false, '诊断写失败只能返回 false')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})
