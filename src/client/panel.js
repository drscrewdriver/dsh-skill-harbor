/**
 * 技能港湾面板（客户端半）。
 *
 * 无框架依赖：DSH 的 slots 只要求返回 DOM 节点。用原生 DOM 避免把 React
 * 打进插件包，也避免跨 React 根复用组件的样式事故。
 */
import { api as defaultApi, dict } from './api.js'
import { FILE_STATE_LABEL } from './labels.js'
import { createDropzone } from './dropzone.js'
import { createMarketSection } from './market.js'
import { createVaultSection } from './vault.js'
import { ensureHarborTheme } from './theme.js'

// 分号必须有：下一行以 (function () { 开头，没有分号时 ASI 不会断句，
// 解析成 'dsh-skill-harbor-style'(function(){...})() —— 直接
// TypeError: "dsh-skill-harbor-style" is not a function（0.5.3 实测：
// 本文件在浏览器里从来没能跑起来，这个分号是根因之一）。
const CSS_ID = 'dsh-skill-harbor-style';

/* __STAR_INLINE_BEGIN__ — 手写内联 star 面板（v1→v2→v3→v4 阶梯，_tools/star-row 计划）。
 * 本仓浏览器半边是手写 JS/无 TS 构建，插不进 star-row-copy.ts，故内联等价实现
 * （沿用 dsh-preset-doctor 先例）。STAR_GEN / STAR_VERSION 由 _tools/star-row/ladder.mjs
 * 每次发版改写：v1 = 话术+★CTA+×隐藏；v2 = 一行页脚点过即收；v3 = 两行页脚「我已支持」才收
 * （冻结版见 gens/inline.star-panel.v3.js）；v4 = 三动作描边胶囊 + v4.supported 键。
 * 契约由本仓 tests/star-panel.test.* 锁定（★/💬 跳转语义、写键、旧键不迁值、10 语）。 */
