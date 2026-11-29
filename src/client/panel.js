/**
 * 技能港湾面板（客户端半）。
 *
 * 无框架依赖：DSH 的 slots 只要求返回 DOM 节点。用原生 DOM 避免把 React
 * 打进插件包，也避免跨 React 根复用组件的样式事故。
 */
import { api, dict } from './api.js'
import { FILE_STATE_LABEL } from './labels.js'

const CSS_ID = 'dsh-skill-harbor-style'

function injectStyles() {
  if (typeof document === 'undefined') return
  if (document.getElementById(CSS_ID) !== null) return
  const style = document.createElement('style')
  style.id = CSS_ID
  style.textContent = `
    .dshh-root { display: flex; flex-direction: column; gap: 12px; padding: 12px; font-size: 13px; }
    .dshh-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--dsw-alias-border, #3334); }
    .dshh-tab { padding: 6px 12px; cursor: pointer; border: none; background: transparent; color: inherit; border-radius: 4px 4px 0 0; }
    .dshh-tab[data-active="true"] { background: var(--dsw-alias-surface, #ffffff10); font-weight: 600; }
    .dshh-toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: nowrap; }
    .dshh-spacer { flex: 1; }
    .dshh-table { width: 100%; border-collapse: collapse; }
    .dshh-table th, .dshh-table td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--dsw-alias-border, #3333); }
    .dshh-state { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
    .dshh-state[data-state="editable"] { background: #2e7d3233; color: #4caf50; }
    .dshh-state[data-state="provider-file"] { background: #ed6c0233; color: #ff9800; }
    .dshh-state[data-state="virtual"] { background: #9e9e9e33; color: #9e9e9e; }
    .dshh-shadowed { opacity: 0.55; }
    .dshh-shadow-tag { font-size: 11px; color: #ff9800; }
    .dshh-btn { padding: 3px 8px; border-radius: 3px; border: 1px solid var(--dsw-alias-border, #3336); background: transparent; color: inherit; cursor: pointer; }
    .dshh-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .dshh-empty { padding: 24px; text-align: center; opacity: 0.6; }
    .dshh-verdict { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
    .dshh-verdict[data-v="ok"] { background: #2e7d3233; color: #4caf50; }
    .dshh-verdict[data-v="warn"] { background: #ed6c0233; color: #ff9800; }
    .dshh-verdict[data-v="fail"] { background: #c6282833; color: #f44336; }
    .dshh-verdict[data-v="skipped"] { background: #9e9e9e33; color: #9e9e9e; }
    .dshh-dup-panel { border: 1px solid var(--dsw-alias-border, #3334); border-radius: 6px; padding: 10px; margin-bottom: 12px; }
    .dshh-dup-heading { font-weight: 600; margin-bottom: 8px; }
    .dshh-dup-group { margin-bottom: 10px; }
    .dshh-dup-group:last-child { margin-bottom: 0; }
    .dshh-dup-title { font-size: 12px; opacity: 0.75; margin-bottom: 4px; }
    .dshh-dup-row { display: flex; align-items: center; gap: 6px; padding: 3px 0; font-size: 12px; }
    .dshh-dup-meta { opacity: 0.6; }
    .dshh-dup-winner { color: #4caf50; font-weight: 600; }
  `
  document.head.appendChild(style)
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') node.className = value
    else if (key.startsWith('data-')) node.setAttribute(key, value)
    else if (key === 'text') node.textContent = value
    else if (key === 'onClick') node.addEventListener('click', value)
    else node.setAttribute(key, value)
  }
  for (const child of children) node.append(child)
  return node
}

/**
 * 创建面板。返回 { node, destroy }。
 * @param {{ lang?: string }} options
 */
