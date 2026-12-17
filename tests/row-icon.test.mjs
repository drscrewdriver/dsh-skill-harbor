import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HarborRowIcon, HarborSettingsIcon } from '../src/client/row-icon.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

test('row icon follows the host size and currentColor, active state does not recolour it', () => {
  const icon = HarborRowIcon({ size: 18, active: true })
  assert.equal(icon.type, 'span')
  assert.equal(icon.props.style.color, undefined, 'the row icon must inherit the row text colour')
  const svg = icon.props.children[0]
  assert.equal(svg.type, 'svg')
  assert.equal(svg.props.width, 18)
  assert.equal(svg.props.height, 18)
  assert.equal(svg.props.viewBox, '0 0 24 24')
  assert.equal(svg.props['aria-hidden'], 'true')
  assert.equal(svg.props.children[0].props.fill, 'currentColor')
})

test('settings icon keeps the accent on the active state and defaults to size 16', () => {
  const active = HarborSettingsIcon({ active: true })
  assert.equal(active.props.style.color, 'var(--dshh-accent)')
  assert.equal(active.props.children[0].props.width, 16)
  assert.equal(HarborSettingsIcon({ active: false }).props.style.color, undefined)
})

test('mount.js no longer owns the glyph; the built bundle inlines row-icon.js', () => {
  const mount = readFileSync(join(ROOT, 'src', 'client', 'mount.js'), 'utf8')
  assert.ok(!mount.includes('function HarborRowIcon'), 'the glyph belongs to row-icon.js, not mount.js')
  const bundle = readFileSync(join(ROOT, 'lib', 'client.js'), 'utf8')
  assert.ok(bundle.includes('src/client/row-icon.js'), 'build-client must inline the new module')
})
