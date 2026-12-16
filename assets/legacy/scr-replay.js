// Переграш завершеної кар'єри (№638, №643, №645, №648, №652–655; макет №1 «career-replay», прийнято 15.12; слово Богдана 16.12). Правил тут нема — вони в `game/replay.js`, сховище — `trial.js`.
// Список «Попередні кар'єри» (головна й «Кар'єра»), сторінка зупинок `#replay/<id>`, шторка старту `#replay/<id>/<вік>` і вікно ліміту (одна кар'єра за раз у пробі).
// Каркасні підписи й перемикачі огляду з макета не переносились. Кольори — токени теми гри (`body[data-concept="p"]`, `--text-dim #57534B`).
import { esc, fullName, initials, plural, shell } from './kit.js';
import * as trial from './trial.js';
import { DEFAULT_PACE, PACES, SLOTS, openStops, replaysOf, stopsOf, summaryOf } from './game/replay.js';

const PAGE = 8;                                      // №652: спершу 8, «Показати ще» додає ще 8
let shown = PAGE;
const expanded = new Set();                          // розгорнуті «Переграші: N»; за замовчуванням згорнуті під оригіналом (№648)
let pace = DEFAULT_PACE;
let closeSheet = () => {};

const SVG = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const ICON = {
  chevron: SVG('<path d="m7 10 5 5 5-5"/>'),
  branch: SVG('<path d="M7 5v7a4 4 0 0 0 4 4h6"/><path d="m14 13 3 3-3 3"/>'),
  warn: SVG('<path d="M12 4 3.8 19h16.4L12 4Z"/><path d="M12 9v4"/><path d="M12 16h.01"/>'),
};

// «з 21 року», «з 26 років» (зупинки лише 21 · 26 · 30).
export const fromYears = (n) => `з ${n % 10 === 1 && n % 100 !== 11 ? `${n} року` : `${n} років`}`;
export const replayLabel = (from) => `Переграш ${fromYears(from)}`;
export const replayedBadge = () => `<span class="replayed">${ICON.branch}Переграно</span>`;

const emblem = (who) => `<span class="rp-emblem" aria-hidden="true">${esc(initials(who))}</span>`;
const meta = (rec) => `${esc(rec.form.subposition)} · ${esc(rec.end.club)}`;
const STOP_NOTE = { missing: 'Цієї зупинки в оригіналі не було', burned: 'Спробу витрачено' };
// «Підсумок» (16.12): лише там, де він збережений (оригінал: `#summary/<id>`; переграш: `#summary/<id>/<вік>`); кар'єра, зіграна до цього, кнопки не має.
const summaryButton = (rec, from = null) => (summaryOf(rec, from) ? `<button type="button" class="button ghost rp-sum-btn" data-go="#summary/${esc(rec.id)}${from ? `/${from}` : ''}">Підсумок</button>` : '');

// ---------------- список «Попередні кар'єри»
function replayRow(rec, s) {
  const age = `<span class="rp-row__age">${fromYears(s.from)}</span>`;
  if (s.status === 'active') return `<div class="rp-row">${age}<b>У грі</b><button type="button" class="button secondary" data-go="#play">Продовжити</button></div>`;
  if (s.status === 'done') return `<div class="rp-row">${age}<b>Завершено</b>${replayedBadge()}${summaryButton(rec, s.from)}</div>`;
  return `<div class="rp-row">${age}<b>${STOP_NOTE.burned}</b></div>`;
}

function card(rec) {
  const rows = replaysOf(rec);
  const open = expanded.has(rec.id);
  const toggle = rows.length ? `<button type="button" class="rp-toggle" data-rp-toggle="${esc(rec.id)}" aria-expanded="${open}" aria-controls="rp-rows-${esc(rec.id)}">Переграші: ${rows.length}${ICON.chevron}</button>` : '';
  const again = openStops(rec).length ? `<button type="button" class="button secondary" data-go="#replay/${esc(rec.id)}">Переграти</button>` : '';
  const summary = summaryButton(rec);
  return `<article class="rp-card"><div class="rp-top">${emblem(rec.form)}<div class="rp-who"><strong>${esc(fullName(rec.form))}</strong><span>${meta(rec)}</span></div><span class="rp-end"><b>${rec.end.age}</b><small>${esc(rec.end.label)}</small></span></div>
    ${toggle || again || summary ? `<div class="rp-actions">${toggle}${summary}${again}</div>` : ''}
    ${rows.length && open ? `<div class="rp-rows" id="rp-rows-${esc(rec.id)}">${rows.map((s) => replayRow(rec, s)).join('')}</div>` : ''}</article>`;
}

