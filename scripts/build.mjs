// Dependency-free skeleton build: copy the JS halves into lib/.
import { mkdirSync, copyFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const lib = join(root, 'lib')
rmSync(lib, { recursive: true, force: true })
mkdirSync(lib, { recursive: true })
for (const name of ['index.js', 'client.js']) {
  copyFileSync(join(root, 'src', name), join(lib, name))
  console.log(`built lib/${name}`)
}
