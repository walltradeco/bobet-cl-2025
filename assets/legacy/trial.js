// Пробний сезон: старт із форми створення й збереження. Правила — у game/season.js, вигляд — у scr-play.js.
// Збереження (крок 2а плану збереження в базі, 17.12): гра живе в пам'яті сторінки, а на склад (`store-local.js`, потім база) пише через чергу `saver.js`
// пакетами `game/record.js`. Екрани й далі викликають ці самі синхронні функції; записом керує `persist()`, а при імпорті нічого не читається:
// сторінка спершу чекає `ready()`.
import * as game from './game/season.js';
import * as undo from './game/undo.js';
import * as clock from './game/clock.js';
import * as replay from './game/replay.js';
import * as format from './game/record.js';
import { copy } from './game/rng.js';
import { Offline, Rejected, createSaver } from './saver.js';
import { createLocalStore, memoryKv } from './store-local.js';

const TIMER_OFF = 'choice-timer-off'; // перемикач із меню «Тест» (лише цього браузера, у склад не йде)
const UNDO_LEVEL = 'choice-undo-level'; // перемикач із меню «Тест»: скільки відкатів за сезон (у пробі складність одна, №843)

// Що вже можна обрати в пробі (№843; з 09.12 — усі чотири позиції): тексти матчу є для нападника, атакувальних (вінгер, «десятка»), півзахисників і захисників.
export const OPEN = { positions: ['Нападник', 'Атакувальний', 'Півзахисник', 'Захисник'], duration: 'Дебют', difficulty: 'Нормально' };

const ROLE = {
  'Нападник': 'НАП', 'Вінгер': 'ВІН', 'Атакувальний півзахисник': 'ДЕС', 'Опорний': 'ОПО',
  'Центральний півзахисник': 'ЦПЗ', 'Центральний захисник': 'ЦЗ', 'Боковий захисник': 'БЗ',
};
// На екрані характер зветься «Вірний клубу», у даних і репліках карток — «Одноклубник».
export const dataCharacter = (name) => (name === 'Вірний клубу' ? 'Одноклубник' : name);

// Сильніший герой лише для перегляду: пресети з прийнятого чорновика матчу.
const BOOSTS = { main: { skill: 78, fit: 78, ment: 66, rel: 62, trust: 65 }, star: { skill: 91, fit: 72, ment: 80, rel: 72, trust: 80 } };

// Перемикачі «Тест» живуть у сховищі браузера напряму: це налаштування пристрою, а не гри. Без сховища (приватний режим, тести) просто нічого нема.
const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* приватний режим: перемикач живе до перезавантаження */ }
};

// Сховище браузера; без нього (приватний режим, заблоковані дані сайту) проба живе до перезавантаження.
function browserKv() {
  try {
    localStorage.setItem('choice-probe', '1');
    localStorage.removeItem('choice-probe');
    return localStorage;
  } catch { return memoryKv(); }
}

// Що підставляється ззовні (тести, потім база): склад, удача, пауза між автоповторами. До `ready()`.
const env = {
  store: null,
  random: () => crypto.getRandomValues(new Uint32Array(1))[0],
  pause: (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }),
  waits: undefined,
  wrap: (call) => call(),           // навколо кожного `load`/`save` складу: у тестах меню «Тест» (`savefaults.js`) тут збої й затримки; звичайно — прямий виклик у тому ж такті
};
export function configure(options) { Object.assign(env, options); }

const archive = replay.blank();      // спільний об'єкт для `replay.js`: міняється лише на місці
let current = null;
let seen = format.emptySeen();       // пам'ять баченого профілю: остання, яку знає сторінка (переживає кар'єру, №707)
let savedSeen = format.emptySeen();  // та, яку склад уже підтвердив
let savedJson = new Map();           // id запису архіву → його JSON, яким склад його вже має
let seq = 0;                         // номер кроку, збереженого складом
let store = null;
let saver = null;
let starting = null;
let session = '';
let opNo = 0;
let resolving = null;                // чуже вже підтягується
const listeners = new Set();

// Коробка для `game/replay.js`: те, що грається зараз, і архів. Лічильник відкатів (`current.undo`) лежить там само, поза станом гри.
const box = { get current() { return current; }, set current(value) { current = value; }, archive };
const newId = () => `c${Date.now().toString(36)}${env.random().toString(36)}`;

