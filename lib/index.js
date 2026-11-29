/**
 * dsh-skill-harbor — host half (skeleton).
 * Real skill discovery / shadowing / audit / market logic lands in Phase 0~4.
 */
export const name = 'dsh-skill-harbor'

export function apply(ctx, config = {}) {
  // Phase 1+: ctx.skills.registerProvider(...) wrapped in ctx.effect + mounted() guard.
  return {
    name,
    config,
    skills: [],
  }
}
