/**
 * dsh-skill-harbor — mount/root constraints shared with the panel sheet (0.10.0 slice).
 *
 * The panel is mounted through a `.dshh-mount` wrapper. The host slot renderer
 * wraps it in a `display:contents` div inside a flex column; without height/flex
 * rules the chain breaks and `.dshh-root` grows to content height, so a host
 * container with `overflow:hidden` clips the market with no scroller (desktop
 * symptom; webfarm rc.2 proved the fix by real CDP wheel 0→6144=max).
 * Own module = one slice source file, mirroring dsh-mcp-registry 0.3.94.
 */

/** Mount + body rules spliced into the panel sheet. */
export const MOUNT_SHEET = [
  '.dshh-mount { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; min-width: 0; min-height: 0; height: 100%; width: 100%; }',
  '.dshh-mount > div { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; height: 100%; width: 100%; }',
  '.dshh-root { box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 12px; font-size: 13px; color: var(--dshh-text-1); flex: 1 1 auto; min-height: 0; max-height: 100%; overflow: hidden; }',
  '.dshh-root > .dshh-body { flex: 1 1 auto; min-height: 0; overflow: auto; }',
]

/** Inline fallback styles for the React mount container. */
export const MOUNT_INLINE_STYLE = { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, width: '100%' }
