/* BoOrbit · emoji-unify.js (06.12.2026) — однакові емодзі на всіх платформах.
   Проблема: емодзі малює система (Apple на Mac, Microsoft на Windows, Google на Android), тому медалі,
   кубки, 👤 і прапори в різних людей виглядали по-різному. Рішення: замість системного символу сайт показує
   картинку Noto (Google) з одного атласу assets/emoji/atlas.webp (+ atlas.json — де яка клітинка).
   Як працює:
   - знаходить КОЛЬОРОВІ емодзі в текстових вузлах сторінки (включно з тими, що JS домальовує пізніше —
     MutationObserver) і загортає кожне в <span class="emj">; сам символ лишається всередині спана (просто
     схований), тож копіювання тексту, textContent і читалки екрана працюють як раніше;
   - не чіпає <script>, <style>, <textarea>, <option>, <select>, <input>, <title>, SVG, [contenteditable],
     [data-noemoji]; підказки (title="…"), placeholder, alert() лишаються системними;
   - емодзі, якого нема в атласі (або атлас не завантажився), лишається звичайним символом — нічого не ламається;
   - текстові символи ✓ ✕ ★ ☆ ⚙ (без FE0F) не чіпає.
   Налагодження: додати до адреси ?emoji=off — вимкне підміну (для порівняння з системними емодзі);
   window.BO_EMOJI_OFF=true до підключення скрипта — те саме.
   Нові емодзі в HTML/JS чи в даних бази → python3 tools/build_emoji_atlas.py (перезбирає атлас) і залити assets/emoji/.
   Перевірка, що всі емодзі сайту є в атласі: python3 tools/build_emoji_atlas.py --check.
   Бізнес-логіка й межі — bobet/docs/БІЗНЕС-ЛОГІКА-Емодзі-Noto-unify.md. */
(function(){
  'use strict';
  if (window.__boEmojiUnify || window.BO_EMOJI_OFF || /[?&]emoji=off\b/.test(location.search)) return;
  window.__boEmojiUnify = true;

  var cs = document.currentScript;
  var DIR = (cs && cs.src) ? cs.src.replace(/[^\/]*$/, '') + 'emoji/' : 'assets/emoji/';
  var RE;
  try {
    RE = new RegExp(
      '(?:\\p{Regional_Indicator}{2}|[#*0-9]\\uFE0F?\\u20E3|' +
      '(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)\\p{Emoji_Modifier}?' +
      '(?:\\u200D(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic})\\uFE0F?\\p{Emoji_Modifier}?)*)', 'gu');
  } catch (e) { return; }   // старий браузер без \p{…} — лишаємо системні емодзі

  var SKIP = {SCRIPT:1, STYLE:1, TEXTAREA:1, OPTION:1, SELECT:1, INPUT:1, TITLE:1, NOSCRIPT:1, IMG:1, SVG:1, CANVAS:1};
  var MAP = null;   // {key: index}
  var COLS = 1;

  function keyOf(seq){
    var out = [];
    for (var ch of seq) { var h = ch.codePointAt(0).toString(16); if (h !== 'fe0f') out.push(h); }
    return out.join('-');
  }
  function skip(node){
    for (var p = node.parentNode; p && p.nodeType === 1; p = p.parentNode) {
      if (SKIP[p.nodeName.toUpperCase()]) return true;
      if (p.isContentEditable) return true;
      if (p.classList && p.classList.contains('emj')) return true;
      if (p.hasAttribute && p.hasAttribute('data-noemoji')) return true;
    }
    return false;
  }
  function mk(seq, idx){
    var s = document.createElement('span');
    s.className = 'emj';
    s.style.cssText = '--x:' + (idx % COLS) + ';--y:' + Math.floor(idx / COLS);
    s.textContent = seq;
    return s;
  }
  function fixText(tn){
    var s = tn.nodeValue; if (!s) return;
    RE.lastIndex = 0;
    var m, last = 0, frag = null;
    while ((m = RE.exec(s)) !== null) {
      var idx = MAP[keyOf(m[0])];
      if (idx === undefined) continue;                 // нема в атласі — лишаємо символ
      if (!frag) { if (skip(tn)) return; frag = document.createDocumentFragment(); }
      if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
      frag.appendChild(mk(m[0], idx));
      last = m.index + m[0].length;
    }
    if (!frag) return;
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    tn.parentNode.replaceChild(frag, tn);
  }
  function scan(root){
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && SKIP[root.nodeName.toUpperCase()]) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) fixText(list[i]);
  }

  var pending = [], timer = 0;
  var obs = new MutationObserver(function(muts){
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'characterData') pending.push(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) pending.push(m.addedNodes[j]);
    }
    if (!timer) timer = setTimeout(flush, 30);
  });
  function watch(){ obs.observe(document.body, {childList:true, subtree:true, characterData:true}); }
  function flush(){
    timer = 0; obs.disconnect();
    var list = pending; pending = [];
    for (var i = 0; i < list.length; i++) { if (list[i].isConnected) scan(list[i]); }
    watch();
  }

  function activate(meta, url){
    MAP = meta.k; COLS = meta.cols;
    var st = document.createElement('style');
    /* Розмір емодзі: --s = 1em + 0.18·min(1em, 12px). Для тексту (≤12–16 px) це ≈1.18em — як було; для великих
       (медалі на полицях вітрини, ≈40+ px) — ≈1.05em, бо Noto заповнює клітинку щільніше за Apple і при 1.18em
       виглядав на ≈20 % більшим (06.12.2026, Богдан). Міняти «.18» і «12px» — тут. */
    var em = 'var(--s)', sz = 'calc(1em + .18 * min(1em, 12px))';
    try { if (!(window.CSS && CSS.supports && CSS.supports('width', sz))) sz = '1.18em'; } catch (e) { sz = '1.18em'; }   // браузер без min() — старий множник
    st.textContent =
      '.emj{--cols:' + meta.cols + ';--rows:' + meta.rows + ';--s:' + sz + ';display:inline-block;width:' + em + ';height:' + em + ';' +
      'vertical-align:-.24em;margin:0 .03em;overflow:hidden;white-space:nowrap;text-indent:-100em;' +
      'background:url("' + url + '") no-repeat;' +
      'background-size:calc(var(--cols)*' + em + ') calc(var(--rows)*' + em + ');' +
      'background-position:calc(var(--x)*-1*' + em + ') calc(var(--y)*-1*' + em + ')}';
    (document.head || document.documentElement).appendChild(st);
    scan(document.body); watch();
  }
  function boot(){
    fetch(DIR + 'atlas.json').then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(function(meta){
      var url = DIR + 'atlas.webp?v=' + meta.v, im = new Image();
      im.onload = function(){ activate(meta, url); };   // поки атлас не завантажився — лишаються системні емодзі
      im.src = url;
    }).catch(function(){});
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
