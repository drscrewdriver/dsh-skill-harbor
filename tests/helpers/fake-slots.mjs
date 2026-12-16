/**
 * Fake slot service for seat tests — injectable {inject, register, entries}.
 * Mirrors the host slots surface: inject(name, mount, label?) -> disposer,
 * register(meta, Component) -> disposer, specDynamic(name) -> spec|undefined.
 */

export function createFakeSlots(seats = []) {
  const present = new Set(seats)
  const entries = []

  const slots = {
    specDynamic(name) {
      return present.has(name) ? { name } : undefined
    },
    inject(name, mount, label) {
      if (!present.has(name)) return () => {}
      const result = mount()
      const dispose = typeof result === 'function' ? result : () => {}
      return () => {
        try { dispose() } catch { /* cleanup must not mask the assertion */ }
      }
    },
    register(meta, component) {
      const entry = { seat: meta.name, meta, component }
      entries.push(entry)
      return () => {
        const at = entries.indexOf(entry)
        if (at >= 0) entries.splice(at, 1)
      }
    },
    show(name) { present.add(name) },
    hide(name) { present.delete(name) },
  }

  return {
    slots,
    entries,
    entriesFor(seat) {
      return entries.filter((entry) => entry.seat === seat)
    },
    labelOf(entry) {
      const label = entry.meta.label
      return typeof label === 'function' ? label() : label
    },
  }
}