// Переграш завершеної кар'єри (№638, №643, №645, №647, №648, №653–655, №657, №707; макет №1 «career-replay», прийнято 15.12; слово Богдана 16.12: «з зупинки», одна кар'єра за раз у пробі,
// «з 26» закрито, переграш іде на поточних числах). Вигляду тут нема, лише правила.
// «Коробка» проби: `box = { current, archive }`. `current` — те, що грається зараз (`{ id, form, game, replay, undo }`); `archive` — `{ v: 1, list: [rec] }` — по запису на кожну кар'єру, зіграну з нуля.
// `rec = { id, born, form, finished, end, summary, stops: { 21: <стан> }, replays: { 21: { status: 'active' | 'done' | 'burned', pace, end?, summary? } } }`; `summary` — «заморожений» екран кінця кар'єри для «Підсумку» в списку (16.12).
// Переграш — НЕ окремий запис: він живе в `current` і одним рядком у `rec.replays` (звідси «згорнуті під оригіналом», №648). Переграшу переграшу нема: знімки зупинок бере лише оригінал (Ш-2).
import * as season from './season.js';
import * as bridge from './bridge.js';
import * as verdict from './verdict.js';
import { copy } from './rng.js';

export const STOPS = [21, 26, 30];                       // №638
export const LIMIT = 3;                                  // №536, №654: до трьох незавершених кар'єр (переграш — теж кар'єра)
export const SLOTS = 1;                                  // проба тримає одну кар'єру за раз (слово Богдана 16.12): стільки діє в пробі
export const PACES = ['Крок за кроком', 'Швидко'];       // №653; у пробі «Швидко» ще нема
export const DEFAULT_PACE = PACES[0];
const LAST_AGE = bridge.FIRST_AGE + bridge.LAST_SEASON - 1;      // до цього віку сезони є (26): після зупинки 26 гра ще не збудована
const SEEN = ['cards', 'count', 'situations', 'lines', 'tick'];     // пам'ять бачених: учасника, а не кар'єри (№707)

export const blank = () => ({ v: 1, list: [] });
export const recOf = (archive, id) => archive.list.find((r) => r.id === id) || null;

// Кар'єру завершено: «Завершити» на 21 (фаза `career`) або «Завершити кар'єру» на 26 (`stage` і `career.ended`). «Межа проби» (`limit`) не завершення (№643).
export const isComplete = (game) => game.season.phase === 'career' || (game.season.phase === 'stage' && Boolean(game.career.ended));

// Підсумок для картки списку: вік наприкінці, клуб, рейтинг, підпис.
function endOf(game) {
  const rows = season.careerView(game).rows;
  const last = rows[rows.length - 1];
  return { age: last.age, club: last.club, rating: last.rating, label: game.career.ended ? verdict.ENDED_MARK : 'Завершено' };
}

// «Підсумок» архівної кар'єри чи переграшу: екран кінця, який гравець бачив (`season.screen` у фазі `career` чи `stage` з `career.ended`), без жодних даних поверх — стільки ж, скільки він показав тоді (≈1,3–1,9 КБ, а не 25–45 КБ стану).
export const frozen = (game) => copy(season.screen(game));
// Збережений підсумок оригіналу (`from` не задано) чи його переграшу з зупинки `from`; `null`, якщо його нема (кар'єра зіграна до цієї зміни).
export const summaryOf = (rec, from = null) => (from ? rec.replays[from]?.summary : rec.summary) || null;

// Нова кар'єра, зіграна з нуля (`id` дає браузер), потрапляє в архів одразу — незавершеною; завершиться — стане доступною для переграшу.
export function enroll(box, id, now = Date.now()) {
  const c = box.current;
  c.id = id;
  c.replay = null;
  const done = isComplete(c.game);
  box.archive.list.unshift({ id, born: now, form: copy(c.form), finished: done, end: done ? endOf(c.game) : null, ...(done ? { summary: frozen(c.game) } : {}), stops: {}, replays: {} });
}

// Після кожного ходу: знімок героя на зупинці (оригінал, перший раз у «Підсумку сезону» в 21 · 26 · 30) і запис завершення (оригінал чи переграш).
export function after(box) {
  const c = box.current;
  if (!c) return;
  const g = c.game;
  if (c.replay) {                                          // переграш знімків не робить: переграшу переграшу нема (Ш-2)
    const rec = recOf(box.archive, c.replay.of);
    const row = rec?.replays[c.replay.from];
    if (row && isComplete(g)) {
      if (row.status === 'active') Object.assign(row, { status: 'done', end: endOf(g), summary: frozen(g) });
      else if (row.status === 'done' && !row.summary) row.summary = frozen(g);      // завершено до появи «Підсумку»: поточний стан і є цей кінець
    }
    return;
  }
  const rec = recOf(box.archive, c.id);
  if (!rec) return;
  const age = g.career.age;
  if (g.season.phase === 'summary' && STOPS.includes(age) && !rec.stops[age]) rec.stops[age] = copy(g);
  if (isComplete(g)) {
    if (!rec.finished) Object.assign(rec, { finished: true, end: endOf(g), summary: frozen(g) });
    else if (!rec.summary) rec.summary = frozen(g);      // завершено до появи «Підсумку»: поточний стан і є цей кінець
  }
}