(function () {
  var REPO_URL = "https://github.com/drscrewdriver/dsh-skill-harbor";
  var STAR_NS = "skill-harbor";
  var STAR_GEN = "v4"; /* ladder:gen */
  var STAR_VERSION = "0.9.99"; /* ladder:ver */
  var LANGS = ["zh", "en", "ja", "ko", "fr", "de", "it", "ru", "es", "pt"];

  // 三代共享：GitHub 单色 mark（octicon 轮廓，fill 随 currentColor）。
  var MARK = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577" +
    " 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7" +
    " 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07" +
    " 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332" +
    " -5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0" +
    " 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552" +
    " 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0" +
    " 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015" +
    " 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

  var ASK = {
    zh: "觉得省事了？一颗 Star 让工具被更多人看见", en: "Finding it handy? A star helps more people discover this tool",
    ja: "便利でしたら⭐で、このツールがもっと届きます", ko: "유용했다면 ⭐ 하나로 더 많은 사용자에게 닿습니다",
    fr: "Utile ? Une étoile aide cet outil à être découvert", de: "Nützlich? Ein Stern hilft dem Tool, gesehen zu werden",
    it: "Ti è utile? Una stella aiuta questo tool a farsi scoprire", ru: "Пригодилось? Звезда поможет большему числу людей узнать о tool",
    es: "¿Te resulta útil? Una estrella ayuda a que más gente lo descubra", pt: "Achou útil? Uma estrela ajuda mais pessoas a descobrir a ferramenta",
  };
  var CTA = { zh: "留颗 Star", en: "Star", ja: "スター", ko: "스타", fr: "Star", de: "Stern", it: "Stella", ru: "Звезда", es: "Estrella", pt: "Estrela" };
  var HIDE = { zh: "不再提示", en: "Dismiss", ja: "今後表示しない", ko: "다시 보지 않기", fr: "Masquer", de: "Ausblenden", it: "Nascondi", ru: "Скрыть", es: "Ocultar", pt: "Ocultar" };
  // v2/v3 页脚问句 + 两个动作 + v3 确认。
  var FASK = { zh: "觉得好用？", en: "Finding it useful?", ja: "お役に立っていますか？", ko: "유용한가요?", fr: "Utile ?", de: "Hilfreich?", it: "Ti è utile?", ru: "Полезно?", es: "¿Te resulta útil?", pt: "Achou útil?" };
  var STAR_TXT = { zh: "去 GitHub 点个 Star", en: "Star on GitHub", ja: "GitHub でスター", ko: "GitHub 에서 스타", fr: "Une étoile sur GitHub", de: "Stern auf GitHub", it: "Stella su GitHub", ru: "Звезда на GitHub", es: "Danos una estrella", pt: "Dê uma estrela no GitHub" };
  var ISSUE_TXT = { zh: "反馈建议 / 提 issue", en: "Feedback / open an issue", ja: "ご意見・不具合報告", ko: "피드백 / 이슈 열기", fr: "Retour / ouvrir un ticket", de: "Feedback / Issue öffnen", it: "Feedback / apri una issue", ru: "Отзыв / открыть issue", es: "Sugerencias / abrir issue", pt: "Feedback / abrir uma issue" };
  var SUPPORT_TXT = { zh: "我已支持", en: "Supported, thanks", ja: "サポートしました", ko: "지원했습니다", fr: "Déjà soutenu", de: "Unterstützt, danke", it: "Ho già supportato", ru: "Уже поддержал", es: "Ya lo apoyé", pt: "Já apoiei" };

  function lang() {
    var tag = (typeof document !== "undefined" && document.documentElement.lang) || "";
    var low = tag.toLowerCase();
    for (var i = 0; i < LANGS.length; i++) if (low.indexOf(LANGS[i]) === 0) return LANGS[i];
    return "en";
  }
  function repoSlug() {
    var m = REPO_URL.match(/github\.com\/([^/]+\/[^/#?]+)/);
    return m ? m[1] : "drscrewdriver";
  }
  function issuesUrl() { return REPO_URL.replace(/\/+$/, "") + "/issues/new"; }

  var K_V1 = "dsh.star." + STAR_NS + ".dismissed";
  var K_V2 = "dsh.star." + STAR_NS + ".v2.dismissed";
  var K_V3 = "dsh.star." + STAR_NS + ".v3.supported";
  var K_V4 = "dsh.star." + STAR_NS + ".v4.supported";
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k) { try { localStorage.setItem(k, "1"); } catch (e) {} }
  function lsRm(k) { try { if (localStorage.getItem(k) !== null) localStorage.removeItem(k); } catch (e) {} }

  function inject(d, id, css) {
    if (d.getElementById(id)) return;
    var s = d.createElement("style"); s.id = id; s.textContent = css; d.head.appendChild(s);
  }
  function mark(d) {
    var svg = d.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
    var p = d.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("fill", "currentColor"); p.setAttribute("d", MARK);
    svg.appendChild(p); return svg;
  }
  function neutralLink(d) {
    var a = d.createElement("a");
    a.className = "dsh-star-row"; a.href = REPO_URL; a.target = "_blank"; a.rel = "noreferrer";
    a.dataset.starNs = STAR_NS;
    a.appendChild(mark(d));
    var sp = d.createElement("span"); sp.textContent = repoSlug(); a.appendChild(sp);
    return a;
  }
  function footItem(d, tag, text, href) {
    var el = d.createElement(tag); el.className = "dsh-star-ask";
    if (tag === "a" && href) { el.href = href; el.target = "_blank"; el.rel = "noopener noreferrer"; }
    el.textContent = text; return el;
  }
  function footBtn(d, tag, text, href) {
    var el = d.createElement(tag); el.className = "dsh-star-btn";
    if (tag === "a" && href) { el.href = href; el.target = "_blank"; el.rel = "noopener noreferrer"; }
    if (tag === "button") el.type = "button";
    el.textContent = text; return el;
  }
  function dot(d) { var x = d.createElement("span"); x.className = "dsh-star-dot"; x.textContent = "·"; return x; }

  function render(d) {
    var L = lang();
    if (STAR_GEN === "v1") {
      var ROW_S = ".dsh-star-row-s{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:1.5;color:inherit;opacity:.75;margin-top:10px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l2,currentColor)}" +
        ".dsh-star-row-s:hover{opacity:1}.dsh-star-link{display:inline-flex;align-items:center;gap:6px;color:inherit;text-decoration:none}.dsh-star-link:hover{text-decoration:underline}.dsh-star-link svg{width:14px;height:14px;flex:none;display:block}" +
        ".dsh-star-row-s .dsh-star-ask{opacity:.85}.dsh-star-cta,.dsh-star-hide{font:inherit;font-size:11px;line-height:1;padding:4px 9px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;flex:none;opacity:.7}" +
        ".dsh-star-hide{padding:4px 7px}.dsh-star-cta:hover,.dsh-star-hide:hover{opacity:1}.dsh-star-row{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:inherit;text-decoration:none;opacity:.72}.dsh-star-row:hover{opacity:1;text-decoration:underline}.dsh-star-row svg{width:14px;height:14px;flex:none}";
      inject(d, "dsh-star-row-s-style", ROW_S);
      var link = neutralLink(d); link.className = "dsh-star-link";
      if (lsGet(K_V1) === "1") { link.className = "dsh-star-row"; return link; }
      var row = d.createElement("div"); row.className = "dsh-star-row-s";
      row.appendChild(link);
      row.appendChild(footItem(d, "span", ASK[L] || ASK.en));
      var cta = d.createElement("button"); cta.type = "button"; cta.className = "dsh-star-cta"; cta.textContent = "★ " + (CTA[L] || CTA.en);
      cta.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); link.click(); });
      row.appendChild(cta);
      var hide = d.createElement("button"); hide.type = "button"; hide.className = "dsh-star-hide"; hide.textContent = "×";
      hide.title = HIDE[L] || HIDE.en; hide.setAttribute("aria-label", HIDE[L] || HIDE.en);
      hide.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); lsSet(K_V1); if (row.parentNode) { link.className = "dsh-star-row"; row.parentNode.replaceChild(link, row); } });
      row.appendChild(hide);
      return row;
    }
    // v2 / v3 共用页脚样式
    var FOOT = ".dsh-star-foot{font-size:12px;line-height:1.6;color:inherit;opacity:.72;margin-top:10px}.dsh-star-foot:hover{opacity:1}" +
      ".dsh-star-foot .dsh-star-ver{opacity:.6;font-variant-numeric:tabular-nums}.dsh-star-foot .dsh-star-dot{opacity:.4}.dsh-star-foot a{color:inherit;text-decoration:none}.dsh-star-foot a:hover{text-decoration:underline}" +
      ".dsh-star-row{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:inherit;text-decoration:none;opacity:.72}.dsh-star-row:hover{opacity:1;text-decoration:underline}.dsh-star-row svg{width:14px;height:14px;flex:none}";
    if (STAR_GEN === "v2") {
      inject(d, "dsh-star-foot-style", FOOT + ".dsh-star-foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap}");
      var n2 = neutralLink(d);
      lsRm(K_V1); // v2 加载即清 v1 键，不迁值
      if (lsGet(K_V2) === "1") return n2;
      var r2 = d.createElement("div"); r2.className = "dsh-star-foot";
      var v2 = d.createElement("span"); v2.className = "dsh-star-ver"; v2.textContent = "v" + STAR_VERSION; r2.appendChild(v2);
      r2.appendChild(dot(d)); r2.appendChild(footItem(d, "span", FASK[L] || FASK.en));
      var st2 = footItem(d, "a", "⭐ " + (STAR_TXT[L] || STAR_TXT.en), REPO_URL);
      var is2 = footItem(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), issuesUrl());
      r2.appendChild(st2); r2.appendChild(dot(d)); r2.appendChild(is2);
      var collapse2 = function () { lsSet(K_V2); if (r2.parentNode) { n2.className = "dsh-star-row"; r2.parentNode.replaceChild(n2, r2); } };
      st2.addEventListener("click", collapse2); is2.addEventListener("click", collapse2);
      return r2;
    }
    // v4（v3 结构 + 三动作描边胶囊；STAR_GEN 仍为 v3 的仓走本分支即升级为 v4 语义）
    inject(d, "dsh-star-foot-style", FOOT +
      ".dsh-star-foot{display:flex;flex-direction:column;align-items:flex-start;gap:6px;opacity:.85}.dsh-star-foot-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}" +
      ".dsh-star-foot .dsh-star-ask{opacity:.8}" +
      ".dsh-star-btn{display:inline-flex;align-items:center;gap:4px;flex:none;appearance:none;font:inherit;font-size:11px;line-height:1.5;padding:2px 10px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;text-decoration:none;opacity:.75}" +
      ".dsh-star-btn:hover{opacity:1;background:rgba(127,127,127,.12);text-decoration:none}" +
      ".dsh-star-foot-collapsed{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:1.6;color:inherit;opacity:.72;margin-top:10px}" +
      ".dsh-star-foot-collapsed .dsh-star-row{display:inline-flex;align-items:center;gap:7px;color:inherit;text-decoration:none}" +
      ".dsh-star-foot-collapsed a{color:inherit;text-decoration:none}");
    var n3 = neutralLink(d);
    lsRm(K_V3); lsRm(K_V2); lsRm(K_V1); // v4 加载即清三旧键，不迁值
    var iss = issuesUrl();
    if (lsGet(K_V4) === "1") {
      var box = d.createElement("div"); box.className = "dsh-star-foot-collapsed";
      n3.className = "dsh-star-row"; box.appendChild(n3);
      box.appendChild(footBtn(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), iss));
      return box;
    }
    var r3 = d.createElement("div"); r3.className = "dsh-star-foot";
    var l1 = d.createElement("div"); l1.className = "dsh-star-foot-line";
    var v3 = d.createElement("span"); v3.className = "dsh-star-ver"; v3.textContent = "v" + STAR_VERSION; l1.appendChild(v3);
    l1.appendChild(dot(d)); l1.appendChild(footItem(d, "span", FASK[L] || FASK.en));
    l1.appendChild(footBtn(d, "a", "⭐ " + (STAR_TXT[L] || STAR_TXT.en), REPO_URL));
    l1.appendChild(dot(d));
    var sup = d.createElement("button"); sup.type = "button"; sup.className = "dsh-star-btn dsh-star-support"; sup.textContent = SUPPORT_TXT[L] || SUPPORT_TXT.en;
    sup.addEventListener("click", function () {
      lsSet(K_V4);
      if (r3.parentNode) {
        var b = d.createElement("div"); b.className = "dsh-star-foot-collapsed";
        var nn = neutralLink(d); nn.className = "dsh-star-row"; b.appendChild(nn);
        b.appendChild(footBtn(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), iss));
        r3.parentNode.replaceChild(b, r3);
      }
    });
    l1.appendChild(sup);
    var l2 = d.createElement("div"); l2.className = "dsh-star-foot-line";
    l2.appendChild(footBtn(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), iss));
    r3.appendChild(l1); r3.appendChild(l2);
    return r3;
  }

  // 暴露给宿主挂载：返回一个 DOM 元素，由各仓设置卡卡尾 append。
  // 部分仓（如 skill-harbor）的单测会在 Node 里 import 本模块，无 window 时只定义不导出全局。
  var __starApi = { mount: function (doc) { return render(doc || (typeof document !== "undefined" ? document : null)); }, GEN: STAR_GEN, NS: STAR_NS };
  if (typeof window !== "undefined") window.__StarPanel = __starApi;
  if (typeof globalThis !== "undefined") globalThis.__StarPanel = __starApi;
})();
/* __STAR_INLINE_END__ */




