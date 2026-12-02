/**
 * 宿主共享模块表里的 React 单点。
 *
 * 每个内联模块都直接 `require('react')` 会产生多个同名 `const React`，
 * 内联后同处一个 IIFE 作用域 → 重复声明 SyntaxError。所以只在这里取一次，
 * 其余模块从本模块 import。
 *
 * 不得写进 `dsh.client.external`：`react` 是宿主共享模块表的静态项，
 * 声明成 external 会被判「自答自身依赖」而抛错（system.ts:563-575）。
 */
import React from 'react'

export { React }