// Секція для головної й «Кар'єри»: порожня, поки завершених нема.
export function careerList() {
  const list = trial.careers();
  if (!list.length) return '';
  return `<section class="section rp-list" aria-labelledby="rpListTitle"><div class="section-head"><div><span class="eyebrow">Завершені</span><h2 class="section-title" id="rpListTitle">Попередні кар’єри</h2></div></div>
    <div class="rp-cards">${list.slice(0, shown).map(card).join('')}</div>${list.length > shown ? '<button type="button" class="button secondary rp-more" data-rp-more>Показати ще</button>' : ''}</section>`;
}

export function bindList(app, { rerender }) {
  app.querySelectorAll('[data-rp-toggle]').forEach((button) => button.addEventListener('click', () => {
    const id = button.dataset.rpToggle;
    if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
    rerender();
  }));
  app.querySelector('[data-rp-more]')?.addEventListener('click', () => { shown += PAGE; rerender(); });
}

// ---------------- сторінка зупинок
function stopRow(rec, s) {
  const age = `<b class="rp-stop__age">${fromYears(s.from)}</b>`;
  if (s.status === 'open') return `<div class="rp-stop">${age}<button type="button" class="button secondary" data-go="#replay/${esc(rec.id)}/${s.from}">Переграти</button></div>`;
  if (s.status === 'active') return `<div class="rp-stop">${age}<span class="rp-status">У грі</span><button type="button" class="button secondary" data-go="#play">Продовжити</button></div>`;
  if (s.status === 'done') return `<div class="rp-stop">${age}<span class="rp-status">Завершено</span>${replayedBadge()}${summaryButton(rec, s.from)}</div>`;
  return `<div class="rp-stop rp-stop--closed">${age}<p class="rp-closed">${s.status === 'unbuilt' ? `Сезонів після ${s.from} ще нема` : STOP_NOTE[s.status]}</p></div>`;
}

function stopsPage(rec, sheet) {
  return shell(`<div class="content compact"><div class="rp-page"${sheet ? ' inert' : ''}><a class="breadcrumb" href="#home">Мої історії</a>
    <header class="rp-head"><span class="eyebrow">Попередні кар’єри</span><h1 class="display">Переграти</h1></header>
    <article class="rp-stopcard"><header class="rp-top">${emblem(rec.form)}<div class="rp-who"><strong>${esc(fullName(rec.form))}</strong><span>${meta(rec)}</span></div><span class="rp-end"><b>${rec.end.age}</b><small>${esc(rec.end.label)}</small></span></header>
    <div class="rp-stops">${stopsOf(rec).map((s) => stopRow(rec, s)).join('')}</div></article></div>${sheet}</div>`);
}

// ---------------- шторка старту й вікно ліміту
function startSheet(rec, from) {
  const paces = PACES.map((p) => (p === pace
    ? `<button type="button" class="is-active" aria-pressed="true" data-rp-pace="${esc(p)}">${esc(p)}</button>`
    : `<button type="button" disabled><span>${esc(p)}</span><small>скоро</small></button>`)).join('');
  const changed = trial.rulesChanged(rec.id, from) ? '<p class="rp-plain">Гру оновили після цієї кар’єри: переграш піде на нових числах і текстах.</p>' : '';
  return `<div class="rp-scrim"><section class="rp-sheet" role="dialog" aria-modal="true" aria-labelledby="rpTitle">
    <div class="rp-sheet-top"><span class="eyebrow" id="rpTitle">Переграти</span><button type="button" class="rp-back" data-rp-back data-go="#replay/${esc(rec.id)}">Назад</button></div>
    <div class="rp-hero">${emblem(rec.form)}<div class="rp-who"><strong>${esc(fullName(rec.form))}</strong><span>${meta(rec)}</span></div></div>
    <div class="rp-facts"><div><span>Складність</span><strong>${esc(trial.OPEN.difficulty)}</strong></div><div><span>Зупинка</span><strong>${fromYears(from)}</strong></div></div>
    <fieldset class="rp-tempo"><legend>Темп</legend>${paces}</fieldset>
    <p class="rp-copy">Усе далі випадає наново. Стара кар’єра лишається поруч.</p>${changed}
    <p class="rp-notice">${ICON.warn}<span>З кожної зупинки одна спроба. Якщо кинути переграш, вона не повернеться.</span></p>
    <div class="rp-sheet-actions"><button type="button" class="button" data-rp-begin="${from}">Почати переграш</button><button type="button" class="button ghost" data-go="#replay/${esc(rec.id)}">Назад</button></div></section></div>`;
}

