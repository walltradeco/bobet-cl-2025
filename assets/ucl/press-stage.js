// =====================================================================
//  News & Press кабінету Турніру (SQL 681–684). Вкладка + вікно з одним питанням при вході.
//  Правиться press-stage.js / press-stage.css (їх бере tournament-test.html); press.js / press.css — бойова копія, пише tools/promote.py.
//  Підключає кабінет Турніру: createPress({...}) → { on, todo, load, view, popup }.
//  Немає функцій у базі, файла чи прапора «Преса» → on = false: вкладки просто немає, кабінет працює далі.
//  Бізнес-логіка: bobet/docs/БІЗНЕС-ЛОГІКА-News-Press-Думки-Репортери-19.08.md, розділ «Преса ЛЧ».
// =====================================================================
const POPUP_EVERY = 6 * 3600 * 1000;      // вікно — не частіше ніж раз на 6 годин
const MAX = 500;                          // та сама межа в базі (_tpress_answer_block)
const PAGE = 10;                          // скільки відповідей стрічка показує одразу; решта — кнопкою «Ще»
const SLOT = { intro: 'Знайомство', pre_personal: 'Перед матчами', post: 'Після матчів' };

export function createPress({ sb, S, $, esc, fmtDeadline, until, go, renderTabs, closeModal, flash, errText, focusMark }) {
  const P = { on: false, todo: false, load, view, popup };
  let root = null, st = null, mine = [], feed = [], day = null, missing = false, shown = PAGE;
  const drafts = {}, editing = new Set();

  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL(/press-stage/.test(import.meta.url) ? './press-stage.css' : './press.css', import.meta.url).href;
  document.head.append(css);

  const open = () => mine.filter(q => q.is_open);
  const plural = (n, a, b, c) => { const x = n % 100, y = n % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y >= 2 && y <= 4 ? b : c; };

  // Стан преси й мої питання. Викликається при кожному вході в етап; помилка не зупиняє кабінет.
  async function load(rootKey) {
    if (rootKey !== root) { root = rootKey; st = null; mine = []; feed = []; day = null; shown = PAGE; P.on = P.todo = false; }
    if (missing) return;
    try {
      const { data, error } = await sb.rpc('tpress_status', { p_root: rootKey });
      if (error) { missing = error.code === 'PGRST202'; if (missing) P.on = false; return; }     // функції ще немає в базі: більше не питаємо; збій — вкладка лишається, як була
      if (rootKey !== root) return;
      st = data; P.on = !!(data && data.on);
      if (P.on) await loadMine();
    } catch (e) { console.warn('press:', e); }            // вкладка є, а питання вона прочитає сама — або скаже про збій
  }
  async function loadMine() {
    const key = root;
    const { data, error } = await sb.from('tpress_my').select('*').eq('root_key', key).order('resolve_at').order('created_at');
    if (error) throw error;
    if (key !== root) return;
    mine = data || []; P.todo = open().length > 0;
  }
  async function loadFeed() {
    const key = root;
    const { data, error } = await sb.from('tpress_feed').select('*').eq('root_key', key).order('day_no', { ascending: false }).order('created_at', { ascending: false }).limit(1000);
    if (error) throw error;
    if (key === root) feed = data || [];
  }

  // ── вкладка ──
  async function view() {
    const key = root;
    await Promise.all([loadMine(), loadFeed()]);
    if (S.tab === 'press' && key === root) { renderTabs(); draw(); }
  }

  function draw() {
    keepDrafts();
    const o = open(), mod = mine.filter(q => !q.is_open && q.can_edit);
    $('view').innerHTML = `
      <section class="pr-sec" aria-labelledby="pr-h1">
        <h2 id="pr-h1">Твої питання${o.length ? ` <span class="pr-n">${o.length}</span>` : ''}</h2>
        ${o.length ? '' : `<p class="pr-empty">${emptyText()}</p>`}
        <div class="pr-qs">${o.map(q => card(q)).join('')}</div>
        ${mod.length ? `<details class="pr-mod"${mod.some(q => editing.has(q.id)) ? ' open' : ''}><summary>Відповіді, які ще можна змінити · ${mod.length}</summary><div class="pr-qs">${mod.map(q => editing.has(q.id) ? card(q) : doneCard(q)).join('')}</div></details>` : ''}
      </section>
      <section class="pr-sec" aria-labelledby="pr-h2"><h2 id="pr-h2">Стрічка</h2>${feedHtml()}</section>`;
    bind($('view'), draw);
    $('view').querySelectorAll('[data-pr-day]').forEach(b => { b.onclick = () => { day = +b.dataset.prDay; shown = PAGE; draw(); const c = $('view').querySelector('[data-pr-day][aria-current="true"]'); if (c) c.focus({ preventScroll: true }); }; });
    const more = $('view').querySelector('[data-pr-more]');
    if (more) more.onclick = () => {                       // фокус — на першу з доданих відповідей: кнопка могла зникнути
      const seen = new Set([...$('view').querySelectorAll('[data-pr-a]')].map(x => x.dataset.prA));
      shown += PAGE; draw();
      const f = [...$('view').querySelectorAll('[data-pr-a]')].find(x => !seen.has(x.dataset.prA));
      if (f) f.focus({ preventScroll: true });
    };
    const row = $('view').querySelector('.pr-days'), cur = row && row.querySelector('[aria-current="true"]');
    if (cur) row.scrollLeft = Math.max(0, cur.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2);
  }

  // Чому питань немає і коли їх чекати
  function emptyText() {
    if (!S.me) return 'Тебе немає в складі цього етапу, тому питань не буде. Новини й відповіді учасників — нижче.';     // адмін сайту поза складом
    if (S.myOut) return 'Ти вже не граєш у цьому Турнірі, тому нових питань не буде. Новини й відповіді учасників — нижче.';     // виведено (810)
    const w = st && st.waiting, n = st && st.next, out = [];
    if (w) out.push(w.bonus_open ? `Преса за «${esc(w.title)}» вийде, коли закриють усі питання Bonus.` : `Преса за «${esc(w.title)}» вийде: ${esc(fmtDeadline(w.release_at))}.`);
    if (n && !n.closed) out.push(mine.some(q => q.slot === 'pre_personal' && q.day_title === n.title) ? 'На всі питання вже є відповідь.' : `Питання перед «${esc(n.title)}» прийде, коли підтвердиш прогнози на цей день.`);
    else if (n) out.push(`«${esc(n.title)}» ще грається. Питання прийдуть, коли порахують результати.`);
    return out.join(' ') || 'Нових питань немає.';
  }

  const head = (q) => `<div class="pr-meta"><span class="pr-rep">${esc(q.reporter_emoji || '🎤')} ${esc(q.reporter || 'Репортер')}</span><span>${SLOT[q.slot] || 'Преса'} · ${esc(q.day_title)}</span></div>`;
  // Матч, про який питання: підписуємо, лише якщо обох команд немає в самому тексті
  const about = (q, text) => { const t = String(text || '').toLowerCase(), h = q.match_home, a = q.match_away; return h && a && !(t.includes(h.toLowerCase()) && t.includes(a.toLowerCase())) ? `${esc(h)} – ${esc(a)}` : ''; };
  const matchLine = (q) => { const m = about(q, q.body); return m ? `<p class="pr-match">Матч: ${m}</p>` : ''; };
  function card(q) {
    const v = drafts[q.id] ?? q.answer ?? '', left = until(q.resolve_at), id = 'pr-ta-' + q.id;
    return `<article class="pr-q" data-pr-card="${q.id}">${head(q)}
      <label class="pr-text" for="${id}">${esc(q.body)}</label>${matchLine(q)}
      <textarea id="${id}" class="pr-ta" data-pr-ta="${q.id}" rows="3" maxlength="${MAX}" placeholder="Твоя відповідь">${esc(v)}</textarea>
      <div class="pr-err" role="alert"></div>
      <div class="pr-act"><button class="btn primary" data-pr-send="${q.id}">${q.answer ? 'Зберегти' : 'Відповісти'}</button>
        <button class="btn ghost" data-pr-skip="${q.id}">Не хочу відповідати</button>
        <span class="pr-until">До ${esc(fmtDeadline(q.resolve_at))}${left ? ` · ще ${left}` : ''}${q.slot === 'post' ? '' : '. Інші побачать відповідь разом із прогнозами'}</span></div></article>`;
  }
  const doneCard = (q) => `<article class="pr-q done">${head(q)}<p class="pr-text">${esc(q.body)}</p>${matchLine(q)}
      <p class="pr-ans${q.answer ? '' : ' none'}">${q.answer ? esc(q.answer) : 'Не хочу відповідати'}</p>
      <div class="pr-act"><button class="btn sm" data-pr-edit="${q.id}">${q.answer ? 'Змінити' : 'Відповісти'}</button><span class="pr-until">До ${esc(fmtDeadline(q.resolve_at))}</span></div></article>`;

  function feedHtml() {
    if (!feed.length) return '<p class="pr-empty">Тут будуть новини ігрового дня й відповіді учасників. Перші зʼявляться після першого зіграного дня.</p>';
    const days = [...new Map(feed.map(f => [f.day_no, f.day_title])).entries()].sort((a, b) => b[0] - a[0]);
    if (!days.some(d => d[0] === day)) day = days[0][0];
    const rows = feed.filter(f => f.day_no === day), silent = (f) => f.tag === 'tp_silent',
      news = rows.filter(f => f.kind === 'news').sort((a, b) => silent(a) - silent(b)), ans = rows.filter(f => f.kind === 'answer');
    const who = new Map(), rest = ans.length - shown;      // відповіді йдуть від найновішої (loadFeed)
    for (const a of ans.slice(0, shown)) { if (!who.has(a.author)) who.set(a.author, []); who.get(a.author).push(a); }
    const chips = days.length < 2 ? '' : `<nav class="nav-row pr-days" aria-label="Ігрові дні">${days.map(([n, t]) => `<button class="chip" data-pr-day="${n}" aria-current="${n === day}">${esc(t)}</button>`).join('')}</nav>`;
    return `${chips}<div class="pr-feed">
      <div class="pr-col"><h3 class="cap">Новини</h3>${news.length ? `<ul class="pr-news">${news.map(n => `<li>${esc(n.body)}</li>`).join('')}</ul>` : '<p class="pr-empty">Новини цього дня вийдуть, коли порахують результати.</p>'}</div>
      <div class="pr-col"><h3 class="cap">Відповіді</h3>${who.size ? [...who].map(([name, list]) => `<article class="pr-who"><h4>${esc(name)}</h4>${list.reverse().map(a =>
        `<div class="pr-qa" data-pr-a="${a.id}" tabindex="-1"><p class="pr-qq"><b>${esc(a.reporter_emoji || '🎤')} ${esc(a.reporter || 'Репортер')}:</b> ${esc(a.question)}${about(a, a.question) ? ` <span class="pr-m">(${about(a, a.question)})</span>` : ''}</p><p class="pr-ans">${esc(a.body)}</p></div>`).join('')}</article>`).join('')
        : '<p class="pr-empty">Відповідей за цей день ще немає.</p>'}${rest > 0 ? `<button class="btn pr-more" data-pr-more>Ще ${Math.min(PAGE, rest)}${rest > PAGE ? ` · лишилось ${rest}` : ''}</button>` : ''}</div></div>`;
  }

  // ── відповідь ──
  function keepDrafts() { document.querySelectorAll('textarea[data-pr-ta]').forEach(t => { drafts[t.dataset.prTa] = t.value; }); }
  function bind(host, after) {
    host.querySelectorAll('textarea[data-pr-ta]').forEach(t => { t.oninput = () => {
      drafts[t.dataset.prTa] = t.value;
      const box = t.closest('[data-pr-card]');            // людина вже пише — підказка «Напиши відповідь…» і попередження про пропуск більше не потрібні
      if (t.value.trim()) { box.querySelector('.pr-err').textContent = ''; delete box.dataset.sure; }
    }; });
    host.querySelectorAll('[data-pr-send]').forEach(b => { b.onclick = () => send(host, b.dataset.prSend, false, after); });
    host.querySelectorAll('[data-pr-skip]').forEach(b => { b.onclick = () => send(host, b.dataset.prSkip, true, after); });
    host.querySelectorAll('[data-pr-edit]').forEach(b => { b.onclick = () => { editing.add(b.dataset.prEdit); after(); const t = document.getElementById('pr-ta-' + b.dataset.prEdit); if (t) t.focus(); }; });
  }
  async function send(host, id, skip, after) {
    const box = host.querySelector(`[data-pr-card="${id}"]`), text = box.querySelector('textarea').value.trim(), err = box.querySelector('.pr-err');
    const put = focusMark('#view [data-pr-send]');         // питання зникне — фокус на наступне
    err.textContent = '';
    if (!skip && !text) { err.textContent = 'Напиши відповідь або натисни «Не хочу відповідати».'; box.querySelector('textarea').focus(); return; }
    if (skip && text && !box.dataset.sure) { box.dataset.sure = '1'; err.textContent = 'Набраний текст не збережеться. Натисни ще раз, якщо справді не хочеш відповідати.'; return; }
    box.querySelectorAll('button,textarea').forEach(x => { x.disabled = true; });
    let e = null;
    try {
      ({ error: e } = await (skip ? sb.rpc('skip_press_prompt', { p_prompt: id }) : sb.rpc('save_press_answer', { p_prompt: id, p_body: text })));
    } catch (x) { e = x; }
    if (e) {                                              // текст лишається в полі
      box.querySelectorAll('button,textarea').forEach(x => { x.disabled = false; });
      err.textContent = 'Не збереглось. ' + errText(e);
      return put();
    }
    box.querySelector('textarea').remove();               // щоб чернетка не повернулась при перемальовуванні
    delete drafts[id]; editing.delete(id);
    try { await Promise.all([loadMine(), S.tab === 'press' ? loadFeed() : null]); } catch (x) { console.warn('press:', x); const q = mine.find(m => m.id === id); if (q) q.is_open = false; P.todo = open().length > 0; }
    renderTabs();
    flash('ok', skip ? 'Питання пропущено' : 'Відповідь збережено');
    after();
    put();
  }

  // ── вікно при вході: одне питання, раз на 6 годин; хрестик лише закриває ──
  function popup() {
    const q = open()[0];
    if (!P.on || !q || S.tab === 'press' || $('modal-host').innerHTML) return;
    const key = 'tpress_popup:' + root;
    try { if (Date.now() - (+localStorage.getItem(key) || 0) < POPUP_EVERY) return; localStorage.setItem(key, Date.now()); } catch (e) { /* сховище недоступне: просто показуємо */ }
    const n = open().length - 1;
    $('modal-host').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal pr-pop" role="dialog" aria-modal="true" aria-labelledby="pr-pt">
      <div class="pr-pophd"><h2 id="pr-pt">Питання від преси</h2><button class="pr-x" id="pr-x" aria-label="Закрити">×</button></div>
      ${card(q)}${n ? `<button class="btn ghost block" id="pr-all">Ще ${n} ${plural(n, 'питання', 'питання', 'питань')} у News &amp; Press</button>` : ''}</div></div>`;
    const host = $('modal-host'), close = () => { keepDrafts(); closeModal(); };
    $('pr-x').onclick = close;
    if ($('pr-all')) $('pr-all').onclick = () => { close(); go('press'); };
    bind(host, () => { closeModal(); if (S.tab === 'press') draw(); });
    (matchMedia('(pointer:coarse)').matches ? $('pr-x') : host.querySelector('textarea')).focus();   // на телефоні клавіатуру самі не відкриваємо
  }
  return P;
}
