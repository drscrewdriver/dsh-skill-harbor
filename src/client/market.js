/**
 * 面板「市场」区（`0.9.0-rc.0` 只读浏览，`0.9.0-rc.1` 接安装）。
 *
 * 与 dropzone 同属 panel 的子组件，规矩一样：
 * - **无顶层 import**（`scripts/build-client.mjs` 按拓扑内联进同一个 IIFE）；
 * - 顶层只导出 `createMarketSection`，其余标识符全部 `mkt` 前缀，避开重复标识符闸（0.7.0-rc.3 栽过一次：`el`/`esc` 与 panel 撞名）；
 * - 原生 DOM + `--dsw-alias-*` 令牌（硬编码色值在深色/半透明皮肤下必花）。
 *
 * 安装走两段式（与后端一致）：先 `/market/install-preview` 拿零写盘的判定 + token，
 * 卡片上把「写哪些文件 / 落到哪个根 / 审计结论 / 警告」给用户看清，再 `/market/install-apply`。
 * warn 档需二次确认：**自绘两步按钮**（第一次点击只上膛），不用 `window.confirm`——宿主 webview 里
 * 原生弹窗要么被屏蔽要么阻塞整个 UI，且拿不到多语文案。
 */
export function createMarketSection(options = {}) {
  const api = options.api
  const t = options.t || {}
  const doc = options.document ?? (typeof document !== 'undefined' ? document : null)

  const state = {
    loading: false,
    query: '',
    source: '',
    entries: [],
    sources: [],
    rejected: [],
    error: null,
    takenAt: 0,
    detail: null,
    detailLoading: false,
    // 安装预览（rc.1）：同一时刻只挂一张卡，避免 token 与条目错位
    preview: null,
    previewLoading: false,
    armed: false,
    applying: false,
    message: null,
  }

  const node = mk('div', { className: 'dshh-market' })
  const toolbar = mk('div', { className: 'dshh-toolbar' })
  const previewBox = mk('div', { className: 'dshh-mkt-preview-wrap' })
  const listBox = mk('div', { className: 'dshh-market-list' })
  const detailBox = mk('div', { className: 'dshh-market-detail' })

  const search = mk('input', {
    type: 'search',
    className: 'dshh-input',
    placeholder: t.marketSearch || 'search',
    value: state.query,
  })
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter') void load()
  })

  const sourceSel = mk('select', { className: 'dshh-select' })
  const refreshBtn = mk('button', { className: 'dshh-btn', text: t.marketRefresh || 'refresh' })
  refreshBtn.addEventListener('click', () => void load({ refresh: true }))

  const statusLine = mk('div', { className: 'dshh-market-status' })

  toolbar.append(search, sourceSel, refreshBtn)
  node.append(toolbar, statusLine, previewBox, listBox, detailBox)

  function mk(tag, props = {}, children = []) {
    const elx = doc.createElement(tag)
    for (const [key, value] of Object.entries(props)) {
      // `false` 也得跳：`disabled="false"` 在 HTML 里依然是禁用态
      if (value === undefined || value === null || value === false) continue
      if (key === 'text') elx.textContent = String(value)
      else if (key === 'className') elx.className = value
      else if (key === 'onClick') elx.addEventListener('click', value)
      else elx.setAttribute(key, value)
    }
    for (const kid of children) {
      if (kid === null || kid === undefined) continue
      elx.append(kid)
    }
    return elx
  }

  /** 缓存年龄 → 人类可读（分钟/小时/天，不追求精确）。 */
  function ageLabel(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '0'
    const mins = Math.floor(ms / 60000)
    if (mins < 60) return `${mins}m`
    const hours = Math.floor(mins / 60)
    if (hours < 48) return `${hours}h`
    return `${Math.floor(hours / 24)}d`
  }

  function verdictClass(verdict) {
    return verdict === 'fail' ? 'fail' : verdict === 'warn' ? 'warn' : verdict === 'unknown' ? 'unknown' : 'ok'
  }

  function renderToolbar() {
    sourceSel.replaceChildren(
      mk('option', { value: '', text: t.marketSourceAll || '*' }),
      ...state.sources.map(item => mk('option', {
        value: item.id,
        text: `${item.label}${item.hit === false && item.error ? ` (${item.error})` : ''}`,
      })),
    )
    sourceSel.value = state.source
  }

  function renderStatus() {
    const hits = state.sources.filter(x => x.hit)
    const oldest = hits.length > 0 ? Math.max(...hits.map(x => x.cacheAgeMs || 0)) : 0
    const parts = [`${t.marketEntries || 'entries'}: ${state.entries.length}`]
    if (state.sources.length > 0) parts.push(`${t.marketSource || 'source'}: ${state.sources.length}`)
    if (hits.length > 0) parts.push(`${t.marketCacheAge || 'cache'}: ${ageLabel(oldest)}`)
    if (state.rejected.length > 0) parts.push(`rejected: ${state.rejected.length}`)
    statusLine.textContent = parts.join(' · ')
  }

  function renderList() {
    if (state.loading) {
      listBox.replaceChildren(mk('div', { className: 'dshh-empty', text: t.loading || '…' }))
      return
    }
    if (state.error !== null) {
      listBox.replaceChildren(mk('div', { className: 'dshh-empty', text: state.error }))
      return
    }
    if (state.entries.length === 0) {
      listBox.replaceChildren(mk('div', { className: 'dshh-empty', text: t.marketEmpty || '—' }))
      return
    }

    const rows = state.entries.map(entry => {
      const badges = [
        mk('span', {
          className: `dshh-state dshh-state-${verdictClass(entry.auditVerdict)}`,
          text: entry.auditVerdict,
        }),
      ]
      if (entry.nameValid === false) {
        badges.push(mk('span', { className: 'dshh-state dshh-state-unknown', text: t.marketNameInvalid || 'name!' }))
      }
      if (entry.multiSource > 1) {
        badges.push(mk('span', { className: 'dshh-state', text: `×${entry.multiSource}` }))
      }
      if (typeof entry.bytes === 'number') {
        badges.push(mk('span', { className: 'dshh-state', text: `${Math.ceil(entry.bytes / 1024)}KB` }))
      }

      if (entry.installed && entry.installed.stale !== true) {
        badges.push(mk('span', { className: 'dshh-state dshh-state-ok', text: t.marketInstalled || 'installed' }))
      } else if (entry.installed) {
        badges.push(mk('span', { className: 'dshh-state dshh-state-warn', text: t.marketStale || 'update' }))
      }

      const row = mk('div', { className: 'dshh-market-row' }, [
        mk('div', { className: 'dshh-market-name' }, [
          mk('strong', { text: entry.displayName || entry.name }),
          mk('span', { className: 'dshh-dup-meta', text: ` ${entry.name} @ ${entry.sourceLabel}` }),
        ]),
        mk('div', { className: 'dshh-market-badges' }, badges),
        mk('div', { className: 'dshh-market-desc', text: entry.description || '' }),
        mk('button', {
          className: 'dshh-btn',
          text: t.marketDetails || 'details',
          onClick: () => void openDetail(entry),
        }),
        (doc ?? (typeof document !== 'undefined' ? document : null))?.createTextNode?.(' ') ?? mk('span', { text: ' ' }),
        mk('button', {
          // 预览零写盘：点了只会出卡片，不会静静装东西
          className: 'dshh-btn dshh-btn-primary',
          text: t.marketPreview || 'preview',
          // 台账命中的条目先锁住：同名重装必定 409，而「更新」是 rc.2 的事
          disabled: Boolean(entry.installed) || state.previewLoading === true,
          title: entry.installed ? (t.marketInstallSoon || '') : '',
          onClick: () => void openPreview(entry),
        }),
      ])
      return row
    })
    listBox.replaceChildren(...rows)
  }

  /** 拉预览（不写盘）。失败也卡片化展示，拦掉不说清是假闸。 */
  async function openPreview(entry) {
    state.previewLoading = true
    state.armed = false
    state.message = null
    state.preview = { entry }
    renderPreview()
    try {
      const got = await api.marketInstallPreview({
        sourceId: entry.sourceId,
        name: entry.name,
        targetSource: 'user-dsh',
      })
      state.preview = got
    } catch (error) {
      state.preview = { error: error?.message ?? String(error), entry }
    }
    state.previewLoading = false
    renderPreview()
  }

  function renderPreview() {
    if (state.previewLoading) {
      previewBox.replaceChildren(mk('div', { className: 'dshh-empty', text: t.loading || '…' }))
      return
    }
    const pv = state.preview
    if (pv === null) {
      // 安装完成后的回执行（卡片已收，但不代表刚才那一发没有结果）
      previewBox.replaceChildren(...(state.message === null ? [] : [mk('div', { className: 'dshh-mkt-preview' }, [
        mk('div', { className: 'dshh-drop-msg', text: state.message }),
      ])]))
      return
    }
    if (pv.previewToken === undefined) {
      previewBox.replaceChildren(
        mk('div', { className: 'dshh-mkt-preview' }, [
          mk('div', { className: 'dshh-mkt-preview-head' }, [
            mk('strong', { text: t.marketInstallFail || 'blocked' }),
            mk('span', { className: 'dshh-state dshh-state-fail', text: pv.error || 'unknown' }),
          ]),
          mk('div', { className: 'dshh-market-desc', text: pv.message || '' }),
          mk('div', { className: 'dshh-mkt-actions' }, [
            mk('button', { className: 'dshh-btn', text: t.marketConfirmNo || 'close', onClick: () => closePreview() }),
          ]),
        ]),
      )
      return
    }

    const needsConfirm = pv.needsConfirm === true
    const head = mk('div', { className: 'dshh-mkt-preview-head' }, [
      mk('strong', { text: t.marketPreview || 'preview' }),
      mk('span', { text: pv.entry?.name ?? '' }),
      mk('span', { className: 'dshh-state dshh-state-unknown', text: `${t.marketTargetRoot || 'root'}: ${pv.targetRoot?.source ?? '?'}` }),
      mk('span', { className: `dshh-state dshh-state-${verdictClass(pv.entry?.audit?.verdict)}`, text: pv.entry?.audit?.verdict ?? 'unknown' }),
    ])
    const files = mk('ul', { className: 'dshh-mkt-preview-list' },
      (pv.willWrite ?? []).map(path => mk('li', { text: path })))
    const warns = (pv.warnings ?? []).length > 0
      ? mk('ul', { className: 'dshh-mkt-warns' }, (pv.warnings ?? []).map(w => mk('li', { text: w })))
      : mk('span', {})
    const renamed = pv.entry?.renamed === true
      ? mk('div', { className: 'dshh-market-desc', text: `${pv.entry.name} → ${pv.entry.finalName}` })
      : mk('span', {})

    const confirmBtn = mk('button', {
      className: `dshh-btn ${needsConfirm && !state.armed ? '' : 'dshh-btn-primary'}`.trim(),
      text: state.applying
        ? (t.marketApplying || '…')
        : (needsConfirm && !state.armed ? (t.marketConfirmArm || 'confirm?') : (t.marketConfirmYes || 'install')),
      disabled: state.applying,
      onClick: () => void applyInstall(),
    })
    const actions = mk('div', { className: 'dshh-mkt-actions' }, [
      confirmBtn,
      mk('button', { className: 'dshh-btn', text: t.marketConfirmNo || 'cancel', onClick: () => closePreview(), disabled: state.applying ? 'disabled' : undefined }),
      state.message !== null ? mk('span', { className: 'dshh-drop-msg', text: state.message }) : mk('span', {}),
    ])

    previewBox.replaceChildren(mk('div', { className: 'dshh-mkt-preview' }, [head, renamed, files, warns, actions]))
  }

  function closePreview() {
    state.preview = null
    state.armed = false
    renderPreview()
  }

  /**
   * 落盘。warn 档未上膛时第一次点击只置 `armed`（自绘二次确认），不发请求。
   */
  async function applyInstall() {
    const pv = state.preview
    if (pv === null || pv.previewToken === undefined) return
    if (pv.needsConfirm === true && state.armed !== true) {
      state.armed = true
      renderPreview()
      return
    }
    state.applying = true
    renderPreview()
    let done = false
    try {
      const out = await api.marketInstallApply({ previewToken: pv.previewToken, confirm: pv.needsConfirm === true })
      done = out?.ok === true
      state.message = done ? (t.marketInstallDone || 'done') : (out?.error ?? 'failed')
      if (done) {
        state.preview = null
        state.armed = false
      }
    } catch (error) {
      // 409 preview-stale 等：保留卡片让用户看见被拒原因，只重置上膛
      state.message = error?.message ?? String(error)
      state.armed = false
    }
    state.applying = false
    renderPreview()
    // 装完重拉目录：台账合并出的 `installed` 徽章靠这一次刷新体现
    if (done) void load()
    else renderList()
  }

  async function openDetail(entry) {
    state.detailLoading = true
    renderDetail()
    try {
      const got = await api.marketItem(entry.sourceId, entry.name)
      state.detail = got
      state.error = null
    } catch (error) {
      state.detail = null
      state.error = error.message
    }
    state.detailLoading = false
    renderDetail()
  }

  function renderDetail() {
    if (state.detailLoading) {
      detailBox.replaceChildren(mk('div', { className: 'dshh-empty', text: t.loading || '…' }))
      return
    }
    const detail = state.detail
    if (detail === null || detail.entry === undefined) {
      detailBox.replaceChildren()
      return
    }
    const findings = (detail.audit?.findings ?? []).map(hit =>
      mk('li', { text: `${hit.rule} ${hit.message}` }),
    )
    detailBox.replaceChildren(
      mk('div', { className: 'dshh-dup-heading', text: `${detail.entry.name} · ${detail.entry.sourceLabel}` }),
      mk('pre', { className: 'dshh-market-body', text: detail.content ?? '' }),
      findings.length > 0 ? mk('ul', {}, findings) : mk('span', {}),
    )
  }

  async function load(opts = {}) {
    state.loading = true
    state.error = null
    state.query = search.value || ''
    state.source = sourceSel.value || ''
    renderList()
    try {
      const got = await api.marketCatalog({ q: state.query, source: state.source, refresh: opts.refresh === true })
      state.entries = got.entries ?? []
      state.sources = got.sources ?? []
      state.rejected = got.rejected ?? []
      state.takenAt = got.takenAt ?? 0
      state.loading = false
      renderToolbar()
      renderStatus()
      renderList()
      renderDetail()
    } catch (error) {
      state.loading = false
      state.error = error.message
      renderList()
    }
  }

  return { node, load, state }
}