function injectStyles() {
  // 令牌表先落：下面所有 --dshh-* 全靠它解析，缺了它整片回落到 inherit。
  ensureHarborTheme()
  if (typeof document === 'undefined') return
  if (document.getElementById(CSS_ID) !== null) return
  const style = document.createElement('style')
  style.id = CSS_ID
  style.textContent = `
    /* 颜色一律只写 --dshh-*（theme.js 注入，浅/暗自动翻转）；
     * 裸 hex 与假令牌名在浅色皮肤上会整片失效 —— 见 theme.js 头注。 */
    /* 高度链（F2，对齐 dsh-mcp-registry 0.3.94 修复）：宿主槽位渲染器在
     * .dshh-mount 与 .dshh-root 之间会插一个匿名 <div>，没有任何规则时该层
     * 是普通 block，.dshh-root 撑到内容高、宿主容器 overflow:hidden 把市场
     * 裁掉且无处滚动（registry 0.3.94 真机 1640×1101 同款）。三层一起约束。 */
    .dshh-mount { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; min-width: 0; min-height: 0; height: 100%; width: 100%; }
    .dshh-mount > div { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; height: 100%; width: 100%; }
    .dshh-root { box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 12px; font-size: 13px; color: var(--dshh-text-1); flex: 1 1 auto; min-height: 0; max-height: 100%; overflow: hidden; }
    .dshh-root > .dshh-body { flex: 1 1 auto; min-height: 0; overflow: auto; }
    .dshh-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--dshh-border); }
    .dshh-tab { padding: 6px 12px; cursor: pointer; border: none; background: transparent; color: var(--dshh-text-2); border-radius: 4px 4px 0 0; }
    .dshh-tab:hover { background: var(--dshh-bg-hover); }
    .dshh-tab[data-active="true"] { background: var(--dshh-bg-card); color: var(--dshh-text-1); font-weight: 600; box-shadow: inset 0 -2px 0 var(--dshh-accent); }
    .dshh-toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: nowrap; }
    .dshh-spacer { flex: 1; }
    .dshh-table { width: 100%; border-collapse: collapse; }
    .dshh-table th, .dshh-table td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--dshh-border); }
    .dshh-state { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
    .dshh-state[data-state="editable"] { background: var(--dshh-ok-bg); color: var(--dshh-ok); }
    .dshh-state[data-state="provider-file"] { background: var(--dshh-warn-bg); color: var(--dshh-warn); }
    .dshh-state[data-state="virtual"] { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
    .dshh-state[data-state="linked"] { background: var(--dshh-info-bg); color: var(--dshh-info); }
    .dshh-shadowed { opacity: 0.55; }
    .dshh-shadow-tag { font-size: 11px; color: var(--dshh-warn); }
    .dshh-btn { padding: 3px 8px; border-radius: 3px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: inherit; cursor: pointer; }
    .dshh-btn:hover:not(:disabled) { background: var(--dshh-bg-hover); }
    .dshh-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .dshh-empty { padding: 24px; text-align: center; color: var(--dshh-text-3); }
    .dshh-verdict { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
    .dshh-verdict[data-v="ok"] { background: var(--dshh-ok-bg); color: var(--dshh-ok); }
    .dshh-verdict[data-v="warn"] { background: var(--dshh-warn-bg); color: var(--dshh-warn); }
    .dshh-verdict[data-v="fail"] { background: var(--dshh-danger-bg); color: var(--dshh-danger); }
    .dshh-verdict[data-v="skipped"] { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
    /* 卡片衬底：浅主题下这是真白卡 + lv1 投影（原先 transparent 等于没有）。 */
    .dshh-dup-panel { border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 10px; margin-bottom: 12px; }
    .dshh-dup-heading { font-weight: 600; margin-bottom: 8px; color: var(--dshh-text-1); }
    .dshh-dup-group { margin-bottom: 10px; }
    .dshh-dup-group:last-child { margin-bottom: 0; }
    .dshh-dup-title { font-size: 12px; color: var(--dshh-text-3); margin-bottom: 4px; }
    .dshh-dup-row { display: flex; align-items: center; gap: 6px; padding: 3px 0; font-size: 12px; }
    .dshh-dup-meta { color: var(--dshh-text-3); }
    .dshh-dup-winner { color: var(--dshh-ok); font-weight: 600; }
    /* [hidden] 必须能真的藏起来：下面 .dshh-drop-row 等规则带作者样式的 display:flex，
     * 优先级高于 UA 的 [hidden]{display:none} —— 不补这条 !important，拖入区的
     * 「目标根/方式/应用/取消」会在还没预览时就摆在桌上（真机 desktop 看到的空下拉）。 */
    .dshh-root [hidden] { display: none !important; }
    .dshh-drop { border: 1px dashed var(--dshh-border-strong); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 10px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 8px; }
    .dshh-drop-title { font-weight: 600; color: var(--dshh-text-1); }
    .dshh-drop-area { padding: 16px; text-align: center; border-radius: 6px; background: var(--dshh-bg-inset); color: var(--dshh-text-2); cursor: pointer; }
    .dshh-drop-area:hover, .dshh-drop-hot { outline: 2px solid var(--dshh-accent); color: var(--dshh-text-1); }
    .dshh-drop-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .dshh-drop-input { flex: 1; min-width: 160px; padding: 4px 8px; border-radius: 4px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: var(--dshh-text-1); }
    .dshh-drop-card { border: 1px solid var(--dshh-border); background: var(--dshh-bg-inset); border-radius: 6px; padding: 8px; font-size: 12px; }
    .dshh-drop-skill { padding: 2px 0; }
    .dshh-drop-findings, .dshh-drop-note { color: var(--dshh-text-3); }
    .dshh-drop-warns { margin: 4px 0; padding-left: 18px; color: var(--dshh-warn); }
    .dshh-drop-msg { min-height: 16px; font-size: 12px; color: var(--dshh-text-2); }
    .dshh-btn-primary { border-color: var(--dshh-accent); color: var(--dshh-accent); font-weight: 600; }
    .dshh-btn-primary:hover:not(:disabled) { background: var(--dshh-accent); color: #fff; }
    .dshh-market { display: flex; flex-direction: column; gap: 10px; }
    .dshh-market .dshh-input, .dshh-market .dshh-select { padding: 4px 8px; border-radius: 4px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: var(--dshh-text-1); }
    .dshh-market-status { font-size: 11px; color: var(--dshh-text-3); }
    .dshh-market-list { display: flex; flex-direction: column; gap: 6px; }
    .dshh-market-row { border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
    .dshh-market-name { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; }
    .dshh-market-badges { display: flex; gap: 4px; flex-wrap: wrap; }
    .dshh-market-desc { font-size: 12px; color: var(--dshh-text-2); }
    .dshh-market-detail { border: 1px solid var(--dshh-border); background: var(--dshh-bg-inset); border-radius: 6px; padding: 8px; }
    .dshh-market-body { max-height: 320px; overflow: auto; white-space: pre-wrap; font-size: 11px; margin: 0; }
    .dshh-mkt-preview { border: 1px solid var(--dshh-border); border-left: 3px solid var(--dshh-accent); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
    .dshh-mkt-preview-head { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; font-size: 12px; }
    .dshh-mkt-preview-list { margin: 0; padding-left: 18px; font-size: 11px; color: var(--dshh-text-2); }
    .dshh-mkt-warns { margin: 2px 0; padding-left: 18px; font-size: 11px; color: var(--dshh-warn); }
    .dshh-mkt-actions { display: flex; gap: 6px; align-items: center; }
    .dshh-market-installs { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid var(--dshh-border); padding-top: 8px; }
    .dshh-state-unknown { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
    .dshh-vault { display: flex; flex-direction: column; gap: 10px; }
    .dshh-vault .dshh-select { padding: 4px 8px; border-radius: 4px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: var(--dshh-text-1); }
    .dshh-vault-matrix { overflow-x: auto; }
    .dshh-vault-table th { white-space: nowrap; font-size: 11px; color: var(--dshh-text-3); }
    .dshh-vault-col { text-align: center !important; }
    .dshh-vault-table td { vertical-align: top; }
    .dshh-vault-cell { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
    .dshh-vault-cell[data-state="direct"] { background: var(--dshh-ok-bg); color: var(--dshh-ok); }
    .dshh-vault-cell[data-state="shadow"] { background: var(--dshh-info-bg); color: var(--dshh-info); }
    .dshh-vault-cell[data-state="missing"] { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
    .dshh-vault-cell[data-state="dangling"] { background: var(--dshh-danger-bg); color: var(--dshh-danger); }
    .dshh-vault-cell[data-state="occupied"] { background: var(--dshh-warn-bg); color: var(--dshh-warn); }
    .dshh-vault-tag { font-size: 11px; color: var(--dshh-text-3); margin-left: 4px; }
    .dshh-vault-source-label { font-size: 11px; color: var(--dshh-text-3); margin-left: 6px; }
    .dshh-vault-source { display: inline-block; font-size: 11px; margin-left: 3px; padding: 0 5px; border-radius: 999px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-inset); color: var(--dshh-text-2); }
    .dshh-vault-name { font-weight: 600; color: var(--dshh-text-1); }
    .dshh-vault-plan { border: 1px solid var(--dshh-border); border-left: 3px solid var(--dshh-accent); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
  `
  document.head.appendChild(style)
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') node.className = value
    else if (key.startsWith('data-')) node.setAttribute(key, value)
    else if (key === 'text') node.textContent = value
    else if (key === 'onClick') node.addEventListener('click', value)
    else node.setAttribute(key, value)
  }
  for (const child of children) node.append(child)
  return node
}

