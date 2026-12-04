/**
 * 拖入区（客户端半，rc.3）。
 *
 * 原生 DOM，**无任何顶层 import**（必须能被 scripts/build-client.mjs 内联成 classic
 * script；0.4.0–0.5.3 的教训：顶层 import 会让整批合并脚本 SyntaxError）。所有依赖
 * （api / 字典 t / refresh / roots）由 panel.js 以参数注入。
 *
 * 事件按 paste-dock 组教训走**捕获阶段** + preventDefault/stopImmediatePropagation，
 * 避免被别的 drop 插件抢事件。A/B 文本源（本地路径 / https URL）在此落地；
 * C/D（浏览器 File 树 / zip）在 rc.4 并入 copy（本模块已预留 files 分支）。
 */
const txt = (s) => String(s == null ? '' : s)

function mk(tag, props = {}, children = []) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') node.className = value
    else if (key === 'text') node.textContent = value
    else if (key === 'onClick') node.addEventListener('click', value)
    else if (key.startsWith('data-')) node.setAttribute(key, value)
    else node.setAttribute(key, value)
  }
  for (const child of children) node.append(child)
  return node
}

/**
 * @param {{api:object, t:object, refresh:()=>Promise<void>, roots:Array<{source:string}>}} deps
 */
export function createDropzone(deps) {
  const { api, t, refresh } = deps
  const state = { src: '', preview: null, busy: false, error: null, targetSource: null, mode: null }

  const root = mk('div', { className: 'dshh-drop' })
  const title = mk('div', { className: 'dshh-drop-title', text: t.dropTitle })
  const area = mk('div', {
    className: 'dshh-drop-area', tabindex: '0', role: 'button', 'aria-label': t.dropHint, text: t.dropHint,
  })
  const inputRow = mk('div', { className: 'dshh-drop-row' })
  const input = mk('input', { className: 'dshh-drop-input', type: 'text', placeholder: t.dropPlaceholder })
  const previewBtn = mk('button', { className: 'dshh-btn', text: t.dropPreview })
  inputRow.append(input, previewBtn)

  const controls = mk('div', { className: 'dshh-drop-row dshh-drop-controls' })
  const rootSel = mk('select', { className: 'dshh-drop-root', 'aria-label': t.dropTargetRoot })
  const modeSel = mk('select', { className: 'dshh-drop-mode', 'aria-label': t.dropModeLink })
  controls.append(
    mk('label', { text: t.dropTargetRoot + ': ' }), rootSel,
    mk('label', { text: t.dropModeLabel + ': ' }), modeSel,
  )

  const card = mk('div', { className: 'dshh-drop-card' })
  const actionRow = mk('div', { className: 'dshh-drop-row dshh-drop-actions' })
  const applyBtn = mk('button', { className: 'dshh-btn dshh-btn-primary', text: t.dropApply })
  const cancelBtn = mk('button', { className: 'dshh-btn', text: t.dropCancel })
  actionRow.append(applyBtn, document.createTextNode(' '), cancelBtn)
  const msg = mk('div', { className: 'dshh-drop-msg' })

  root.append(title, area, inputRow, controls, card, actionRow, msg)
  controls.hidden = true
  card.hidden = true
  actionRow.hidden = true

  function fillRoots(roots) {
    rootSel.replaceChildren(
      ...(roots ?? []).map(r => mk('option', { value: r.source, text: r.source })),
    )
  }
  fillRoots(deps.roots ?? [])

  function setSrc(v) { state.src = v; input.value = v }

  function renderPreview() {
    const p = state.preview
    if (!p) { card.hidden = true; controls.hidden = true; actionRow.hidden = true; return }
    card.hidden = false
    controls.hidden = false
    actionRow.hidden = false

    const kindLabel = { 'local-dir': t.dropKindDir, 'remote-url': t.dropKindUrl, archive: t.dropKindArchive }[p.kind] ?? p.kind
    const skills = (p.skills ?? []).map(s => {
      const verdict = s.audit?.verdict
      const findings = (s.audit?.findings ?? []).map(f => `${f.rule} ${f.message}`).join('; ')
      return mk('div', { className: 'dshh-drop-skill' }, [
        mk('span', { text: `${s.name} ` }),
        verdict ? mk('span', { className: 'dshh-verdict', 'data-v': verdict, text: verdict }) : mk('span', {}),
        findings ? mk('div', { className: 'dshh-drop-findings', text: findings }) : mk('span', {}),
      ])
    })
    const warns = (p.warnings ?? []).map(w => mk('li', { text: w }))
    const shadow = (p.placement ?? []).filter(x => !x.ok).map(x => mk('li', { text: `${x.targetSource}: ${x.reason}` }))

    card.replaceChildren(
      mk('div', { className: 'dshh-drop-kind', text: `${t.dropKindLabel}: ${kindLabel}` }),
      ...(skills.length ? skills : [mk('div', { className: 'dshh-drop-note', text: t.dropPreviewNote })]),
      warns.length || shadow.length
        ? mk('ul', { className: 'dshh-drop-warns' }, [...warns, ...shadow.map(s => mk('li', { text: `${t.dropShadowed}: ${txt(s.textContent)}` }))])
        : mk('span', {}),
    )

    // 方式：仅当预览允许 link 才启用「链接」
    const modes = p.modes ?? ['copy']
    modeSel.replaceChildren(
      mk('option', { value: 'link', text: t.dropModeLink, disabled: modes.includes('link') ? null : 'true' }),
      mk('option', { value: 'copy', text: t.dropModeCopy }),
    )
    state.mode = modes.includes('link') ? 'link' : 'copy'
    modeSel.value = state.mode
    if (!modes.includes('link')) {
      msg.textContent = t.dropLinkOnly
    } else {
      msg.textContent = ''
    }
    // 目标根：link 默认 user-dsh、copy 默认 user-agents；下拉用 preview 的 placement 来源填
    const rootOptions = (p.placement ?? []).map(x => x.targetSource)
    if (rootOptions.length > 0) fillRoots(rootOptions.map(source => ({ source })))
    const okSources = (p.placement ?? []).filter(x => x.ok).map(x => x.targetSource)
    const prefer = state.mode === 'link' ? 'user-dsh' : 'user-agents'
    state.targetSource = okSources.includes(prefer) ? prefer : (okSources[0] ?? rootOptions[0] ?? prefer)
    if ([...rootSel.options].some(o => o.value === state.targetSource)) rootSel.value = state.targetSource
  }

  async function doPreview() {
    const src = state.src || input.value
    if (!src) { msg.textContent = t.dropNoPath; return }
    state.busy = true
    msg.textContent = t.loading
    try {
      state.preview = await api.dropPreview(src)
      state.error = null
      renderPreview()
    } catch (error) {
      state.preview = null
      state.error = error.message
      msg.textContent = error.message
      renderPreview()
    } finally {
      state.busy = false
    }
  }

  async function doApply() {
    if (!state.preview) return
    const body = { src: state.src || input.value, mode: state.mode, targetSource: rootSel.value || state.targetSource }
    if ((state.preview.skills ?? []).some(s => s.audit?.verdict === 'warn')) {
      if (!window.confirm(t.dropAuditFail)) return
      body.confirm = true
    }
    applyBtn.disabled = true
    msg.textContent = t.loading
    try {
      const out = await api.dropApply(body)
      const installed = (out.results ?? []).filter(r => r.installed).length
      msg.textContent = installed > 0 ? t.dropApplied : (out.results?.[0]?.reason ?? t.dropNameConflict)
      await refresh()
      if (installed > 0) reset()
    } catch (error) {
      msg.textContent = error.message
    } finally {
      applyBtn.disabled = false
    }
  }

  function reset() {
    state.preview = null
    state.src = ''
    input.value = ''
    msg.textContent = ''
    renderPreview()
  }

  // 拖拽：捕获阶段，抢在别人前面拿到事件（paste-dock #3 教训）
  function onDragOver(e) {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation?.()
    area.classList.add('dshh-drop-hot')
  }
  function onDragLeave() { area.classList.remove('dshh-drop-hot') }
  function onDrop(e) {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation?.()
    area.classList.remove('dshh-drop-hot')
    const text = e.dataTransfer?.getData?.('text/plain') || ''
    const files = e.dataTransfer?.files
    if (text) {
      setSrc(text.trim())
      void doPreview()
      return
    }
    if (files && files.length > 0) {
      // rc.4 处理 File 树 / zip；本版先取首文件名给出提示
      msg.textContent = t.dropNoPath
    }
  }

  area.addEventListener('dragenter', onDragOver, true)
  area.addEventListener('dragover', onDragOver, true)
  area.addEventListener('dragleave', onDragLeave, true)
  area.addEventListener('drop', onDrop, true)
  previewBtn.addEventListener('click', () => { setSrc(input.value); void doPreview() })
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); setSrc(input.value); void doPreview() } })
  modeSel.addEventListener('change', () => { state.mode = modeSel.value })
  applyBtn.addEventListener('click', () => { void doApply() })
  cancelBtn.addEventListener('click', reset)

  return {
    node: root,
    setRoots(roots) { fillRoots(roots) },
  }
}