function emit(event) {
  for (const fn of [...listeners]) {
    try { fn(event); } catch { /* слухач не ламає збереження */ }
  }
}
// Подія: { type: 'status', status, error } (idle · saving · offline · conflict · broken) · { type: 'reloaded' } (підтягнули чуже після конфлікту; екрани перемалювати).
export function onSync(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const sync = () => ({ status: saver?.status() ?? 'idle', error: saver?.error() ?? null });
export const retry = () => (saver?.status() === 'conflict' ? resolveConflict() : saver?.retry());      // після конфлікту повторюємо саме підтягування чужого
// Проміс, що здається, коли все збережено. Поки нема зв'язку, чекає на `retry()`: так екран не починає відлік таймера, доки попередній хід не підтверджено.
export function confirmed() {
  if (!saver || saver.status() === 'idle') return Promise.resolve();
  return new Promise((resolve) => {
    const off = onSync(() => {
      if (saver.status() !== 'idle') return;
      off();
      resolve();
    });
  });
}

// Замінити те, що в пам'яті, тим, що віддав склад (старт сторінки, конфлікт). Усе, що може кинути помилку, робимо ДО змін. Повертає `true`, якщо після цього є що дописати.
function adopt(data) {
  const nextSeen = copy(data.seen);
  const list = data.archive.list.map(format.unpackRec);
  const wrapper = data.current ? format.unpack(data.current, nextSeen) : null;
  seq = data.seq;
  seen = nextSeen;
  savedSeen = copy(data.seen);
  archive.list.length = 0;
  archive.list.push(...list);
  current = wrapper;
  savedJson = new Map(archive.list.map((rec) => [rec.id, JSON.stringify(rec)]));
  let changed = false;
  // До 11.12 після 21 була «межа проби», а тепер гра триває: така збережена проба повертається на підсумок, звідки можна грати далі.
  if (current?.game.season.phase === 'limit' && !game.info(current.game).last) { current.game.season.phase = 'summary'; changed = true; }
  // Стара проба без запису в архіві (збережена до переграшу): записати, щоб, завершившись, вона стала доступна для переграшу. Зупинки, які вона вже пройшла, знімка не мають.
  if (current && !current.replay && !replay.recOf(archive, current.id)) { replay.enroll(box, current.id || newId()); changed = true; }
  return changed;
}

// Пакет для складу з того, що в пам'яті СЬОГОДНІ (його кличе черга щоразу, коли готова писати: до тих пір усе, що змінилось, склеюється).
function build() {
  const packed = current ? format.pack(current) : null;
  const now = packed ? packed.seen : seen;
  const json = new Map();
  const upsert = [];
  for (const rec of archive.list) {
    const text = JSON.stringify(rec);
    json.set(rec.id, text);
    if (savedJson.get(rec.id) !== text) upsert.push(format.packRec(rec));
  }
  const remove = [...savedJson.keys()].filter((id) => !json.has(id));
  const pkg = { op: `${session}-${++opNo}`, expect_seq: seq, current: packed ? packed.rec : null, archive: { upsert, remove }, memory_delta: format.diff(savedSeen, now) };
  return { pkg, after: { seen: copy(now), json } };
}

function onSaved(answer, { after }) {
  seq = answer.seq;
  savedSeen = after.seen;
  savedJson = after.json;
}

// Хтось зберіг раніше (другий пристрій): підтягуємо чуже, своє непідтверджене губимо (рішення Р2: виграє перший збережений). Одне підтягування за раз.
function resolveConflict() {
  resolving ??= pullForeign().finally(() => { resolving = null; });
  return resolving;
}

async function pullForeign() {
  try {
    const data = await env.wrap(() => store.load(), 'load');
    if (data.damaged) throw new Rejected('збереження пошкоджене');      // порожнім складом гру в пам'яті не затираємо
    const changed = adopt(data);
    saver.reset();
    emit({ type: 'reloaded' });
    if (changed) persist();
  } catch (error) {
    emit({ type: 'status', status: error instanceof Offline ? 'offline' : 'broken', error });
  }
}

function onChange({ status, error }) {
  emit({ type: 'status', status, error });
  if (status === 'conflict') resolveConflict();
}

async function open() {
  store ??= env.store ?? createLocalStore({ kv: browserKv() });
  session = `${Date.now().toString(36)}${env.random().toString(36)}`;
  saver = createSaver({ build, send: ({ pkg }) => env.wrap(() => store.save(pkg), 'save'), pause: env.pause, waits: env.waits, onSaved, onChange });
  const data = await env.wrap(() => store.load(), 'load');
  // Пошкоджене не відкриваємо, не чіпаємо й нічого не пишемо: далі вирішує гравець (`save-ui.js`).
  if (data.damaged) return { damaged: true };
  let changed;
  try { changed = adopt(data); } catch { return { damaged: true }; }      // блок цілий, а запис кар'єри не розпакувався (знімок з іншого випуску тощо)
  if (changed) persist();
  return { damaged: false };
}

// Старт сторінки: прочитати склад і відновити гру. → { damaged }: збереження не відкрилось і нічого не змінено. Ні це, ні відмова складу не запам'ятовуються:
// наступний `ready()` читає знову.
export function ready() {
  if (!starting) {
    starting = open();
    starting.then((result) => { if (result.damaged) starting = null; }, () => { starting = null; saver = null; });
  }
  return starting;
}

// Пошкоджене відкласти вбік (не видалити) й почати з чистого: лише на слово гравця.
export async function discardDamaged() {
  await store.setAside();
  starting = null;
  return ready();
}

function persist() {
  if (!saver) throw new Error('trial.ready() ще не викликано');
  if (current) seen = game.memoryOf(current.game);
  saver.push();
}

export const get = () => current;

export function start(form) {
  replay.release(box);      // нова кар'єра перекриває попередню: незавершений переграш згорає (№655), завершена лишається в архіві
  const name = [form.firstName, form.lastName].map((s) => (s || '').trim()).filter(Boolean).join(' ');
  current = {
    form: { firstName: form.firstName.trim(), lastName: form.lastName.trim(), position: form.position, subposition: form.subposition, realNames: form.realNames, country: form.country },
    boost: null,
    game: game.newCareer({
      name,
      role: ROLE[form.subposition],
      accent: form.physicalAccent,
      character: dataCharacter(form.character),
      club: form.club,
      country: form.country,
      seed: env.random(),
      memory: seen,
    }),
  };
  replay.enroll(box, newId());
  persist();
}

// Переграти завершену кар'єру з зупинки (№638): копія героя, нова удача, пам'ять бачених — остання учасника, темп обрано на старті (№653). Кидає помилку, якщо `canReplay` каже ні.
export function startReplay(id, from, pace) {
  replay.begin(box, id, from, { seed: env.random(), memory: seen, pace });
  persist();
}

// Для екранів: завершені кар'єри (без тієї, що в грі зараз), запис і зупинки однієї, чи можна переграти, чи правила змінились з часу кар'єри.
export const careers = () => replay.previous(archive, current?.id ?? null);
export const record = (id) => replay.recOf(archive, id);
export const hasHistory = () => archive.list.some((r) => r.finished);
export const canReplay = (id, from) => replay.can(box, id, from, { limit: replay.SLOTS });
export const rulesChanged = (id, from) => replay.rulesChanged(record(id), from);

// `move` — одна з дій season.js: приймає стан і повертає новий. Будь-який такий крок, крім вибору (`decide`), знімок для відкату згортає.
export function step(move) {
  undo.other(current, move);
  clock.clear(current);
  replay.after(box);
  persist();
}

// Вибір картки чи моменту (і «не встиг»): запам'ятує стан ДО нього, щоб його можна було відкотити (№478, №540, №725).
export function decide(move) {
  undo.decide(current, move);
  clock.clear(current);
  replay.after(box);
  persist();
}

// Лічильник відкатів і знімок лежать у `current.undo`, ПОЗА `current.game`: відкат повертає лише стан гри.
export function revertChoice() {
  undo.revert(current, undoLevel());
  clock.clear(current);
  persist();
}

export const undoInfo = () => (current ? undo.info(current, undoLevel()) : null);
export const undoLevel = () => {
  const level = read(UNDO_LEVEL);
  return typeof level === 'string' && Object.hasOwn(undo.LIMIT, level) ? level : OPEN.difficulty;
};
export const setUndoLevel = (level) => write(UNDO_LEVEL, level === OPEN.difficulty ? null : level);

// Кинути те, що в грі: незавершений переграш лишає в оригіналі «спробу витрачено» (№655), незавершена кар'єра зникає (№539).
export function drop() {
  replay.release(box);
  persist();
}

// Начисто, разом із пам'яттю баченого й архівом кар'єр.
export function wipe() {
  replay.release(box);
  archive.list.length = 0;
  seen = format.emptySeen();
  persist();
}

export function boost(kind) {
  const b = BOOSTS[kind];
  if (!current || !b) return;
  Object.assign(current.game.stats, { sk1: b.skill, sk2: b.skill, sk3: b.skill, fit: b.fit, ment: b.ment, rel: b.rel, trust: b.trust });
  current.boost = kind;
  clock.clear(current);
  if (current.undo) Object.assign(current.undo, { snap: null, again: false });      // показники змінено в обхід гри: знімок до цього вже не той самий герой
  persist();
}

export const timerOff = () => Boolean(read(TIMER_OFF));
export function toggleTimer() {
  write(TIMER_OFF, timerOff() ? null : true);
  if (current) {                                      // збережений годинник на цьому екрані вже не той: після вимкнення й вмикання він «згорів» би одразу (№541)
    clock.clear(current);
    persist();
  }
}

// Годинник цього екрана (№541): збережений у пробі поруч зі станом гри, тож оновлення сторінки його не скидає, а новий записується одразу.
export function clockFor(key, read, seconds) {
  const known = current.clock?.key === key;
  const timer = clock.ensure(current, key, { read, seconds, now: Date.now() });
  if (!known) persist();
  return timer;
}

// Те, що показують головна й каталог.
export function runCard() {
  if (!current) return null;
  const { form, game: state } = current;
  const rec = current.replay ? null : replay.recOf(archive, current.id);      // оригінал: чи є зупинка, з якої ще можна переграти
  return {
    trial: true, firstName: form.firstName, lastName: form.lastName, position: form.position, subposition: form.subposition,
    club: state.hero.club, difficulty: OPEN.difficulty, age: game.info(state).age, season: game.info(state).season, realNames: form.realNames,
    id: current.id, replay: current.replay ? { from: current.replay.from } : null, finished: replay.isComplete(state), replayable: Boolean(rec && replay.openStops(rec).length),
    episode: state.season.episode + 1, done: ['summary', 'stage', 'window', 'privilege', 'limit', 'career'].includes(state.season.phase),
  };
}