/**
 * 创建面板。返回 { node, destroy }。
 * @param {{ lang?: string }} options
 */
export function createPanel(options = {}) {
  const lang = options.lang ?? 'zh'
  const t = dict(lang)
  // 真源仍是模块级 api；开注入点只为让单测能拿假服务端复现启动竞态
  const api = options.api ?? defaultApi
  const retryDelayMs = options.retryDelayMs ?? 1_200

  injectStyles()

  let tab = 'overview'
  let state = { skills: [], duplicates: [], totals: {}, disabled: [], roots: [], audit: null, budget: null, error: null }
  let destroyed = false

  const root = el('div', { className: 'dshh-root' })
  const tabsBar = el('div', { className: 'dshh-tabs' })
  const body = el('div', { className: 'dshh-body' })
  // 拖入区（rc.3）：挂在 overview 顶部；refresh 为函数声明，提升可用
  const dropzone = createDropzone({ api, t, refresh })
  // 市场区（`0.9.0-rc.0`）：只读目录浏览，首次切到该 tab 时才拉
  const market = createMarketSection({ api, t, lang })
  let marketLoaded = false
  // 统筹区（`0.9.0-rc.7`）：跨 agent 矩阵 + 收编向导；后端路由 0.8.0-rc.0/rc.1 就有，此前前端零入口
  const vault = createVaultSection({ api, t })
  let vaultLoaded = false

  const tabs = [
    ['overview', t.tabOverview],
    ['audit', t.tabAudit],
    ['budget', t.tabBudget],
    ['market', t.tabMarket],
    ['vault', t.tabVault],
  ]

  function renderTabs() {
    tabsBar.replaceChildren(
      ...tabs.map(([id, label]) =>
        el('button', {
          className: 'dshh-tab',
          'data-active': String(tab === id),
          text: label,
          onClick: () => {
            tab = id
            void refresh()
          },
        }),
      ),
    )
  }

  function renderOverview() {
    const hasSkills = state.skills.length > 0
    const hasDisabled = Array.isArray(state.disabled) && state.disabled.length > 0
    const parts = [dropzone.node]
    if (!hasSkills && !hasDisabled) {
      parts.push(el('div', { className: 'dshh-empty', text: t.noSkills }))
      return el('div', {}, parts)
    }

    parts.push(hasSkills && state.duplicates.length > 0 ? renderDuplicates() : el('span', {}))
    parts.push(hasSkills ? renderTable() : el('span', {}))
    // 禁用库：入口搬进 .disabled/ 后不在上面的列表里，单独区块给出「取消禁用 / 清理入口」
    parts.push(renderDisabled())
    return el('div', {}, parts)
  }

  /**
   * 禁用库区块（rc.0）：列出各根 `.disabled/` 里的条目，给恢复（enable，move 回）与
   * 清理（DELETE /link/disabled，永久删）。标 unknown-disabled（无 tombstone 迁移）与
   * orphan（链接目标已失效）。
   */
  function renderDisabled() {
    const list = state.disabled
    if (!Array.isArray(list) || list.length === 0) return el('span', {})

    const rows = list.map(entry => {
      const label = entry.name || entry.dirName
      const handle = entry.name || entry.dirName
      const badges = []
      if (entry.unknown === true) {
        badges.push(el('span', { className: 'dshh-state', 'data-state': 'unknown', text: t.disabledUnknown }))
      }
      if (entry.mode === 'link' && !entry.targetRealpath) {
        badges.push(el('span', { className: 'dshh-state', 'data-state': 'orphan', text: t.disabledOrphan }))
      }
      return el('tr', {}, [
        el('td', { text: label }),
        el('td', { text: entry.mode === 'link' ? t.disabledModeLink : t.disabledModeCopy }),
        el('td', {}, badges.length > 0 ? badges : [el('span', { text: '—' })]),
        el('td', {}, [
          el('button', {
            className: 'dshh-btn',
            text: t.actionRestore,
            onClick: async () => {
              try {
                await api.enableLink(handle)
                await refresh()
              } catch (error) {
                state.error = error.message
                render()
              }
            },
          }),
          document.createTextNode(' '),
          el('button', {
            className: 'dshh-btn',
            text: t.actionClearDisabled,
            onClick: async () => {
              if (!window.confirm(t.clearDisabledConfirm)) return
              try {
                await api.clearDisabled(handle)
                await refresh()
              } catch (error) {
                state.error = error.message
                render()
              }
            },
          }),
        ]),
      ])
    })

    return el('div', { className: 'dshh-dup-panel' }, [
      el('div', { className: 'dshh-dup-heading', text: t.disabledSection }),
      el('table', { className: 'dshh-table' }, [el('tbody', {}, rows)]),
    ])
  }

  /**
   * 遮蔽关系树：一组同名技能按 rank 升序竖排，
   * 胜者标「胜出」，其余标注被谁压住。
   */
  function renderDuplicates() {
    const groups = state.duplicates.map(group => {
      // 从 skills 里捞出该组的全部条目（list 已按 rank 排序）
      const entries = state.skills
        .filter(skill => skill.name.toLowerCase() === group.name.toLowerCase())
        .sort((a, b) => a.rank - b.rank)

      const rows = entries.map((skill, index) => {
        const isWinner = index === 0
        return el('div', {
          className: isWinner ? 'dshh-dup-row' : 'dshh-dup-row dshh-shadowed',
          style: `padding-left:${index * 16}px`,
        }, [
          el('span', { text: isWinner ? '▼ ' : '  └ ' }),
          el('span', { text: `${skill.name} ` }),
          el('span', { className: 'dshh-dup-meta', text: `${sourceLabel(t, skill.source)} (rank ${skill.rank})` }),
          isWinner
            ? el('span', { className: 'dshh-dup-winner', text: ` — ${t.winner}` })
            : el('span', { className: 'dshh-shadow-tag', text: ` — ${t.shadowedBy}` }),
        ])
      })

      return el('div', { className: 'dshh-dup-group' }, [
        el('div', { className: 'dshh-dup-title', text: `${t.duplicateGroup}: ${group.name}` }),
        ...rows,
      ])
    })

    return el('div', { className: 'dshh-dup-panel' }, [
      el('div', { className: 'dshh-dup-heading', text: t.duplicateGroup }),
      ...groups,
    ])
  }

  function renderTable() {
    const rows = state.skills.map(skill => {
      // 松散判空：缺键的条目（旧服务端 / 假回包）也给读成未遮蔽。
      // 写 `!== null` 时 `undefined !== null` 为真 → 下一行直接读 undefined.source 抛穿整张表。
      const shadowed = skill.shadowedBy != null
      const cells = [
        el('td', { text: skill.name }),
        el('td', { text: sourceLabel(t, skill.source) }),
        el('td', { text: String(skill.rank) }),
        el('td', {}, [
          el('span', {
            className: 'dshh-state',
            'data-state': skill.fileState,
            text: FILE_STATE_LABEL[skill.fileState] ?? skill.fileState,
          }),
        ]),
        el('td', { text: skill.modelInvocable ? '✓' : '—' }),
        el('td', { text: String(skill.announcementChars) }),
        el('td', {}, [
          shadowed
            ? el('span', { className: 'dshh-shadow-tag', text: `${t.shadowedBy}: ${skill.shadowedBy.source}` })
            : buildActions(skill),
        ]),
      ]
      return el('tr', { className: shadowed ? 'dshh-shadowed' : '' }, cells)
    })

    return el('div', {}, [
      el('table', { className: 'dshh-table' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { text: t.colName }),
            el('th', { text: t.colSource }),
            el('th', { text: t.colRank }),
            el('th', { text: t.colState }),
            el('th', { text: t.colModel }),
            el('th', { text: t.colChars }),
            el('th', { text: t.colActions }),
          ]),
        ]),
        el('tbody', {}, rows),
      ]),
    ])
  }

  function buildActions(skill) {
    // 链接态：只提供「禁用」（move 进 .disabled/）+「删除链接」。绝不提供内容写入。
    // 禁用后的条目从列表消失，改由「禁用库」区块承载恢复/清理。
    if (skill.fileState === 'linked') {
      if (skill.canDisable !== true) return el('span', {})
      const deleteBtn = el('button', {
        className: 'dshh-btn',
        text: t.actionDeleteLink,
        onClick: async () => {
          // 确认文案必须强调「只删链接，不删目标」（R1 语义约束）
          if (!window.confirm(t.linkDeleteConfirm)) return
          try {
            await api.deleteLink(skill.name)
            await refresh()
          } catch (error) {
            state.error = error.message
            render()
          }
        },
      })
      return el('span', {}, [
        el('button', {
          className: 'dshh-btn',
          text: t.actionDisableLink,
          onClick: async () => {
            if (!window.confirm(t.linkDisableConfirm)) return
            try {
              await api.disableLink(skill.name)
              await refresh()
            } catch (error) {
              state.error = error.message
              render()
            }
          },
        }),
        document.createTextNode(' '),
        deleteBtn,
        el('span', { className: 'dshh-shadow-tag', text: skill.linkTarget ? ` → ${skill.linkTarget}` : '' }),
      ])
    }

    // provider-file / virtual 一律不渲染写控件
    if (!skill.writable) return el('span', {})

    const toggle = el('button', {
      className: 'dshh-btn',
      text: skill.modelInvocable ? t.actionDisable : t.actionEnable,
      onClick: async () => {
        try {
          await api.setEnabled(skill.path, !skill.modelInvocable)
          await refresh()
        } catch (error) {
          state.error = error.message
          render()
        }
      },
    })

    const remove = el('button', {
      className: 'dshh-btn',
      text: t.actionDelete,
      onClick: async () => {
        if (!window.confirm(t.deleteConfirm)) return
        try {
          await api.remove(skill.path)
          await refresh()
        } catch (error) {
          state.error = error.message
          render()
        }
      },
    })

    return el('span', {}, [toggle, document.createTextNode(' '), remove])
  }

  function renderAudit() {
    if (state.audit === null) return el('div', { className: 'dshh-empty', text: t.loading })
    const rows = state.audit.results.map(result =>
      el('tr', {}, [
        el('td', { text: result.name }),
        el('td', {}, [el('span', { className: 'dshh-verdict', 'data-v': result.verdict, text: verdictLabel(t, result.verdict) })]),
        el('td', {
          text: result.findings.map(f => `${f.rule} ${f.message}`).join('; ') || result.reason || '',
        }),
      ]),
    )
    const totals = state.audit.totals
    return el('div', {}, [
      el('div', { className: 'dshh-toolbar' }, [
        el('span', { text: `${t.auditOk}: ${totals.ok}` }),
        el('span', { text: `${t.auditWarn}: ${totals.warn}` }),
        el('span', { text: `${t.auditFail}: ${totals.fail}` }),
        el('span', { text: `${t.auditSkipped}: ${totals.skipped}` }),
      ]),
      el('table', { className: 'dshh-table' }, [
        el('thead', {}, [el('tr', {}, [
          el('th', { text: t.colName }),
          el('th', { text: t.tabAudit }),
          el('th', { text: t.colActions }),
        ])]),
        el('tbody', {}, rows),
      ]),
    ])
  }

  function renderBudget() {
    if (state.budget === null) return el('div', { className: 'dshh-empty', text: t.loading })
    const budget = state.budget
    return el('div', {}, [
      el('div', { className: 'dshh-toolbar' }, [
        el('span', { text: `${t.budgetTotal}: ${budget.total} chars` }),
        el('span', { text: `${t.budgetAnnounced}: ${budget.announcedTotal} chars (${budget.announcedCount})` }),
        el('span', { text: `${t.budgetSkipped}: ${budget.skippedTotal} chars (${budget.skippedCount})` }),
      ]),
      budget.overLimit.length > 0
        ? el('ul', {}, budget.overLimit.map(row =>
            el('li', { text: `${row.name}: ${row.chars} > ${budget.perSkillLimit} (${t.budgetOverLimit})` }),
          ))
        : el('span', {}),
    ])
  }

  function render() {
    if (destroyed) return
    renderTabs()
    body.replaceChildren(
      state.error !== null ? el('div', { className: 'dshh-empty', text: state.error }) : el('span', {}),
      tab === 'overview' ? renderOverview()
        : tab === 'audit' ? renderAudit()
        : tab === 'budget' ? renderBudget()
        : tab === 'market' ? market.node
        : vault.node,
    )
  }

  /**
   * 总览取数。**成功且拿到条目才回 true**（供首屏重试判定）。
   * 异常只记进 `state.error` 不外抛 —— 否则首屏重试会被外层 catch 提前掉掉。
   */
  async function fetchOverview() {
    try {
      const [data, disabledInfo] = await Promise.all([
        api.list(),
        // 禁用库是独立清单（数组）；取不到不影响列表（降级为空）
        api.listDisabled().catch(() => ({ disabled: [] })),
      ])
      state.skills = data.skills ?? []
      state.disabled = Array.isArray(disabledInfo?.disabled) ? disabledInfo.disabled : []
      state.duplicates = data.duplicates ?? []
      state.totals = data.totals ?? {}
      // 根清单交给拖入区：目标根下拉在首次预览前就得有内容（/list 本地读盘，零网络）
      state.roots = Array.isArray(data.roots) ? data.roots : []
      dropzone.setRoots(state.roots)
      state.error = null
      return state.skills.length > 0
    } catch (error) {
      state.error = error?.message ?? String(error)
      return false
    }
  }

  async function refresh() {
    state.error = null
    render()
    try {
      if (tab === 'overview') {
        // 首屏竞态：面板可能 mount 得比宿主路由就绪更早（Electron 下还要等 dsh-app:// 协议
        // 处理器挂上），那一次 /list 要么挂住要么回空表 —— 真机表现为「没有找到技能」且
        // 不报错。给三次有界重试：拿到条目就停，确实没条目也只是多等两拍。
        for (let attempt = 0; attempt < 3; attempt += 1) {
          if (await fetchOverview()) break
          if (attempt < 2) await new Promise(resolve => setTimeout(resolve, retryDelayMs))
        }
      } else if (tab === 'audit') {
        state.audit = await api.audit()
      } else if (tab === 'market') {
        // 市场区自管内部状态；首次进入才拉（缓存命中时后端零网络）。
        // 闸门只能在**成功之后**关：market.load() 自己吞异常从不抛，把置位写在 await 之前
        // 等于「试过一次就永不重试」——启动期抢跑失败一次就永久停在「加载中…」、切 tab 也救不回来
        // （真机 desktop 才暴露，农场格因为都是等宿主就绪后才开面板，从没踩到）。
        if (!marketLoaded) marketLoaded = await market.load()
      } else if (tab === 'vault') {
        // 同市场区：闸门只能在成功后关，失败时切回该 tab 还能重试
        if (!vaultLoaded) vaultLoaded = await vault.load()
      } else {
        state.budget = await api.budget()
      }
    } catch (error) {
      state.error = error.message
    }
    render()
  }

  root.append(tabsBar, body)
  // star 快车道行（内联手写，_tools/star-row 阶梯；改本段无效，回 gens/inline.star-panel.js 真源）
  try {
    const starApi = (typeof window !== "undefined" && window.__StarPanel) || (typeof globalThis !== "undefined" && globalThis.__StarPanel)
    if (starApi) { const n = starApi.mount(); if (n) root.append(n) }
  } catch (e) { /* 面板挂载失败不影响主功能 */ }
  void refresh()

  return {
    node: root,
    destroy() {
      destroyed = true
      root.remove()
    },
  }
}

function sourceLabel(t, source) {
  const map = {
    'project-dsh': t.sourceProjectDsh,
    'project-agents': t.sourceProjectAgents,
    runtime: t.sourceRuntime,
    custom: t.sourceCustom,
    'user-dsh': t.sourceUserDsh,
    'user-agents': t.sourceUserAgents,
    bundled: t.sourceBundled,
  }
  return map[source] ?? source
}

function verdictLabel(t, verdict) {
  const map = { ok: t.auditOk, warn: t.auditWarn, fail: t.auditFail, skipped: t.auditSkipped }
  return map[verdict] ?? verdict
}
