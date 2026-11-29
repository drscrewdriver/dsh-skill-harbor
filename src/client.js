/**
 * dsh-skill-harbor — client half（Phase 1 只占位，面板在 Phase 2 落地）。
 *
 * 注册 id **必须**等于 npm 包名，否则 DSH 静默忽略整个客户端半。
 */
const id = 'dsh-skill-harbor'

function factory() {
  return {
    id,
    // Phase 2 会在这里注册 slots / 面板 / 设置卡片
  }
}

if (typeof window !== 'undefined' && window.__ModuleLoader__?.load) {
  window.__ModuleLoader__.load({ id, factory })
}

export { id, factory }
