/**
 * 主题令牌层（私有命名空间 `--dshh-*`）。
 *
 * 为什么要单独一层：面板原先直接写 `var(--dsw-alias-border, #3334)` /
 * `var(--dsw-alias-surface, #ffffff10)` —— 这两个令牌名**宿主里不存在**
 * （真实名是 `border-l1/l2/l3`、`bg-layer-1/2/3`、`bg-overlay`、`label-*`），
 * 于是永远走 fallback。fallback 全按深色写：`#ffffff10` 是「白上叠白」，
 * 浅色主题下卡片衬底直接消失，`#3334` 边框也几乎看不见。这就是
 * 「设置页白底上面板一片糊」的根因。
 *
 * 范式取自 dsh-prime-memory：组件样式只引自有令牌，自有令牌在
 * `:root`（浅）与 `body[data-ds-dark-theme]`（暗，宿主暗色开关）各定义一遍，
 * 值优先指向**宿主真实令牌**、fallback 才用自带色。
 *
 * 注入幂等：固定 id，二次调用只回读不重写（皮肤切换靠属性翻转，不动表）。
 */

export const THEME_ID = 'dsh-skill-harbor-theme';

// 浅色：卡片是**真的白衬底**（bg-layer-2）+ lv1 投影，文字走 label-* 三档。
// 名字必须带 thm 前缀：build-client 把所有模块顶层绑定内联进同一个 IIFE 作用域，
// 裸 `LIGHT` / `BODY` 这类常见名会与别的模块撞成重复声明 SyntaxError。
const THM_LIGHT = [
  '  --dshh-bg-card: var(--dsw-alias-bg-layer-2, #ffffff);',
  '  --dshh-bg-inset: var(--dsw-alias-bg-overlay, #eef1f6);',
  '  --dshh-bg-active: var(--dsw-alias-bg-layer-3, #e3e9f5);',
  '  --dshh-bg-hover: var(--dsw-alias-interactive-bg-hover, rgba(38,49,72,0.06));',
  '  --dshh-border: var(--dsw-alias-border-l2, rgba(0,0,0,0.12));',
  '  --dshh-border-strong: var(--dsw-alias-border-l3, rgba(0,0,0,0.20));',
  '  --dshh-text-1: var(--dsw-alias-label-primary, #0f1115);',
  '  --dshh-text-2: var(--dsw-alias-label-secondary, #61666b);',
  '  --dshh-text-3: var(--dsw-alias-label-tertiary, #6e7781);',
  '  --dshh-accent: #3d5be0;',
  '  --dshh-accent-fill: #3d5be0;',
  // 五态/判定色：文字色按浅底 AA（≥4.5:1）复选，底色只作薄涂不做主角
  '  --dshh-ok: #1a7f37;',
  '  --dshh-ok-bg: rgba(26,127,55,0.10);',
  '  --dshh-warn: #9a6700;',
  '  --dshh-warn-bg: rgba(154,103,0,0.12);',
  '  --dshh-danger: #c03028;',
  '  --dshh-danger-bg: rgba(192,48,40,0.10);',
  '  --dshh-info: #1f6feb;',
  '  --dshh-info-bg: rgba(31,111,235,0.10);',
  '  --dshh-muted: #6e7781;',
  '  --dshh-muted-bg: rgba(110,119,129,0.12);',
  '  --dshh-shadow-card: var(--dsw-shadow-lv1, 0 2px 4px 0 rgba(0,0,0,0.05));',
];

// 暗色：同名令牌整体翻转，组件层一个字都不用改。
const THM_DARK = [
  '  --dshh-bg-card: var(--dsw-alias-bg-layer-2, #2c2c2e);',
  '  --dshh-bg-inset: var(--dsw-alias-bg-layer-1, #232324);',
  '  --dshh-bg-active: var(--dsw-alias-bg-layer-3, #353638);',
  '  --dshh-bg-hover: var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,0.08));',
  '  --dshh-border: var(--dsw-alias-border-l2, rgba(255,255,255,0.14));',
  '  --dshh-border-strong: var(--dsw-alias-border-l3, rgba(255,255,255,0.22));',
  '  --dshh-text-1: var(--dsw-alias-label-primary, #f9fafb);',
  '  --dshh-text-2: var(--dsw-alias-label-secondary, #cfd3d6);',
  '  --dshh-text-3: var(--dsw-alias-label-tertiary, #8892a6);',
  '  --dshh-accent: #7b90ff;',
  '  --dshh-accent-fill: #465ce8;',
  '  --dshh-ok: #4ade80;',
  '  --dshh-ok-bg: rgba(74,222,128,0.16);',
  '  --dshh-warn: #fbbf24;',
  '  --dshh-warn-bg: rgba(251,191,36,0.16);',
  '  --dshh-danger: #f87171;',
  '  --dshh-danger-bg: rgba(248,113,113,0.16);',
  '  --dshh-info: #60a5fa;',
  '  --dshh-info-bg: rgba(96,165,250,0.16);',
  '  --dshh-muted: #9aa4b2;',
  '  --dshh-muted-bg: rgba(154,164,178,0.18);',
  '  --dshh-shadow-card: var(--dsw-shadow-lv1, 0 2px 4px 0 rgba(0,0,0,0.30));',
];

const THM_BODY = [
  // ⚠️ 必须挂 `body` 而不是 `:root`：真机（0.2.2-rc.5 farm 格）实测宿主的
  // `--dsw-alias-*` 定义在 **body** 上（`documentElement` 读到空串，`body` 读到 `#fff`）。
  // 自定义属性的 var() 在**声明所在元素**处代换 —— 挂 :root 会拿 html 的空值走兜底，
  // 永远接不上宿主真实色，暗色也追不上 body 上的覆写。
  'body {',
  ...THM_LIGHT,
  '}',
  // 特异度：body[attr] (0,1,1) > body (0,1,0)，暗色声明后置且必胜出。
  'body[data-ds-dark-theme] {',
  ...THM_DARK,
  '}',
].join('\n');

/**
 * 幂等注入主题样式表。返回是否本次真的写了表（测试与诊断要看这个）。
 * document 缺失（SSR/测试未注入）时静默返回 false，不抛。
 */
export function ensureHarborTheme(d) {
  const doc = d ?? (typeof document === 'undefined' ? null : document)
  if (doc === null || doc === undefined) return false
  if (doc.getElementById(THEME_ID) !== null) return false
  const style = doc.createElement('style')
  style.id = THEME_ID
  style.textContent = THM_BODY
  ;(doc.head ?? doc.body ?? doc.documentElement).appendChild(style)
  return true
}
