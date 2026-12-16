// Пробний сезон: старт із форми створення й збереження в браузері. Правила — у game/season.js, вигляд — у scr-play.js.
import * as game from './game/season.js';
import * as undo from './game/undo.js';
import * as clock from './game/clock.js';
import * as replay from './game/replay.js';

const KEY = 'choice-trial-v1';
const MEMORY = 'choice-memory-v1'; // бачені картки й репліки переживають кар'єру (№707)
const TIMER_OFF = 'choice-timer-off'; // перемикач із меню «Тест»
const ARCHIVE = 'choice-archive-v1'; // кар'єри, зіграні з нуля, і знімки героя на зупинках для переграшу (№638); версія 1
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

const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* приватний режим: проба живе до перезавантаження */ }
};

const savedArchive = read(ARCHIVE);
const archive = savedArchive?.v === 1 && Array.isArray(savedArchive.list) ? savedArchive : replay.blank();
const saved = read(KEY);
let current = saved?.game?.version === 7 && Array.isArray(saved.game.season?.queue) ? saved : null;      // 7 — збірна героя (крок Г, 12.12): старі збереження без країни не відкриваються (6 — контракти)
// До 11.12 після 21 була «межа проби», а тепер гра триває: така збережена проба повертається на підсумок, звідки можна грати далі.
if (current?.game.season.phase === 'limit' && !game.info(current.game).last) current.game.season.phase = 'summary';

// Коробка для `game/replay.js`: те, що грається зараз, і архів. Лічильник відкатів (`current.undo`) лежить там само, поза станом гри.
const box = { get current() { return current; }, set current(value) { current = value; }, archive };
const newId = () => `c${Date.now().toString(36)}${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
// Стара проба без запису в архіві (збережена до переграшу): записати, щоб, завершившись, вона стала доступна для переграшу. Зупинки, які вона вже пройшла, знімка не мають.
if (current && !current.replay && !replay.recOf(archive, current.id)) replay.enroll(box, current.id || newId());

function save() {
  write(KEY, current);
  write(ARCHIVE, archive.list.length ? archive : null);
  if (current) write(MEMORY, game.memoryOf(current.game));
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
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      memory: read(MEMORY) || undefined,
    }),
  };
  replay.enroll(box, newId());
  save();
}

// Переграти завершену кар'єру з зупинки (№638): копія героя, нова удача, пам'ять бачених — остання учасника, темп обрано на старті (№653). Кидає помилку, якщо `canReplay` каже ні.
export function startReplay(id, from, pace) {
  replay.begin(box, id, from, { seed: crypto.getRandomValues(new Uint32Array(1))[0], memory: read(MEMORY) || undefined, pace });
  save();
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
  save();
}

// Вибір картки чи моменту (і «не встиг»): запам'ятує стан ДО нього, щоб його можна було відкотити (№478, №540, №725).
export function decide(move) {
  undo.decide(current, move);
  clock.clear(current);
  replay.after(box);
  save();
}

// Лічильник відкатів і знімок лежать у `current.undo`, ПОЗА `current.game`: відкат повертає лише стан гри.
export function revertChoice() {
  undo.revert(current, undoLevel());
  clock.clear(current);
  save();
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
  save();
}

// Начисто, разом із пам'яттю баченого й архівом кар'єр.
export function wipe() {
  drop();
  archive.list.length = 0;
  write(ARCHIVE, null);
  write(MEMORY, null);
}

export function boost(kind) {
  const b = BOOSTS[kind];
  if (!current || !b) return;
  Object.assign(current.game.stats, { sk1: b.skill, sk2: b.skill, sk3: b.skill, fit: b.fit, ment: b.ment, rel: b.rel, trust: b.trust });
  current.boost = kind;
  clock.clear(current);
  if (current.undo) Object.assign(current.undo, { snap: null, again: false });      // показники змінено в обхід гри: знімок до цього вже не той самий герой
  save();
}

export const timerOff = () => Boolean(read(TIMER_OFF));
export function toggleTimer() {
  write(TIMER_OFF, timerOff() ? null : true);
  if (current) {                                      // збережений годинник на цьому екрані вже не той: після вимкнення й вмикання він «згорів» би одразу (№541)
    clock.clear(current);
    save();
  }
}

// Годинник цього екрана (№541): збережений у пробі поруч зі станом гри, тож оновлення сторінки його не скидає, а новий записується одразу.
export function clockFor(key, read, seconds) {
  const known = current.clock?.key === key;
  const timer = clock.ensure(current, key, { read, seconds, now: Date.now() });
  if (!known) save();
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
