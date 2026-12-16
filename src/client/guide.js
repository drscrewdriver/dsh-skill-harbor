/**
 * 首用引导（0.9.75 切片）。
 *
 * 面板首屏现在是「一个空列表 + 一句 目录下没有技能」——用户不知道下一步做什么，
 * 也不知道「空」和「宿主没给工作区」是两回事（后者点多少次刷新都不会变）。
 * 这里把三种状态**互斥**地说清楚：
 *
 * - `no-workspace`：宿主没接工作区 —— 引导「先选一个目录」，别让用户反复刷新；
 * - `empty`：真的有工作区但没技能 —— 三步（拖入地址 → 审计 → 启用）；
 * - `skipped`：用户点过跳过 —— 引导不再出现（持久化一次，之后只读）。
 *
 * 诊断条联动：网关未连时「审计」这一步跑不动，替代文案里直接说这件事，
 * 而不是让用户点下去才发现没反应。
 */

export const GUIDE_KEY = 'dshh.harbor.guide.v1'

export const GUIDE_STEPS = ['drop', 'audit', 'enable']

function text(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * 三态判定（互斥，顺序即优先级）。
 * @param {{ rows?: Array<object>, workspace?: boolean, gateway?: boolean|string, skipped?: boolean }} [input]
 * @returns {{ mode: 'skipped'|'no-workspace'|'empty'|'steps', steps: string[], note: string }}
 */
export function describeGuide(input = {}) {
  const rows = Array.isArray(input.rows) ? input.rows : []
  if (input.skipped === true) return { mode: 'skipped', steps: [], note: '' }
  if (input.workspace === false) return { mode: 'no-workspace', steps: [], note: '' }
  const gatewayUp = input.gateway !== false && text(input.gateway) !== 'offline'
  const note = gatewayUp ? '' : 'gateway-offline'
  if (rows.length === 0) return { mode: 'empty', steps: GUIDE_STEPS.slice(), note }
  return { mode: 'steps', steps: GUIDE_STEPS.slice(), note }
}

/**
 * 跳过：只写一次（重复点击不再写第二次），返回值表示这次是否真的写了。
 * @param {{ getItem?: (k: string) => string|null, setItem?: (k: string, v: string) => void }} [storage]
 * @returns {boolean}
 */
export function markSkipped(storage) {
  if (storage === undefined || storage === null || typeof storage.setItem !== 'function') return false
  const current = typeof storage.getItem === 'function' ? storage.getItem(GUIDE_KEY) : null
  if (text(current) !== '') return false
  storage.setItem(GUIDE_KEY, 'skipped')
  return true
}

/** 读回跳过标记：读不回来一律当「没跳过」（宁可多引导一次，也不要静默吞掉首用）。 */
export function isSkipped(storage) {
  if (storage === undefined || storage === null || typeof storage.getItem !== 'function') return false
  return text(storage.getItem(GUIDE_KEY)) === 'skipped'
}

/**
 * 渲染引导块；`skipped` 态返回 null（整块不渲染）。
 * @param {object} doc
 * @param {{ state?: ReturnType<typeof describeGuide>, labels?: Record<string, string>,
 *   onSkip?: () => void, onOpen?: () => void }} [options]
 */
export function renderGuide(doc, options = {}) {
  const state = options.state ?? describeGuide()
  if (state.mode === 'skipped') return null
  if (doc === undefined || doc === null || typeof doc.createElement !== 'function') {
    throw new Error('renderGuide: no document (pass a doc in a non-browser environment)')
  }
  const labels = options.labels ?? {}
  const pick = (key, fallback) => (text(labels[key]) !== '' ? labels[key] : fallback)
  const root = doc.createElement('section')
  root.className = 'dshh-guide'
  root.setAttribute('data-mode', state.mode)
  const title = doc.createElement('h3')
  title.className = 'dshh-guide-title'
  title.textContent = state.mode === 'no-workspace'
    ? pick('noWorkspace', '还没有工作区')
    : pick('title', '三步开始使用')
  root.append(title)
  if (state.mode === 'no-workspace') {
    const body = doc.createElement('p')
    body.className = 'dshh-guide-body'
    body.textContent = pick('noWorkspaceHint', '选一个目录后，这里才会列出技能；刷新不会凭空出现。')
    root.append(body)
  } else {
    const list = doc.createElement('ol')
    list.className = 'dshh-guide-steps'
    for (const step of state.steps) {
      const item = doc.createElement('li')
      item.setAttribute('data-step', step)
      item.textContent = pick(step, step)
      list.append(item)
    }
    root.append(list)
    if (state.note === 'gateway-offline') {
      const note = doc.createElement('p')
      note.className = 'dshh-guide-note'
      note.setAttribute('data-note', 'gateway-offline')
      note.textContent = pick('gatewayOffline', '网关未连接：审计这一步要等连上宿主后才能跑。')
      root.append(note)
    }
  }
  const actions = doc.createElement('div')
  actions.className = 'dshh-guide-actions'
  const skip = doc.createElement('button')
  skip.className = 'dshh-chip'
  skip.setAttribute('type', 'button')
  skip.textContent = pick('skip', '跳过')
  skip.addEventListener('click', () => { options.onSkip?.() })
  actions.append(skip)
  if (state.mode === 'no-workspace') {
    const open = doc.createElement('button')
    open.className = 'dshh-chip'
    open.setAttribute('type', 'button')
    open.textContent = pick('choose', '选目录')
    open.addEventListener('click', () => { options.onOpen?.() })
    actions.append(open)
  }
  root.append(actions)
  return root
}
