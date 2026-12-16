/**
 * 检索/排序契约（0.9.63）：表驱动 12 例。
 * 每例都对应一次真机上的「搜不到 / 顺序乱跳 / 整表抛穿」。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { DEFAULT_SORT, SORT_KEYS, filterSkills, selectSkills, sortSkills } from '../src/client/search.js'

const ROWS = [
  { name: 'mcp-bridge', source: 'project-dsh', fileState: 'editable', announcementChars: 320, updatedAt: 1_700_000_300, description: 'MCP 工具桥' },
  { name: 'Vault-Writer', source: 'user-dsh', fileState: 'linked', announcementChars: 900, updatedAt: 1_700_000_100, description: '统筹写入' },
  { name: 'audit', source: 'project-dsh', fileState: 'editable', announcementChars: 120, updatedAt: 1_700_000_200 },
  { name: 'zebra', source: 'custom', fileState: 'virtual', announcementChars: 500, updatedAt: 1_700_000_400, path: 'vault/ssot/SKILL.md' },
]

test('an empty or missing filter keeps every row and the input array untouched', () => {
  const before = ROWS.map((row) => row.name)
  assert.equal(filterSkills(ROWS).length, 4)
  assert.equal(filterSkills(ROWS, {}).length, 4)
  assert.equal(filterSkills(ROWS, { query: '   ' }).length, 4)
  assert.deepEqual(ROWS.map((row) => row.name), before)
  assert.deepEqual(filterSkills(undefined).length, 0)
})

test('query matches the name case-insensitively', () => {
  assert.deepEqual(filterSkills(ROWS, { query: 'MCP' }).map((r) => r.name), ['mcp-bridge'])
  assert.deepEqual(filterSkills(ROWS, { query: 'mcp' }).map((r) => r.name), ['mcp-bridge'])
  assert.deepEqual(filterSkills(ROWS, { query: 'vault-writer' }).map((r) => r.name), ['Vault-Writer'])
})

test('query also matches the description and the path', () => {
  assert.deepEqual(filterSkills(ROWS, { query: '工具桥' }).map((r) => r.name), ['mcp-bridge'])
  assert.deepEqual(filterSkills(ROWS, { query: '统筹' }).map((r) => r.name), ['Vault-Writer'])
  assert.deepEqual(filterSkills(ROWS, { query: 'vault/ssot' }).map((r) => r.name), ['zebra'])
})

test('chinese query needs no word segmentation', () => {
  assert.equal(filterSkills(ROWS, { query: '技能' }).length, 0, 'no row carries that word')
  assert.deepEqual(filterSkills([{ name: '技能港湾', source: 'custom' }], { query: '港湾' }).map((r) => r.name), ['技能港湾'])
})

test('whitespace splits the query into AND terms', () => {
  assert.deepEqual(filterSkills(ROWS, { query: 'mcp 桥' }).map((r) => r.name), ['mcp-bridge'])
  assert.equal(filterSkills(ROWS, { query: 'mcp 港湾' }).length, 0, 'every term must hit somewhere')
  assert.equal(filterSkills(ROWS, { query: 'mcp\t桥' }).length, 1)
})

test('source and state are exact-match filters and combine with the query', () => {
  assert.deepEqual(filterSkills(ROWS, { source: 'project-dsh' }).map((r) => r.name), ['mcp-bridge', 'audit'])
  assert.deepEqual(filterSkills(ROWS, { state: 'linked' }).map((r) => r.name), ['Vault-Writer'])
  assert.deepEqual(filterSkills(ROWS, { source: 'project-dsh', state: 'editable', query: 'audit' }).map((r) => r.name), ['audit'])
  assert.equal(filterSkills(ROWS, { source: 'nope' }).length, 0)
})

test('a malformed row is skipped instead of throwing through the whole table', () => {
  const list = [null, undefined, 'nope', { name: 'ok' }, {}]
  assert.deepEqual(filterSkills(list).map((r) => r.name), ['ok', undefined])
  assert.deepEqual(filterSkills(list, { query: 'ok' }).map((r) => r.name), ['ok'])
})

test('sorting by name is stable and locale-aware enough for mixed case', () => {
  const names = sortSkills(ROWS, 'name').map((r) => r.name)
  assert.deepEqual(names, ['audit', 'mcp-bridge', 'Vault-Writer', 'zebra'])
  assert.deepEqual(ROWS.map((r) => r.name), ['mcp-bridge', 'Vault-Writer', 'audit', 'zebra'], 'the input array is not reordered in place')
  assert.deepEqual(sortSkills(ROWS, 'name', 'desc').map((r) => r.name), ['zebra', 'Vault-Writer', 'mcp-bridge', 'audit'])
})

test('sorting by size follows announcementChars, missing values count as 0', () => {
  assert.deepEqual(sortSkills(ROWS, 'size').map((r) => r.name), ['audit', 'mcp-bridge', 'zebra', 'Vault-Writer'])
  assert.deepEqual(sortSkills(ROWS, 'size', 'desc').map((r) => r.name), ['Vault-Writer', 'zebra', 'mcp-bridge', 'audit'])
  assert.equal(sortSkills([{ name: 'a' }, { name: 'b', announcementChars: 'x' }], 'size').length, 2)
})

test('sorting by updated understands both epoch numbers and ISO strings', () => {
  assert.deepEqual(sortSkills(ROWS, 'updated').map((r) => r.name), ['Vault-Writer', 'audit', 'mcp-bridge', 'zebra'])
  const mixed = [{ name: 'old', updatedAt: 1 }, { name: 'iso', updatedAt: '2023-11-14T22:13:20.000Z' }]
  assert.deepEqual(sortSkills(mixed, 'updated').map((r) => r.name), ['old', 'iso'])
})

test('an unknown sort key falls back to name instead of building a comparator from user input', () => {
  assert.deepEqual(SORT_KEYS, ['name', 'size', 'updated'])
  assert.equal(DEFAULT_SORT, 'name')
  assert.deepEqual(sortSkills(ROWS, 'DROP TABLE').map((r) => r.name), sortSkills(ROWS, 'name').map((r) => r.name))
  assert.deepEqual(sortSkills(undefined).length, 0)
})

test('selectSkills composes filter+sort in one call', () => {
  assert.deepEqual(selectSkills(ROWS, { source: 'project-dsh' }, 'size', 'desc').map((r) => r.name), ['mcp-bridge', 'audit'])
  assert.deepEqual(selectSkills(ROWS, { query: 'vault' }, 'name').map((r) => r.name), ['Vault-Writer', 'zebra'])
})
