/**
 * 面板「市场」区（`0.9.0-rc.0` 骨架：只读浏览）。
 *
 * 与 dropzone 同属 panel 的子组件，规矩一样：
 * - **无顶层 import**（`scripts/build-client.mjs` 按拓扑内联进同一个 IIFE）；
 * - 顶层标识符全部 `mkt` 前缀，避开重复标识符闸（0.7.0-rc.3 栽过一次：`el`/`esc` 与 panel 撞名）；
 * - 原生 DOM + `--dsw-alias-*` 令牌（硬编码色值在深色/半透明皮肤下必花）。
 *
 * rc.0 只做「浏览 + 看详情」：条目上的安装按钮在 rc.1 接 `/market/install-preview` 时才出现，
 * 现在给的是 disabled 占位，避免「按钮在但点了没接口」的假面（dsh-plugin-dev 判定语义纪律）。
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
  }

  const node = mk('div', { className: 'dshh-market' })
  const toolbar = mk('div', { className: 'dshh-toolbar' })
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
  node.append(toolbar, statusLine, listBox, detailBox)

  function mk(tag, props = {}, children = []) {
    const elx = doc.createElement(tag)
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null) continue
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
          className: 'dshh-btn',
          text: t.marketInstall || 'install',
          disabled: true,
          title: t.marketInstallSoon || '',
        }),
      ])
      return row
    })
    listBox.replaceChildren(...rows)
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
