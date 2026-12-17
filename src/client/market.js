/**
 * 面板「市场」区（`0.9.0-rc.0` 只读浏览，`rc.1` 接安装，`rc.2` 接更新/卸载/长任务）。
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
import { SKIN_MARKET, categoryChips, injectSkinMarketStyles, letterOf, renderCategoryRow, renderMarketHeader, sortEntries } from './visual/skin-market.js'

export function createMarketSection(options = {}) {
  const api = options.api
  const t = options.t || {}
  const doc = options.document ?? (typeof document !== 'undefined' ? document : null)
  injectSkinMarketStyles(doc)
  /** 进度的轮询间隔：真实环境 400ms 够跟手；单测传 0 免等。 */
  const pollMs = Number.isFinite(options.pollMs) ? options.pollMs : 400

  const state = {
    loading: false,
    query: '',
    source: '',
    entries: [],
    sources: [],
    // 源台账（/market/sources，零网络）：目录请求还在路上时先把下拉框填上
    sourceList: [],
    deferred: [],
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
    // 台账 / 更新 / 长任务（rc.2）
    installs: [],
    installsLoading: false,
    installsError: null,
    updates: {},
    updating: false,
    armedUninstall: null,
    job: null,
    sortKey: '',
    direction: 'asc',
  }

  const node = mk('div', { className: 'dshh-market ' + SKIN_MARKET.root })
  const toolbar = mk('div', { className: 'dshh-toolbar' })
  const header = renderMarketHeader(doc, {
    count: 0,
    sortKey: 'name',
    direction: 'asc',
    onSort: (key, direction) => { state.sortKey = key; state.direction = direction; renderList() },
  })
  const chipBox = mk('div', { className: 'dshh_v2_market_chip_box' })
  const previewBox = mk('div', { className: 'dshh-mkt-preview-wrap' })
  const listBox = mk('div', { className: 'dshh-market-list' })
  const installsBox = mk('div', { className: 'dshh-market-installs' })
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
  // 选源即重拉：服务端对「选定单源」不受首屏预算限制，这一枪才会去扫那个源
  sourceSel.addEventListener('change', () => load())
  const refreshBtn = mk('button', { className: 'dshh-btn', text: t.marketRefresh || 'refresh' })
  refreshBtn.addEventListener('click', () => load({ refresh: true }))

  const updateBtn = mk('button', { className: 'dshh-btn', text: t.marketCheckUpdates || 'updates' })
  updateBtn.addEventListener('click', () => checkUpdates())

  const statusLine = mk('div', { className: 'dshh-market-status' })

  toolbar.append(search, sourceSel, refreshBtn, updateBtn)
  node.append(toolbar, header, chipBox, statusLine, previewBox, listBox, installsBox, detailBox)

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

  /** 下拉选项的可见文本：标签 + 内置标记 + 失败/待扫后缀。 */
  function optionLabel(item) {
    const label = item.label ?? `${item.owner ?? ''}/${item.repo ?? ''}`
    const marks = []
    if (item.builtin === true) marks.push(t.marketBuiltin || 'builtin')
    if (item.deferred === true) marks.push(t.marketDeferred || 'queued')
    if (item.hit === false && item.error) marks.push(item.error)
    return marks.length > 0 ? `${label} (${marks.join(' · ')})` : label
  }

  function renderToolbar() {
    // 目录结果优先（它带 hit/error 状态）；没回来时退到源台账 —— 空下拉在真机上被读成「没有源」
    const items = state.sources.length > 0 ? state.sources : state.sourceList
    sourceSel.replaceChildren(
      mk('option', { value: '', text: t.marketSourceAll || '*' }),
      ...items.map(item => mk('option', { value: item.id, text: optionLabel(item) })),
    )
    sourceSel.value = state.source
  }

  function renderStatus() {
    const countNode = header.children?.[0]
    if (countNode) countNode.textContent = String(state.entries.length)
    if (chipBox && typeof chipBox.replaceChildren === 'function') {
      chipBox.replaceChildren(renderCategoryRow(doc, {
        chips: categoryChips(state.entries),
        total: state.entries.length,
        active: state.source === '' ? 'all' : state.source,
        onPick: (key) => { sourceSel.value = key === 'all' ? '' : key; void load() },
      }))
    }
    const hits = state.sources.filter(x => x.hit)
    const oldest = hits.length > 0 ? Math.max(...hits.map(x => x.cacheAgeMs || 0)) : 0
    const parts = [`${t.marketEntries || 'entries'}: ${state.entries.length}`]
    if (state.sources.length > 0) parts.push(`${t.marketSource || 'source'}: ${state.sources.length}`)
    if (hits.length > 0) parts.push(`${t.marketCacheAge || 'cache'}: ${ageLabel(oldest)}`)
    // 首屏只扫了前几个源：不说这一句，余下的源在界面上就是「凭空缺席」
    if (state.deferred.length > 0) parts.push(`${t.marketDeferred || 'queued'}: ${state.deferred.length}`)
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

    const ordered = state.sortKey === '' ? state.entries : sortEntries(state.entries, state.sortKey, state.direction)
    const rows = ordered.map(entry => {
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

      const row = mk('div', { className: 'dshh-market-row', 'data-letter': letterOf(entry) }, [
        mk('div', { className: 'dshh-market-name' }, [
          mk('strong', { text: entry.displayName || entry.name }),
          mk('span', { className: 'dshh-dup-meta', text: ` ${entry.name} @ ${entry.sourceLabel}` }),
        ]),
        mk('div', { className: 'dshh-market-badges' }, badges),
        mk('div', { className: 'dshh-market-desc', text: entry.description || '' }),
        mk('button', {
          className: 'dshh-btn',
          text: t.marketDetails || 'details',
          onClick: () => openDetail(entry),
        }),
        (doc ?? (typeof document !== 'undefined' ? document : null))?.createTextNode?.(' ') ?? mk('span', { text: ' ' }),
        mk('button', {
          // 预览零写盘：点了只会出卡片，不会静静装东西
          className: 'dshh-btn dshh-btn-primary',
          text: t.marketPreview || 'preview',
          // 台账命中的条目先锁住：同名重装必定 409，而「更新」是 rc.2 的事
          disabled: Boolean(entry.installed) || state.previewLoading === true,
          title: entry.installed ? (t.marketInstallSoon || '') : '',
          onClick: () => openPreview(entry),
        }),
        mk('div', { className: SKIN_MARKET.progress }, [
          mk('div', { className: SKIN_MARKET.bar, 'data-role': 'progress-bar', style: 'width:0%' }),
        ]),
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
      onClick: () => applyInstall(),
    })
    // 进度的真相只有 job 表知道：把 stage 与 done/total 原样上桌，不编百分比
    const prog = state.job?.progress ?? {}
    const jobLine = state.job !== null
      ? mk('div', { className: 'dshh-market-desc', text: `${t.marketJobRunning || 'running'} · ${state.job.stage ?? ''} ${prog.done ?? 0}/${prog.total ?? 0}` })
      : mk('span', {})
    const cancelBtn = state.applying === true && state.job !== null
      ? mk('button', { className: 'dshh-btn', text: t.marketJobCancel || 'cancel job', onClick: () => cancelJob() })
      : null
    const actions = mk('div', { className: 'dshh-mkt-actions' }, [
      confirmBtn,
      cancelBtn,
      mk('button', { className: 'dshh-btn', text: t.marketConfirmNo || 'cancel', onClick: () => closePreview(), disabled: state.applying ? 'disabled' : undefined }),
      state.message !== null ? mk('span', { className: 'dshh-drop-msg', text: state.message }) : mk('span', {}),
    ])

    previewBox.replaceChildren(mk('div', { className: 'dshh-mkt-preview' }, [head, renamed, files, warns, jobLine, actions]))
  }

  function closePreview() {
    state.preview = null
    state.armed = false
    renderPreview()
  }

  /**
   * 落盘。warn 档未上膛时第一次点击只置 `armed`（自绘二次确认），不发请求。
   * rc.2 起走异步：拿 `jobId` 后轮询进度，卡片挂在上面直到任务收尾（期间可取消）。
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
    state.message = null
    renderPreview()
    let done = false
    try {
      const out = await api.marketInstallApply({ previewToken: pv.previewToken, confirm: pv.needsConfirm === true, async: true })
      if (out?.jobId === undefined) throw new Error(out?.error ?? 'apply-failed')
      const job = await pollJob(out.jobId)
      if (job.state === 'done') {
        done = true
        state.message = t.marketInstallDone || 'done'
      } else if (job.state === 'canceled') {
        state.message = t.marketJobCanceled || 'canceled'
      } else {
        state.message = job.reason ?? job.message ?? 'failed'
      }
    } catch (error) {
      // 409 preview-stale 等：保留卡片让用户看见被拒原因，只重置上膛
      state.message = error?.message ?? String(error)
      state.armed = false
    }
    state.applying = false
    state.job = null
    if (done) {
      state.preview = null
      state.armed = false
      renderPreview()
      // 装完重拉目录：台账合并出的 `installed` 彽章靠这一次刷新体现
      await load()
    } else {
      renderPreview()
      renderList()
      await loadInstalls()
    }
  }
  
  /** 轮询长任务进度；终态前每 `pollMs`（默认 400ms）重画一次进度行（不起常驻定时器，跟着这次安装走）。 */
  async function pollJob(id, limit = 300) {
    for (let i = 0; i < limit; i += 1) {
      const got = await api.marketJob(id)
      const job = got?.job ?? null
      state.job = job
      renderPreview()
      if (job === null) throw new Error('job-not-found')
      if (job.state !== 'running') return job
      await new Promise(resolve => setTimeout(resolve, pollMs))
    }
    return state.job ?? { state: 'running' }
  }
  
  async function cancelJob() {
    const job = state.job
    if (job === null || job.id === undefined) return
    try {
      await api.marketJobCancel(job.id)
      state.message = t.marketJobCanceled || 'canceled'
    } catch (error) {
      state.message = error?.message ?? String(error)
    }
    renderPreview()
  }
  
  // ---------------------------------------------------------------- 台账区（rc.2）
  async function loadInstalls() {
    state.installsLoading = true
    state.installsError = null
    renderInstalls()
    try {
      const got = await api.marketInstalls()
      state.installs = got?.installs ?? []
    } catch (error) {
      state.installs = []
      state.installsError = error?.message ?? String(error)
    }
    state.installsLoading = false
    renderInstalls()
  }
  
  async function checkUpdates() {
    state.updating = true
    updateBtn.textContent = t.marketUpdating || 'checking…'
    updateBtn.setAttribute('disabled', 'true')
    renderInstalls()
    try {
      const got = await api.marketUpdateCheck({})
      const map = {}
      for (const item of got?.items ?? []) map[String(item.name).toLowerCase()] = item
      state.updates = map
      state.message = null
    } catch (error) {
      state.message = error?.message ?? String(error)
    }
    state.updating = false
    updateBtn.textContent = t.marketCheckUpdates || 'updates'
    updateBtn.removeAttribute('disabled')
    renderInstalls()
  }
  
  function renderInstalls() {
    const head = mk('div', { className: 'dshh-dup-heading', text: t.marketInstalledTitle || 'installed' })
    if (state.installsLoading) {
      installsBox.replaceChildren(head, mk('div', { className: 'dshh-empty', text: t.loading || '…' }))
      return
    }
    if (state.installsError !== null) {
      installsBox.replaceChildren(head, mk('div', { className: 'dshh-empty', text: state.installsError }))
      return
    }
    if (state.installs.length === 0) {
      installsBox.replaceChildren(head, mk('div', { className: 'dshh-empty', text: t.marketNoInstalls || '—' }))
      return
    }
  
    const rows = state.installs.map(record => {
      const name = String(record.name ?? '')
      const shown = record.displayName || name
      const upd = state.updates[name.toLowerCase()]
      const badges = [mk('span', { className: 'dshh-state', text: record.mode ?? 'copy' })]
      if (record.orphan === true) badges.push(mk('span', { className: 'dshh-state dshh-state-fail', text: 'orphan' }))
      if ((record.modifiedCount ?? 0) > 0) badges.push(mk('span', { className: 'dshh-state dshh-state-warn', text: `edited:${record.modifiedCount}` }))
      if (upd?.stale === true) badges.push(mk('span', { className: 'dshh-state dshh-state-warn', text: `${t.marketStaleTo || 'update'} → ${String(upd.latestSha ?? '').slice(0, 8)}` }))
      else if (upd !== undefined && upd.stale === false) badges.push(mk('span', { className: 'dshh-state dshh-state-ok', text: 'latest' }))
      else if (upd?.error !== undefined) badges.push(mk('span', { className: 'dshh-state dshh-state-unknown', text: upd.error }))
  
      const armed = state.armedUninstall === name
      const actions = mk('div', { className: 'dshh-mkt-actions' }, [
        mk('button', {
          className: `dshh-btn ${armed ? 'dshh-btn-primary' : ''}`.trim(),
          // 上膛态必须说「确认卸载」：复用 marketConfirmYes（「确认安装」）会把一个删除动作
          // 标成安装，真机 GUI 才看出来（单测当初恰好把这句钉进了断言）
          text: armed ? (t.marketUninstallYes || 'confirm removal') : (t.marketUninstall || 'uninstall'),
          title: armed ? (t.marketUninstallArm || '') : '',
          onClick: () => uninstallOne(record),
        }),
        state.message !== null && armed === false ? mk('span', { className: 'dshh-drop-msg', text: state.message }) : mk('span', {}),
      ])
  
      return mk('div', { className: 'dshh-market-row' }, [
        mk('div', { className: 'dshh-market-name' }, [
          mk('strong', { text: shown }),
          // 台账里 displayName 常常就等于 name（仓库目录名即技能名），重复显示会读成
          // 「algorithmic-art algorithmic-art @ …」；同名时只留一份
          mk('span', { className: 'dshh-dup-meta', text: ' ' + [shown === name ? null : name, `@ ${record.sourceLabel || record.sourceId || ''}`, `· ${record.targetRoot ?? ''}`].filter(x => x !== null).join(' ') }),
        ]),
        mk('div', { className: 'dshh-market-badges' }, badges),
        actions,
      ])
    })
    installsBox.replaceChildren(head, ...rows)
  }
  
  /** 卸载同样两步（默认不 force：被改过的文件后端会自己留着）。 */
  async function uninstallOne(record) {
    const name = String(record.name ?? '')
    if (state.armedUninstall !== name) {
      state.armedUninstall = name
      renderInstalls()
      return
    }
    state.armedUninstall = null
    try {
      const out = await api.marketUninstall({ name, sourceId: record.sourceId })
      state.message = out?.kept?.length > 0
        ? `${t.marketUninstallKept || 'kept'}: ${out.kept.join(', ')}`
        : (t.marketUninstallDone || 'removed')
      if (out?.ledgerRemoved !== true && out?.kept?.length > 0) state.armedUninstall = null
    } catch (error) {
      state.message = error?.message ?? String(error)
    }
    await loadInstalls()
    await load()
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

  /**
   * 源台账（本地读盘）。失败不报错：目录回来后会覆盖下拉内容，这一枪只是让界面别空着。
   */
  async function loadSources() {
    try {
      const got = await api.marketSources()
      state.sourceList = got?.sources ?? []
      if (state.sources.length === 0) renderToolbar()
    } catch {
      /* ignore */
    }
  }

  /**
   * 拉一次目录。**必须回布尔**：调用方（panel）靠它决定「首次进入才拉」这道闸门
   * 能不能关——本函数自己吞异常从不抛，若只回 undefined 就等于永远算成功。
   */
  async function load(opts = {}) {
    state.loading = true
    state.error = null
    state.query = search.value || ''
    state.source = sourceSel.value || ''
    renderList()
    void loadSources()
    try {
      const got = await api.marketCatalog({ q: state.query, source: state.source, refresh: opts.refresh === true })
      state.entries = got.entries ?? []
      state.sources = got.sources ?? []
      state.deferred = got.deferred ?? []
      state.rejected = got.rejected ?? []
      state.takenAt = got.takenAt ?? 0
      state.loading = false
      renderToolbar()
      renderStatus()
      renderList()
      renderDetail()
      // 台账区跟着目录走（卸载后两边必须一致，不单独加刷新钮）
      await loadInstalls()
      return true
    } catch (error) {
      state.loading = false
      state.error = error.message
      renderList()
      return false
    }
  }

  return { node, load, state, loadInstalls, checkUpdates }
}