export function createPanel(options = {}) {
  const lang = options.lang ?? 'zh'
  const t = dict(lang)

  injectStyles()

  let tab = 'overview'
  let state = { skills: [], duplicates: [], totals: {}, audit: null, budget: null, error: null }
  let destroyed = false

  const root = el('div', { className: 'dshh-root' })
  const tabsBar = el('div', { className: 'dshh-tabs' })
  const body = el('div', {})

  const tabs = [
    ['overview', t.tabOverview],
    ['audit', t.tabAudit],
    ['budget', t.tabBudget],
  ]

  function renderTabs() {
    tabsBar.replaceChildren(
      ...tabs.map(([id, label]) =>
        el('button', {
          className: 'dshh-tab',
          'data-active': String(tab === id),
          text: label,
          onClick: () => {
            tab = id
            void refresh()
          },
        }),
      ),
    )
  }

  function renderOverview() {
    if (state.skills.length === 0) {
      return el('div', { className: 'dshh-empty', text: t.noSkills })
    }

    return el('div', {}, [
      // 同名冲突先给树状视图：谁的 rank 高、谁被压住
      state.duplicates.length > 0 ? renderDuplicates() : el('span', {}),
      renderTable(),
    ])
  }

  /**
   * 遮蔽关系树：一组同名技能按 rank 升序竖排，
   * 胜者标「胜出」，其余标注被谁压住。
   */
  function renderDuplicates() {
    const groups = state.duplicates.map(group => {
      // 从 skills 里捞出该组的全部条目（list 已按 rank 排序）
      const entries = state.skills
        .filter(skill => skill.name.toLowerCase() === group.name.toLowerCase())
        .sort((a, b) => a.rank - b.rank)

      const rows = entries.map((skill, index) => {
        const isWinner = index === 0
        return el('div', {
          className: isWinner ? 'dshh-dup-row' : 'dshh-dup-row dshh-shadowed',
          style: `padding-left:${index * 16}px`,
        }, [
          el('span', { text: isWinner ? '▼ ' : '  └ ' }),
          el('span', { text: `${skill.name} ` }),
          el('span', { className: 'dshh-dup-meta', text: `${sourceLabel(t, skill.source)} (rank ${skill.rank})` }),
          isWinner
            ? el('span', { className: 'dshh-dup-winner', text: ` — ${t.winner}` })
            : el('span', { className: 'dshh-shadow-tag', text: ` — ${t.shadowedBy}` }),
        ])
      })

      return el('div', { className: 'dshh-dup-group' }, [
        el('div', { className: 'dshh-dup-title', text: `${t.duplicateGroup}: ${group.name}` }),
        ...rows,
      ])
    })

    return el('div', { className: 'dshh-dup-panel' }, [
      el('div', { className: 'dshh-dup-heading', text: t.duplicateGroup }),
      ...groups,
    ])
  }

  function renderTable() {
    const rows = state.skills.map(skill => {
      const shadowed = skill.shadowedBy !== null
      const cells = [
        el('td', { text: skill.name }),
        el('td', { text: sourceLabel(t, skill.source) }),
        el('td', { text: String(skill.rank) }),
        el('td', {}, [
          el('span', {
            className: 'dshh-state',
            'data-state': skill.fileState,
            text: FILE_STATE_LABEL[skill.fileState] ?? skill.fileState,
          }),
        ]),
        el('td', { text: skill.modelInvocable ? '✓' : '—' }),
        el('td', { text: String(skill.announcementChars) }),
        el('td', {}, [
          shadowed
            ? el('span', { className: 'dshh-shadow-tag', text: `${t.shadowedBy}: ${skill.shadowedBy.source}` })
            : buildActions(skill),
        ]),
      ]
      return el('tr', { className: shadowed ? 'dshh-shadowed' : '' }, cells)
    })

    return el('div', {}, [
      el('table', { className: 'dshh-table' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { text: t.colName }),
            el('th', { text: t.colSource }),
            el('th', { text: t.colRank }),
            el('th', { text: t.colState }),
            el('th', { text: t.colModel }),
            el('th', { text: t.colChars }),
            el('th', { text: t.colActions }),
          ]),
        ]),
        el('tbody', {}, rows),
      ]),
    ])
  }

  function buildActions(skill) {
    // provider-file / virtual 一律不渲染写控件
    if (!skill.writable) return el('span', {})

    const toggle = el('button', {
      className: 'dshh-btn',
      text: skill.modelInvocable ? t.actionDisable : t.actionEnable,
      onClick: async () => {
        try {
          await api.setEnabled(skill.path, !skill.modelInvocable)
          await refresh()
        } catch (error) {
          state.error = error.message
          render()
        }
      },
    })

    const remove = el('button', {
      className: 'dshh-btn',
      text: t.actionDelete,
      onClick: async () => {
        if (!window.confirm(t.deleteConfirm)) return
        try {
          await api.remove(skill.path)
          await refresh()
        } catch (error) {
          state.error = error.message
          render()
        }
      },
    })

    return el('span', {}, [toggle, document.createTextNode(' '), remove])
  }

  function renderAudit() {
    if (state.audit === null) return el('div', { className: 'dshh-empty', text: t.loading })
    const rows = state.audit.results.map(result =>
      el('tr', {}, [
        el('td', { text: result.name }),
        el('td', {}, [el('span', { className: 'dshh-verdict', 'data-v': result.verdict, text: verdictLabel(t, result.verdict) })]),
        el('td', {
          text: result.findings.map(f => `${f.rule} ${f.message}`).join('; ') || result.reason || '',
        }),
      ]),
    )
    const totals = state.audit.totals
    return el('div', {}, [
      el('div', { className: 'dshh-toolbar' }, [
        el('span', { text: `${t.auditOk}: ${totals.ok}` }),
        el('span', { text: `${t.auditWarn}: ${totals.warn}` }),
        el('span', { text: `${t.auditFail}: ${totals.fail}` }),
        el('span', { text: `${t.auditSkipped}: ${totals.skipped}` }),
      ]),
      el('table', { className: 'dshh-table' }, [
        el('thead', {}, [el('tr', {}, [
          el('th', { text: t.colName }),
          el('th', { text: t.tabAudit }),
          el('th', { text: t.colActions }),
        ])]),
        el('tbody', {}, rows),
      ]),
    ])
  }

  function renderBudget() {
    if (state.budget === null) return el('div', { className: 'dshh-empty', text: t.loading })
    const budget = state.budget
    return el('div', {}, [
      el('div', { className: 'dshh-toolbar' }, [
        el('span', { text: `${t.budgetTotal}: ${budget.total} chars` }),
        el('span', { text: `${t.budgetAnnounced}: ${budget.announcedTotal} chars (${budget.announcedCount})` }),
        el('span', { text: `${t.budgetSkipped}: ${budget.skippedTotal} chars (${budget.skippedCount})` }),
      ]),
      budget.overLimit.length > 0
        ? el('ul', {}, budget.overLimit.map(row =>
            el('li', { text: `${row.name}: ${row.chars} > ${budget.perSkillLimit} (${t.budgetOverLimit})` }),
          ))
        : el('span', {}),
    ])
  }

  function render() {
    if (destroyed) return
    renderTabs()
    body.replaceChildren(
      state.error !== null ? el('div', { className: 'dshh-empty', text: state.error }) : el('span', {}),
      tab === 'overview' ? renderOverview() : tab === 'audit' ? renderAudit() : renderBudget(),
    )
  }

  async function refresh() {
    state.error = null
    render()
    try {
      if (tab === 'overview') {
        const data = await api.list()
        state.skills = data.skills
        state.duplicates = data.duplicates
        state.totals = data.totals
      } else if (tab === 'audit') {
        state.audit = await api.audit()
      } else {
        state.budget = await api.budget()
      }
    } catch (error) {
      state.error = error.message
    }
    render()
  }

  root.append(tabsBar, body)
  void refresh()

  return {
    node: root,
    destroy() {
      destroyed = true
      root.remove()
    },
  }
}

function sourceLabel(t, source) {
  const map = {
    'project-dsh': t.sourceProjectDsh,
    'project-agents': t.sourceProjectAgents,
    runtime: t.sourceRuntime,
    custom: t.sourceCustom,
    'user-dsh': t.sourceUserDsh,
    'user-agents': t.sourceUserAgents,
    bundled: t.sourceBundled,
  }
  return map[source] ?? source
}

function verdictLabel(t, verdict) {
  const map = { ok: t.auditOk, warn: t.auditWarn, fail: t.auditFail, skipped: t.auditSkipped }
  return map[verdict] ?? verdict
}