// Кинути або перекрити нове проходження. Переграш: спроба згорає (№655), запис лишається; незавершений оригінал зникає (№539).
export function release(box) {
  const c = box.current;
  if (!c) return;
  after(box);                                              // якщо кар'єра вже завершена, але запису ще нема — спершу записати
  if (c.replay) {
    const row = recOf(box.archive, c.replay.of)?.replays[c.replay.from];
    if (row && row.status === 'active') row.status = 'burned';
  } else {
    const rec = recOf(box.archive, c.id);
    if (rec && !rec.finished) box.archive.list.splice(box.archive.list.indexOf(rec), 1);
  }
  box.current = null;
}

// Стан кожної зупинки оригіналу: `open` — можна переграти; `active` / `done` / `burned` — спробу вже витрачено (з кожної зупинки одна, №645, №655);
// `missing` — оригінал сюди не дійшов (чи зупинку не збережено); `unbuilt` — зупинка є, а сезонів після неї в пробі ще нема.
export function stopsOf(rec) {
  return STOPS.map((from) => {
    const row = rec.replays[from];
    if (row) return { from, status: row.status, end: row.end || null };
    if (!rec.stops[from]) return { from, status: 'missing' };
    if (from >= LAST_AGE) return { from, status: 'unbuilt' };
    return { from, status: 'open' };
  });
}

const unfinished = (box) => (box.current && !isComplete(box.current.game) ? 1 : 0);

// Чи можна почати переграш: лише з завершеної кар'єри (№643), одна спроба з зупинки (№645), зупинка мусить існувати й мати сезони далі, місце в ліміті (№654).
// `others` — скільки ще незавершених кар'єр поза `current` (у пробі нема).
export function can(box, id, from, { limit = LIMIT, others = 0 } = {}) {
  const rec = recOf(box.archive, id);
  if (!rec || !STOPS.includes(from)) return { ok: false, reason: 'none' };
  if (!rec.finished) return { ok: false, reason: 'unfinished' };
  const status = stopsOf(rec).find((s) => s.from === from).status;
  if (['active', 'done', 'burned'].includes(status)) return { ok: false, reason: 'used' };
  if (status === 'missing' || status === 'unbuilt') return { ok: false, reason: status };
  if (unfinished(box) + others >= limit) return { ok: false, reason: 'limit' };
  return { ok: true, reason: null };
}

// Гру оновили після цієї кар'єри (відбиток правил знімка ≠ поточному): переграш піде на нових числах і текстах (слово Богдана 16.12; №657 — для повної гри).
export const rulesChanged = (rec, from) => Boolean(rec.stops[from]) && rec.stops[from].rules !== season.rulesStamp();

// Почати переграш: копія героя на зупинці, НОВА удача (`seed`), пам'ять бачених — остання учасника (`memory`, №707/708), сліди кар'єри лишаються зі знімка,
// відкатів з нуля (`undo` нема), темп обрано на старті (№653). Зупинка вже пройдена — гра одразу в наступний сезон (`nextSeason`). Кидає помилку, якщо `can` каже ні.
export function begin(box, id, from, { seed, memory, pace = DEFAULT_PACE, limit = SLOTS, others = 0 }) {
  const ok = can(box, id, from, { limit, others });
  if (!ok.ok) throw new Error(`переграш недоступний: ${ok.reason}`);
  if (!PACES.includes(pace)) throw new Error(`невідомий темп ${pace}`);
  const rec = recOf(box.archive, id);
  const game = copy(rec.stops[from]);
  game.rng = seed >>> 0;
  if (memory) game.memory = { ...game.memory, ...copy(Object.fromEntries(SEEN.filter((k) => memory[k] !== undefined).map((k) => [k, memory[k]]))) };
  const next = season.nextSeason(game);
  rec.replays[from] = { status: 'active', pace };
  box.current = { id: `${id}@${from}`, form: copy(rec.form), boost: null, game: next, replay: { of: id, from, pace } };
  return box.current;
}

// Завершені кар'єри для списку «Попередні кар'єри»: найновіші першими; поточна (її рядок на головній свій) не повторюється.
export const previous = (archive, currentId = null) => archive.list.filter((r) => r.finished && r.id !== currentId).sort((a, b) => b.born - a.born);
export const replaysOf = (rec) => stopsOf(rec).filter((s) => ['active', 'done', 'burned'].includes(s.status));
export const openStops = (rec) => (rec.finished ? stopsOf(rec).filter((s) => s.status === 'open') : []);
