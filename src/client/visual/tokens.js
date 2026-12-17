/**
 * dsh-skill-harbor — visual design system v2 tokens (0.9.80 slice).
 *
 * Independent implementation of the shared visual contract (the two repos
 * keep separate ladders and never share code): six-step type scale, spacing,
 * radii, elevation, motion and the card grid. Colours stay host aliases —
 * elevation is always `--dsw-alias-elevation-*` with a fallback inside
 * `var(...)`, never a bare hex/rgb literal.
 */

export const VISUAL = {
  type: { xs: '11px', sm: '12px', base: '13px', md: '15px', lg: '18px', xl: '24px' },
  line: { xs: '16px', sm: '18px', base: '20px', md: '22px', xl: '32px' },
  weight: { regular: 400, medium: 500, semibold: 600 },
  space: {
    2: '2px', 4: '4px', 6: '6px', 8: '8px', 12: '12px',
    16: '16px', 20: '20px', 24: '24px', 32: '32px',
  },
  radius: { sm: '8px', md: '12px', lg: '16px', pill: '999px' },
  elevation: {
    e1: 'var(--dsw-alias-elevation-1, 0 1px 2px rgba(15,23,42,.06), 0 1px 1px rgba(15,23,42,.04))',
    e2: 'var(--dsw-alias-elevation-2, 0 4px 12px rgba(15,23,42,.10), 0 1px 2px rgba(15,23,42,.06))',
    e3: 'var(--dsw-alias-elevation-3, 0 12px 32px rgba(15,23,42,.16), 0 2px 6px rgba(15,23,42,.08))',
  },
  motion: { hover: '120ms', enter: '180ms', progress: '200ms', reduce: '0ms', easing: 'cubic-bezier(.2,.8,.2,1)' },
  grid: { template: 'repeat(auto-fill, minmax(280px, 1fr))', minCard: '280px', gap: '12px' },
};

const VISUAL_RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/;

/**
 * Throw when a stylesheet carries a raw colour outside a `var(...)` fallback.
 * Fallbacks inside `var(--token, ...)` are the one legal host-token pattern.
 */
export function assertNoRawColor(css) {
  const withoutFallbacks = css.replace(/var\((?:[^()]|\([^()]*\))*\)/g, '');
  const hit = withoutFallbacks.match(VISUAL_RAW_COLOUR);
  if (hit) throw new Error('visual tokens contain a raw colour: ' + hit[0]);
  return css;
}

/**
 * Token declarations scoped by the plugin prefix, self-checked before return.
 */
export function tokenCss() {
  const declarations = [];
  for (const [key, value] of Object.entries(VISUAL.type)) declarations.push(`--dshh-v2-type-${key}:${value}`);
  for (const [key, value] of Object.entries(VISUAL.line)) declarations.push(`--dshh-v2-line-${key}:${value}`);
  for (const [key, value] of Object.entries(VISUAL.weight)) declarations.push(`--dshh-v2-weight-${key}:${value}`);
  for (const [key, value] of Object.entries(VISUAL.space)) declarations.push(`--dshh-v2-space-${key}:${value}`);
  for (const [key, value] of Object.entries(VISUAL.radius)) declarations.push(`--dshh-v2-radius-${key}:${value}`);
  for (const [key, value] of Object.entries(VISUAL.elevation)) declarations.push(`--dshh-v2-elevation-${key}:${value}`);
  for (const [key, value] of Object.entries(VISUAL.motion)) declarations.push(`--dshh-v2-motion-${key}:${value}`);
  declarations.push(`--dshh-v2-grid-template:${VISUAL.grid.template}`);
  declarations.push(`--dshh-v2-grid-min-card:${VISUAL.grid.minCard}`);
  declarations.push(`--dshh-v2-grid-gap:${VISUAL.grid.gap}`);
  return assertNoRawColor(':root{' + declarations.join(';') + '}');
}
