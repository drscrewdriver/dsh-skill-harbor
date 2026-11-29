/**
 * dsh-skill-harbor — client half (skeleton).
 * Registration id MUST equal the npm package name, or DSH silently ignores it.
 */
const id = 'dsh-skill-harbor'

function factory() {
  return { id, ready: true }
}

if (typeof window !== 'undefined' && window.__ModuleLoader__?.load) {
  window.__ModuleLoader__.load({ id, factory })
}

export { id, factory }
