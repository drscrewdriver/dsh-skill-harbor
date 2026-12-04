/**
 * 本地目录收集 —— 把 A 形态（拖入/粘贴的本地目录）收成与 `extractTextFiles` 同形的
 * `{ name, content }[]`，好让它复用 `/import` 之后的审计 / 落点 / 写盘链路（rc.1）。
 *
 * 与 ZIP 通路共用 `IMPORT_LIMITS`：条目数 / 单文件字节 / 总字节 三道上限一致，
 * 否则两条导入通路的拒收标准会分叉。符号链接**跳过而非跟随**（防穿越），
 * 隐藏项（`.` 前缀）与 `node_modules` 不计入。
 *
 * 路径以「目标目录的父目录」为基准输出，因此顶层文件夹名会进入相对路径
 * （`<folder>/SKILL.md`），交给 `skillsFromFiles` 推出技能名。
 */
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

import { IMPORT_LIMITS, ZipError } from '../market/zip.js'

const posixify = (p) => p.split(sep).join('/')

/**
 * 递归收集一个目录下的普通文本文件。
 * @param {string} dir 目标目录（视作一个技能容器或单个技能目录）
 * @param {{entries:number, skillBytes:number, totalBytes:number}} [limits]
 * @returns {{files:Array<{name:string,content:string}>, skippedSymlinks:number, totalBytes:number}}
 */
export function collectDirectory(dir, limits = IMPORT_LIMITS) {
  if (typeof dir !== 'string' || dir === '') {
    throw new ZipError('path-required', '需要提供本地目录路径')
  }
  const root = resolve(dir)
  const parent = dirname(root)

  let entries = 0
  let totalBytes = 0
  let skippedSymlinks = 0
  const files = []

  const walk = (current) => {
    let dirents
    try {
      dirents = readdirSync(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of dirents) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue
      const abs = join(current, e.name)
      let st
      try {
        st = lstatSync(abs)
      } catch {
        continue
      }
      if (st.isSymbolicLink()) {
        skippedSymlinks += 1
        continue
      }
      if (st.isDirectory()) {
        walk(abs)
        continue
      }
      if (!st.isFile()) continue

      entries += 1
      if (entries > limits.entries) {
        throw new ZipError('too-many-entries', `目录条目数超过上限 ${limits.entries}`)
      }
      if (st.size > limits.skillBytes) {
        throw new ZipError('skill-too-large', `单文件 ${e.name} ${st.size}B 超过上限 ${limits.skillBytes}B`)
      }
      if (totalBytes + st.size > limits.totalBytes) {
        throw new ZipError('total-too-large', `解压总量超过上限 ${limits.totalBytes}B`)
      }
      totalBytes += st.size

      let content
      try {
        content = readFileSync(abs, 'utf8')
      } catch {
        continue // 读不动的文件跳过（不阻断整批）
      }
      files.push({ name: posixify(relative(parent, abs)), content })
    }
  }

  walk(root)
  return { files, skippedSymlinks, totalBytes }
}
