/**
 * 拖入区（客户端半，rc.3）。
 *
 * 原生 DOM，**无任何顶层 import**（必须能被 scripts/build-client.mjs 内联成 classic
 * script；0.4.0–0.5.3 的教训：顶层 import 会让整批合并脚本 SyntaxError）。所有依赖
 * （api / 字典 t / refresh / roots）由 panel.js 以参数注入。
 *
 * 事件按 paste-dock 组教训走**捕获阶段** + preventDefault/stopImmediatePropagation，
 * 避免被别的 drop 插件抢事件。A/B 文本源（本地路径 / https URL）在 rc.3 落地；
 * C/D（浏览器 File 树 / zip）rc.4 并入 copy：树在客户端读成 {name,content}[]
 * 或 zip base64，走 POST /drop/preview + /drop/apply（服务端强制 copy）。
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

const readEntries = (reader) => new Promise((resolveP, rejectP) => reader.readEntries(resolveP, rejectP))
const readText = (file) => new Promise((resolveP, rejectP) => {
  const r = new FileReader()
  r.onload = () => resolveP(String(r.result ?? ''))
  r.onerror = () => rejectP(r.error ?? new Error('read-failed'))
  r.readAsText(file)
})
const readBase64 = (file) => new Promise((resolveP, rejectP) => {
  const r = new FileReader()
  r.onload = () => resolveP(String(r.result ?? '').split(',')[1] ?? '')
  r.onerror = () => rejectP(r.error ?? new Error('read-failed'))
  r.readAsDataURL(file)
})

/** 递归展开 webkitGetAsEntry 树 → [{name(正斜杠相对路径), content}]；跳过隐藏目录。 */
async function walkEntry(entry, prefix, out) {
  if (entry.isDirectory) {
    const reader = entry.createReader()
    for (;;) {
      const batch = await readEntries(reader)
      if (batch.length === 0) break
      for (const child of batch) {
        if (child.name.startsWith('.')) continue
        await walkEntry(child, `${prefix}${child.name}/`, out)
      }
    }
    return
  }
  out.push({ name: `${prefix}${entry.name}`, content: await readText(entry.file()) })
}

/**
 * @param {{api:object, t:object, refresh:()=>Promise<void>, roots:Array<{source:string}>}} deps
 */
export function createDropzone(deps) {
  const { api, t, refresh } = deps
  const state = { src: '', preview: null, busy: false, error: null, targetSource: null, mode: null, browser: null }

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
  // 初始态就得禁用：renderPreview 只在有结果时跑，构造完到首次预览之间那段不能留个能点的空钮
  applyBtn.disabled = true

  function fillRoots(roots) {
    rootSel.replaceChildren(
      ...(roots ?? []).map(r => mk('option', { value: r.source, text: r.source })),
    )
  }
  fillRoots(deps.roots ?? [])

  function setSrc(v) { state.src = v; input.value = v }

  function renderPreview() {
    const p = state.preview
    if (!p) {
      card.hidden = true
      controls.hidden = true
      // 没预览时「应用」必须锁住：旧写法只靠 doApply 首行 `if (!state.preview) return`，
      // 按钮看上去可点、点了什么都不发生（真机上这被读成「功能坏了」）。
      actionRow.hidden = true
      applyBtn.disabled = true
      return
    }
    applyBtn.disabled = false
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
    if (!state.browser && !src) { msg.textContent = t.dropNoPath; return }
    state.busy = true
    msg.textContent = t.loading
    try {
      state.preview = state.browser
        ? await api.dropPreviewPost(state.browser)
        : await api.dropPreview(src)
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
    const body = state.browser
      ? { ...state.browser, mode: 'copy', targetSource: rootSel.value || state.targetSource }
      : { src: state.src || input.value, mode: state.mode, targetSource: rootSel.value || state.targetSource }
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
    state.browser = null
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
      state.browser = null
      setSrc(text.trim())
      void doPreview()
      return
    }
    if (files && files.length > 0) void handleFiles(e.dataTransfer, files)
  }

  /** C/D：优先用 webkitGetAsEntry 拿目录树；zip 走 base64，其余整树读文本。 */
  async function handleFiles(dt, files) {
    state.busy = true
    msg.textContent = t.loading
    try {
      const first = files[0]
      const entry = typeof dt?.items?.[0]?.webkitGetAsEntry === 'function' ? dt.items[0].webkitGetAsEntry() : null
      const lower = (first.name ?? '').toLowerCase()
      if ((entry && entry.isFile) || (!entry && files.length === 1)) {
        if (!lower.endsWith('.zip')) { msg.textContent = t.dropFileTooLarge; return }
        const archive = await readBase64(first)
        if (archive.length > 1_400_000) { msg.textContent = t.dropFileTooLarge; return }
        state.browser = { archive }
        setSrc(first.name)
      } else if (entry && entry.isDirectory) {
        const collected = []
        await walkEntry(entry, `${entry.name}/`, collected)
        if (collected.length === 0 || !collected.some(f => f.name.toLowerCase().endsWith('skill.md'))) {
          msg.textContent = t.dropNoSkillMd
          return
        }
        const total = collected.reduce((sum, f) => sum + f.content.length, 0)
        if (collected.length > 512 || total > 900_000) { msg.textContent = t.dropFileTooLarge; return }
        state.browser = { files: collected }
        setSrc(entry.name)
      } else {
        msg.textContent = t.dropMultiRoot
        return
      }
      await doPreview()
    } catch (error) {
      msg.textContent = String(error?.message ?? error)
    } finally {
      state.busy = false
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
    /**
     * 面板把 /list 的根清单递过来（rc.6）。空数组不写：否则一次旧服务端的回包就会
     * 把已经填好的下拉洗成空白，而那时用户已经在预览卡上了。
     */
    setRoots(roots) {
      if (!Array.isArray(roots) || roots.length === 0) return
      fillRoots(roots)
    },
  }
}
