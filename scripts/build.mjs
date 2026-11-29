// Dependency-free skeleton build: copy the JS sources into lib/ (preserving tree).
import { mkdirSync, readdirSync, copyFileSync, statSync, rmSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const src = join(root, 'src')
const lib = join(root, 'lib')

rmSync(lib, { recursive: true, force: true })
mkdirSync(lib, { recursive: true })

let count = 0
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(abs)
      continue
    }
    if (!entry.name.endsWith('.js')) continue
    const rel = relative(src, abs)
    const out = join(lib, rel)
    mkdirSync(dirname(out), { recursive: true })
    copyFileSync(abs, out)
    count += 1
  }
}

walk(src)
console.log(`built ${count} file(s) into lib/`)
