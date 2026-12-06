/**
 * 面板「统筹」区（`0.9.0-rc.7`：只读矩阵 + 收编向导）。
 *
 * 补的是 vault-unified 计划里 task_25/26 那块空白——后端 0.8.0-rc.0/rc.1 就有
 * `/vault/matrix` 与 `/vault/adopt/preview|apply|rollback`，但 `src/client` 里
 * 一个调用点都没有，真人只能用 token 打 HTTP。
 *
 * 规矩与 market.js 一致：
 * - **无顶层 import**（`scripts/build-client.mjs` 按拓扑内联进同一个 IIFE）；
 * - 顶层只导出 `createVaultSection`，其余标识符全部 `vlt` 前缀，避开重复标识符闸；
 * - 原生 DOM + `--dsw-alias-*` 令牌（硬编码色值在深色/半透明皮肤下必花）。
 *
 * 未做的部分（如实反映在界面上，不假装能点）：影子开关 `/vault/shadow`、
 * copy 漂移 `drift.js`、影响对照 `/vault/impact`、备份导出（计划 Phase 3–4）
 * —— 矩阵里这几列只能看，按钮一律不给。
 */
export function createVaultSection(options = {}) {
  const api = options.api
  const t = options.t || {}
  const doc = options.document ?? (typeof document !== 'undefined' ? document : null)

  const state = {
    loading: false,
    error: null,
    takenAt: 0,
    ssotPath: '',
    columns: [],
    rows: [],
    summary: null,
    // 勾选的待收编名（null = 全量交给服务端判定）
    only: [],
    policy: 'rank',
    plan: null,
    planLoading: false,
    armed: false,
    applying: false,
    lastRunId: null,
    message: null,
  }

  const node = vltMk('div', { className: 'dshh-vault' }, doc)
  const toolbar = vltMk('div', { className: 'dshh-toolbar' }, doc)
  const statusLine = vltMk('div', { className: 'dshh-market-status' }, doc)
  const tableBox = vltMk('div', { className: 'dshh-vault-matrix' }, doc)
  const planBox = vltMk('div', { className: 'dshh-vault-plan' }, doc)
  const msgLine = vltMk('div', { className: 'dshh-drop-msg' }, doc)

  const policySel = vltMk('select', { className: 'dshh-select' }, doc)
  policySel.append(
    vltMk('option', { value: 'rank', text: t.vaultPolicyRank || 'rank' }, doc),
    vltMk('option', { value: 'rename', text: t.vaultPolicyRename || 'rename' }, doc),
    vltMk('option', { value: 'skip', text: t.vaultPolicySkip || 'skip' }, doc),
  )
  policySel.addEventListener('change', () => {
    state.policy = policySel.value
    // 策略变了旧计划就作废：apply 侧会按 policy 重算，留着卡片只会让人误按
    state.plan = null
    state.armed = false
    renderPlan()
  })

  const refreshBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultRefresh || 'refresh' }, doc)
  refreshBtn.addEventListener('click', () => load())

  const selectAllBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultSelectAll || 'select all' }, doc)
  selectAllBtn.addEventListener('click', () => {
    const names = adoptableNames()
    state.only = state.only.length === names.length ? [] : names.slice()
    // 重画表格即重画勾选态（不去 querySelector 反查：DOM 替身不必支持选择器）
    renderTable()
    state.plan = null
    state.armed = false
    renderPlan()
  })

  const previewBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultPreview || 'preview' }, doc)
  previewBtn.addEventListener('click', () => loadPlan())

  const applyBtn = vltMk('button', { className: 'dshh-btn dshh-btn-primary', text: t.vaultApply || 'apply' }, doc)
  applyBtn.addEventListener('click', () => doApply())

  const rollbackBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultRollback || 'rollback' }, doc)
  rollbackBtn.addEventListener('click', () => doRollback())

  toolbar.append(policySel, refreshBtn, selectAllBtn, vltMk('span', { className: 'dshh-spacer' }, doc), previewBtn, applyBtn, rollbackBtn)
  node.append(toolbar, statusLine, tableBox, planBox, msgLine)

  // 初始态：没有计划就没有可执行动作，两个钮都得锁着（同 rc.6 拖入区的教训——
  // 只在 handler 里静默 return 的钮看上去可点，真机上被读成「功能坏了」）
  applyBtn.disabled = true
  rollbackBtn.disabled = true
  // 计划卡得在构造期就隐掉：renderPlan 只在数据变化时跑，不补这一句则
  // 首次拉到数据前空卡框摆在桌上（hidden 仍为默认 false）
  renderPlan()

  /** 有可收编格的行名（occupied + adoptable 的格）；其余行不给复选框。 */
  function adoptableNames() {
    const out = []
    for (const row of state.rows) {
      if ((row.cells ?? []).some(cell => cell.adoptable === true)) out.push(row.name)
    }
    return out
  }

  function isChecked(name) {
    return state.only.some(n => String(n).toLowerCase() === String(name).toLowerCase())
  }

  /** 拉矩阵。**成功且拿到回包才返 true**（供面板首屏重试判定；同 market.load 口径）。 */
  function load() {
    if (state.loading) return Promise.resolve(false)
    state.loading = true
    state.error = null
    renderStatus()
    renderTable()
    return api.vaultMatrix()
      .then(payload => {
        state.loading = false
        state.takenAt = payload?.takenAt ?? 0
        state.ssotPath = payload?.ssotPath ?? ''
        state.columns = payload?.columns ?? []
        state.rows = payload?.rows ?? []
        state.summary = payload?.summary ?? null
        // 行集变了，勾选里已经不存在的名字要摘掉（收编成功后重扫即自然收敛）
        const alive = new Set(state.rows.map(r => String(r.name).toLowerCase()))
        state.only = state.only.filter(n => alive.has(String(n).toLowerCase()))
        renderStatus()
        renderTable()
        renderPlan()
        return true
      })
      .catch(error => {
        state.loading = false
        state.error = error?.message ?? String(error)
        renderTable()
        return false
      })
  }

  function loadPlan() {
    if (state.planLoading) return Promise.resolve(false)
    state.planLoading = true
    state.armed = false
    renderPlan()
    return api.vaultAdoptPreview({ policy: state.policy, only: state.only.length > 0 ? state.only : [] })
      .then(payload => {
        state.planLoading = false
        state.plan = payload?.plan ?? null
        state.message = null
        renderPlan()
        return true
      })
      .catch(error => {
        state.planLoading = false
        state.message = error?.message ?? String(error)
        renderPlan()
        return false
      })
  }

  /** 自绘两步确认（宿主 webview 里原生 confirm 会被屏蔽或阻塞整棵 UI）。 */
  function doApply() {
    if (state.applying) return Promise.resolve(false)
    if (state.plan?.ok !== true || (state.plan.moves ?? []).length === 0) return Promise.resolve(false)
    if (state.armed !== true) {
      state.armed = true
      renderPlan()
      return Promise.resolve(false)
    }
    state.applying = true
    renderPlan()
    return api.vaultAdoptApply({ policy: state.policy, only: state.only.length > 0 ? state.only : [], confirm: true })
      .then(payload => {
        state.applying = false
        state.armed = false
        const result = payload?.result ?? {}
        state.lastRunId = result.runId ?? null
        const failed = (result.items ?? []).filter(i => i.status !== 'moved' && i.status !== 'ok')
        state.message = result.ok === true
          ? `${t.vaultApplied || 'applied'}：${(result.items ?? []).length} 项`
          : `${result.reason ?? 'item-failed'}（失败 ${failed.length} 项）`
        // 写盘后旧计划就是陈账：留着卡片等于让人能再按一次同一批 moves
        state.plan = null
        // 写盘后矩阵必须重扫，否则界面还画着收编前的旧分布
        return load().then(() => {
          renderPlan()
          return true
        })
      })
      .catch(error => {
        state.applying = false
        state.armed = false
        state.message = error?.message ?? String(error)
        renderPlan()
        return false
      })
  }

  function doRollback() {
    if (state.applying || state.lastRunId === null) return Promise.resolve(false)
    state.applying = true
    renderPlan()
    return api.vaultAdoptRollback(state.lastRunId)
      .then(payload => {
        state.applying = false
        const result = payload?.result ?? {}
        state.message = `${t.vaultRolledBack || 'rolled back'}：${result.restored ?? 0} 项`
        if (result.ok === true) state.lastRunId = null
        return load().then(() => {
          renderPlan()
          return true
        })
      })
      .catch(error => {
        state.applying = false
        state.message = error?.message ?? String(error)
        renderPlan()
        return false
      })
  }

  function renderStatus() {
    const s = state.summary
    const parts = [`${t.vaultSsot || 'SSOT'}: ${state.ssotPath || '—'}`]
    if (s !== null) {
      parts.push(`${t.vaultStateDirect || 'direct'} ${s.direct}`)
      parts.push(`${t.vaultStateShadow || 'shadow'} ${s.linked}`)
      parts.push(`${t.vaultStateMissing || 'missing'} ${s.missing}`)
      parts.push(`${t.vaultStateDangling || 'dangling'} ${s.dangling}`)
      parts.push(`${t.vaultStateOccupied || 'occupied'} ${s.conflict}`)
    }
    parts.push(`${t.vaultAdoptable || 'adoptable'} ${adoptableNames().length}`)
    parts.push(`${t.vaultColumns || 'columns'} ${state.columns.length}`)
    statusLine.textContent = parts.join(' · ')
  }

  function columnLabel(col) {
    const scope = col.scope === 'project'
      ? ` · ${t.vaultScopeProject || 'project'}`
      : col.scope === 'user' ? ` · ${t.vaultScopeUser || 'user'}` : ''
    return `${col.label ?? col.agent}${scope}`
  }

  function stateText(cell) {
    const map = {
      direct: t.vaultStateDirect,
      shadow: t.vaultStateShadow,
      missing: t.vaultStateMissing,
      dangling: t.vaultStateDangling,
      occupied: t.vaultStateOccupied,
    }
    return map[cell] ?? cell
  }

  /**
   * 这一行的**来源**（实体文件在哪）。
   *
   * 不这么干真机上就读不懂：面板宽度和 10 列不成比例，后面的列被横向截掉，
   * 于是一条只存在于千问办公目录的技能看上去是「全列缺失却带个勾选框」，
   * 像坏了而不是「你还没扫到右边」。列在右侧也算不出来，就把答案直接标在行名旁。
   * @returns {Array<{label:string, path:string|null}>}
   */
  function sourceChips(row) {
    if (row.ssot === true) {
      return [{ label: t.vaultSsot || 'SSOT', path: row.ssotReal ?? null }]
    }
    const out = []
    for (const cell of row.cells ?? []) {
      // 只算私有格：共享格的 direct 是「原生读主库」这种读取方式，不是存放位置
      if (cell.kind !== 'private' || cell.state === 'missing') continue
      // 后缀只在分格家给：列头的口径就是 `splitCells ? scope : 'all'`，
      // 拿 cell.scope 本身判会给千问办公这种不分格的家挂上个多余的「用户级」
      const suffix = cell.splitCells !== true
        ? ''
        : cell.scope === 'project' ? ` · ${t.vaultScopeProject || 'project'}` : ` · ${t.vaultScopeUser || 'user'}`
      out.push({
        label: `${cell.label ?? cell.agent}${suffix} · ${stateText(cell.state)}`,
        path: cell.realpath ?? null,
      })
    }
    return out.length > 0 ? out : [{ label: '—', path: null }]
  }

  function renderTable() {
    if (state.loading && state.rows.length === 0) {
      tableBox.replaceChildren(vltMk('div', { className: 'dshh-empty', text: t.vaultLoading || 'loading…' }, doc))
      return
    }
    if (state.error !== null) {
      tableBox.replaceChildren(vltMk('div', { className: 'dshh-empty', text: state.error }, doc))
      return
    }
    if (state.rows.length === 0) {
      tableBox.replaceChildren(vltMk('div', { className: 'dshh-empty', text: t.vaultEmpty || 'no rows' }, doc))
      return
    }

    const head = vltMk('tr', {}, doc)
    head.append(vltMk('th', { text: '' }, doc))
    head.append(vltMk('th', { text: t.vaultColSkill || 'skill' }, doc))
    for (const col of state.columns) {
      head.append(vltMk('th', { className: 'dshh-vault-col', text: `${columnLabel(col)} ${col.tier ?? ''}`.trim() }, doc))
    }

    const adoptableSet = new Set(adoptableNames())
    const body = state.rows.map(row => {
      const tr = vltMk('tr', {}, doc)
      if (adoptableSet.has(row.name)) {
        const td = vltMk('td', {}, doc)
        const box = vltMk('input', { type: 'checkbox', className: 'dshh-vault-check' }, doc)
        box.checked = isChecked(row.name)
        box.addEventListener('change', () => {
          if (box.checked) {
            if (!isChecked(row.name)) state.only.push(row.name)
          } else {
            state.only = state.only.filter(n => String(n).toLowerCase() !== String(row.name).toLowerCase())
          }
          // 勾选变了，上一份计划就是旧的：撤掉并锁住应用钮
          state.plan = null
          state.armed = false
          renderPlan()
        })
        td.append(box)
        tr.append(td)
      } else {
        tr.append(vltMk('td', {}, doc))
      }

      const nameTd = vltMk('td', {}, doc)
      nameTd.append(vltMk('span', { className: 'dshh-vault-name', text: row.name }, doc))
      if (row.ssot !== true) {
        nameTd.append(vltMk('span', { className: 'dshh-vault-tag', text: t.vaultNotInSsot || 'not in SSOT' }, doc))
      }
      // 来源紧跟行名：列被横向截掉时这是唯一能看出「这条从哪来」的地方
      const chips = sourceChips(row)
      nameTd.append(vltMk('span', { className: 'dshh-vault-source-label', text: `${t.vaultSource || 'source'}:` }, doc))
      for (const chip of chips) {
        const tag = vltMk('span', { className: 'dshh-vault-source', text: chip.label }, doc)
        if (chip.path !== null) tag.setAttribute('title', chip.path)
        nameTd.append(tag)
      }
      if (row.dshShadow !== undefined) {
        nameTd.append(vltMk('span', { className: 'dshh-shadow-tag', text: `${t.vaultDshShadow || 'shadowed'}: ${row.dshShadow}` }, doc))
      }
      if ((row.conflicts ?? []).length > 0) {
        nameTd.append(vltMk('span', { className: 'dshh-vault-tag', text: `${t.vaultForeign || 'foreign'}: ${row.conflicts.join(', ')}` }, doc))
      }
      tr.append(nameTd)

      for (const col of state.columns) {
        const key = col.key
        const cellState = (row.columnStates ?? {})[key] ?? 'missing'
        const cell = (row.cells ?? []).find(c =>
          (c.splitCells === true ? `${c.agent}:${c.scope}` : c.agent) === key) ?? {}
        const td = vltMk('td', {}, doc)
        const badge = vltMk('span', { className: 'dshh-vault-cell', text: stateText(cellState) }, doc)
        badge.setAttribute('data-state', cellState)
        td.append(badge)
        if (cell.copyOnly === true) {
          td.append(vltMk('span', { className: 'dshh-vault-tag', text: t.vaultCopyOnly || 'copy-only' }, doc))
        }
        if (cell.form === 'link' && cellState === 'shadow') {
          td.append(vltMk('span', { className: 'dshh-vault-tag', text: t.vaultFormLink || 'link' }, doc))
        }
        if (cell.switchKey !== undefined) {
          // 开关键是列的属性（direct 也依赖它），不是状态衍生物：direct 不标就等于隐了真正需要盯的那一格
          td.append(vltMk('span', { className: 'dshh-vault-tag', text: `${t.vaultSwitch || 'switch'}: ${cell.switchKey}` }, doc))
        }
        tr.append(td)
      }
      return tr
    })

    const table = vltMk('table', { className: 'dshh-table dshh-vault-table' }, doc)
    const thead = vltMk('thead', {}, doc)
    thead.append(head)
    table.append(thead)
    const tbody = vltMk('tbody', {}, doc)
    tbody.append(...body)
    table.append(tbody)
    tableBox.replaceChildren(table)
  }

  function renderPlan() {
    const plan = state.plan
    applyBtn.disabled = !(plan?.ok === true && (plan.moves ?? []).length > 0 && !state.applying)
    rollbackBtn.disabled = state.lastRunId === null || state.applying
    applyBtn.textContent = state.armed === true
      ? (t.vaultArm || 'confirm apply')
      : (t.vaultApply || 'apply')
    if (state.applying) applyBtn.textContent = t.vaultApplying || 'applying…'
    msgLine.textContent = state.message ?? ''

    if (plan === null) {
      planBox.hidden = true
      planBox.replaceChildren()
      return
    }
    planBox.hidden = false
    const parts = [vltMk('div', { className: 'dshh-dup-heading', text: t.vaultPlanTitle || 'adopt plan' }, doc)]

    const totals = plan.totals ?? { moves: (plan.moves ?? []).length, conflicts: (plan.conflicts ?? []).length, skipped: (plan.skipped ?? []).length }
    parts.push(vltMk('div', { className: 'dshh-dup-meta', text: `${t.vaultMoves || 'moves'} ${totals.moves} · ${t.vaultConflicts || 'conflicts'} ${totals.conflicts} · ${t.vaultSkipped || 'skipped'} ${totals.skipped}` }, doc))

    for (const move of plan.moves ?? []) {
      const line = vltMk('div', { className: 'dshh-dup-row' }, doc)
      line.append(vltMk('span', { className: 'dshh-dup-winner', text: move.name }, doc))
      line.append(vltMk('span', { className: 'dshh-dup-meta', text: `${move.from ?? '—'} → ${move.target}` }, doc))
      const shadows = (move.shadows ?? [])
        .map(s => `${s.agent}:${s.action}`)
        .join(' ')
      if (shadows !== '') line.append(vltMk('span', { className: 'dshh-vault-tag', text: `${t.vaultShadows || 'shadows'} ${shadows}` }, doc))
      parts.push(line)
    }

    const conflicts = plan.conflicts ?? []
    if (conflicts.length > 0) {
      parts.push(vltMk('div', { className: 'dshh-dup-title', text: t.vaultConflicts || 'conflicts' }, doc))
      for (const c of conflicts) {
        const who = Array.isArray(c.agents) ? c.agents.join(', ') : `${c.winner ?? '?'} ≫ ${(c.losers ?? []).join(', ')}`
        const line = vltMk('div', { className: 'dshh-dup-row' }, doc)
        line.append(vltMk('span', { text: `${c.name} · ${c.reason} · ${who}` }, doc))
        parts.push(line)
      }
    }

    const checks = (plan.checks ?? []).filter(c => c.state !== 'ok')
    if (checks.length > 0) {
      const ul = vltMk('ul', { className: 'dshh-mkt-warns' }, doc)
      for (const c of checks) ul.append(vltMk('li', { text: `${c.agent} · ${c.message}` }, doc))
      parts.push(ul)
    }

    planBox.replaceChildren(...parts)
  }

  return { node, load, state, loadPlan }
}

/** 本地 createElement 包装：与 market.js 的 mk 同语义，独立命名避开内联撞名。 */
function vltMk(tag, props = {}, doc = null) {
  const node = (doc ?? document).createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue
    if (key === 'text') node.textContent = String(value)
    else if (key === 'className') node.className = value
    else if (key === 'onClick') node.addEventListener('click', value)
    else if (key === 'type' || key === 'value') node.setAttribute(key, String(value))
    else node.setAttribute(key, String(value))
  }
  return node
}
