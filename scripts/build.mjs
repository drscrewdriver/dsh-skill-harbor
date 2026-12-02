// Dependency-free skeleton build: copy the JS sources into lib/ (preserving tree).
import { mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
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
    // 统一烘成 LF：CI（Linux）检出即 LF，Windows 本地检出是 CRLF ——
    // 不归一化会让 `git diff --exit-code -- lib` 在 release 门禁里全量假红（0.5.3-rc.1 实例）。
    writeFileSync(out, readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'), 'utf8')
    count += 1
  }
}

walk(src)
console.log(`built ${count} file(s) into lib/`)