function blockedSheet(rec) {
  const run = trial.runCard();
  const lead = SLOTS === 1 ? 'Кар’єра вже в грі. Заверши або кинь її, щоб почати переграш.' : `${plural(SLOTS, 'кар’єра', 'кар’єри', 'кар’єр')} вже в грі. Заверши або кинь одну, щоб почати переграш.`;
  const where = run.replay ? `${replayLabel(run.replay.from)} · сезон ${run.season}` : `${esc(run.club)} · сезон ${run.season}`;
  return `<div class="rp-scrim"><section class="rp-sheet rp-sheet--blocked" role="dialog" aria-modal="true" aria-labelledby="rpTitle">
    <div class="rp-sheet-top"><span class="eyebrow" id="rpTitle">Переграти</span><button type="button" class="rp-back" data-rp-back data-go="#replay/${esc(rec.id)}">Назад</button></div>
    <p class="rp-lead">${lead}</p>
    <div class="rp-run">${emblem(run)}<span class="rp-who"><strong>${esc(fullName(run))}</strong><small>${where}</small></span><button type="button" class="button secondary" data-go="#play">Продовжити</button><button type="button" class="button ghost" data-drop>Кинути</button></div></section></div>`;
}

export function render({ route }) {
  const rec = trial.record(route.rid);
  if (!rec || !rec.finished) {
    return shell('<div class="content compact"><article class="card state-panel"><h2>Такої кар’єри нема</h2><p>Її немає серед завершених.</p><button type="button" class="button" data-go="#home">До кар’єр</button></article></div>');
  }
  const can = route.from ? trial.canReplay(rec.id, route.from) : null;
  const sheet = can ? (can.ok ? startSheet(rec, route.from) : can.reason === 'limit' ? blockedSheet(rec) : '') : '';
  return stopsPage(rec, sheet);
}

export function bind(app, ctx) {
  const sheet = app.querySelector('.rp-sheet');
  if (!sheet) return;
  const { route } = ctx;
  closeSheet = () => ctx.go(`#replay/${route.rid}`);
  window.setTimeout(() => sheet.querySelector('[data-rp-begin],[data-go="#play"]')?.focus({ preventScroll: true }), 0);      // після того, як застосунок сам поверне фокус на вміст
  sheet.querySelector('[data-rp-begin]')?.addEventListener('click', () => {
    try {
      trial.startReplay(route.rid, route.from, pace);
    } catch (error) {                                    // стан міг змінитись у іншій вкладці: показати актуальний
      console.error(error);
      ctx.rerender({ fresh: true });
      return;
    }
    ctx.state.newcomer = false;
    ctx.go('#play');
  });
}

// Esc закриває шторку; Tab ходить по колу всередині неї. Слухач один на сторінку, «закрити» щоразу вказує на поточну перемальовку.
document.addEventListener('keydown', (event) => {
  const sheet = document.querySelector('.rp-sheet');
  if (!sheet || document.getElementById('modal')?.hidden === false) return;      // діалог «Кинути» має власні Esc і фокус
  if (event.key === 'Escape') { closeSheet(); return; }
  if (event.key !== 'Tab') return;
  const buttons = [...sheet.querySelectorAll('button:not([disabled])')];
  if (!buttons.length) return;
  const at = buttons.indexOf(document.activeElement);
  event.preventDefault();
  buttons[at === -1 ? 0 : (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
});
