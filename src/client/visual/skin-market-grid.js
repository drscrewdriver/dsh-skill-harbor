/**
 * dsh-skill-harbor — market grid contract (0.9.95 slice).
 *
 * The market list used to be a grid itself while also hosting a grid child, so the
 * inner grid landed in the outer grid's first column and every card collapsed to
 * roughly 160px. The fix takes the outer list out of the grid and gives the inner
 * grid a responsive 4/3/2/1 ladder with an `@supports` fallback for hosts without
 * container queries.
 *
 * Split out of `skin-market.js` (0.9.87 slice) so this change has its own source
 * file to mirror: the ladder is strictly one src file per version.
 */

/**
 * Grid rules for the market and the installed ledger.
 * @param {{ SKIN_MARKET: Record<string, string>, v: any }} ctx
 * @returns {{ base: string[], queries: string[] }} base rules go with the list/card
 *   rules, queries go after them so the breakpoints win the cascade.
 */
export function marketGridRules({ SKIN_MARKET: S, v }) {
  const grid = `.${S.grid}, .${S.root} .dshh-market-installs.${S.grid}`;
  const base = [
    `.${S.root} .dshh-market-list{display:block;width:100%;min-width:0}`,
    `${grid}{display:grid;width:100%;grid-template-columns:repeat(4,minmax(0,1fr));gap:${v.grid.gap};min-width:0}`,
  ];
  const queries = [
    `@container (max-width:1199px){${grid}{grid-template-columns:repeat(3,minmax(0,1fr))}}`,
    `@container (max-width:899px){${grid}{grid-template-columns:repeat(2,minmax(0,1fr))}}`,
    `@container (max-width:599px){${grid}{grid-template-columns:1fr}}`,
    `@supports not (container-type:inline-size){@media (max-width:1199px){${grid}{grid-template-columns:repeat(3,minmax(0,1fr))}}@media (max-width:899px){${grid}{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:599px){${grid}{grid-template-columns:1fr}}}`,
  ];
  return { base, queries };
}
