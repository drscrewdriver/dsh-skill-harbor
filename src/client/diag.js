/**
 * 向 host 落盘一条诊断记录。
 *
 * 宿主只在**崩溃时**才抓 renderer console（正常运行时 console.info/warn 无处可查），
 * 所以 client 侧「slot 到底注册没有」「panel 到底挂上没有」只能靠这条通道自证。
 * 任何失败都被吞掉：诊断绝不能影响主功能。
 */
export function report(stage, detail) {
  try {
    const url = new URL('dsh-skill-harbor/api/diag', document.baseURI).href
    let boot = null
    try {
      const b = typeof window !== 'undefined' ? window.__DSH_BOOT__ : undefined
      if (b !== null && typeof b === 'object') {
        // 真实 boot 图是 {rev, release, entries, batches}（rc.2 诊断已确认），
        // 不是 modules/plugins。这里如实读 entries。
        const rows = Array.isArray(b.entries) ? b.entries : []
        boot = {
          keys: Object.keys(b).slice(0, 20),
          entryCount: rows.length,
          hasSelf: rows.some(r => r?.id === 'dsh-skill-harbor'),
          selfRow: rows.find(r => r?.id === 'dsh-skill-harbor') ?? null,
          selfInject: rows.find(r => r?.id === 'dsh-skill-harbor')?.inject ?? null,
        }
      }
    } catch {
      boot = 'probe-failed'
    }
    const payload = JSON.stringify({
      stage,
      hasSlots: detail?.hasSlots,
      inject: detail?.inject,
      error: detail?.error,
      extra: detail?.extra,
      boot,
    })
    // 写方法必须带自定义头（与 host 侧 CSRF 闸对齐）
    void fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-dsh-skill-harbor': '1' },
      credentials: 'same-origin',
      body: payload,
    }).catch(() => {})
  } catch {
    /* 诊断失败不抛 */
  }
}
