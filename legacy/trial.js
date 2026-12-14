// Пробний сезон: старт із форми створення й збереження в браузері. Правила — у game/season.js, вигляд — у scr-play.js.
import * as game from './game/season.js';

const KEY = 'choice-trial-v1';
const MEMORY = 'choice-memory-v1'; // бачені картки й репліки переживають кар'єру (№707)
const TIMER_OFF = 'choice-timer-off'; // перемикач із меню «Тест»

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

const saved = read(KEY);
let current = saved?.game?.version === 7 && Array.isArray(saved.game.season?.queue) ? saved : null;      // 7 — збірна героя (крок Г, 12.12): старі збереження без країни не відкриваються (6 — контракти)
// До 11.12 після 21 була «межа проби», а тепер гра триває: така збережена проба повертається на підсумок, звідки можна грати далі.
if (current?.game.season.phase === 'limit' && !game.info(current.game).last) current.game.season.phase = 'summary';

function save() {
  write(KEY, current);
  if (current) write(MEMORY, game.memoryOf(current.game));
}

export const get = () => current;

export function start(form) {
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
  save();
}

// `move` — одна з дій season.js: приймає стан і повертає новий.
export function step(move) {
  current.game = move(current.game);
  save();
}

export function drop() {
  current = null;
  save();
}

// Начисто, разом із пам'яттю баченого.
export function wipe() {
  drop();
  write(MEMORY, null);
}

export function boost(kind) {
  const b = BOOSTS[kind];
  if (!current || !b) return;
  Object.assign(current.game.stats, { sk1: b.skill, sk2: b.skill, sk3: b.skill, fit: b.fit, ment: b.ment, rel: b.rel, trust: b.trust });
  current.boost = kind;
  save();
}

export const timerOff = () => Boolean(read(TIMER_OFF));
export const toggleTimer = () => write(TIMER_OFF, timerOff() ? null : true);

// Те, що показують головна й каталог.
export function runCard() {
  if (!current) return null;
  const { form, game: state } = current;
  return {
    trial: true, firstName: form.firstName, lastName: form.lastName, position: form.position, subposition: form.subposition,
    club: state.hero.club, difficulty: OPEN.difficulty, age: game.info(state).age, season: game.info(state).season, realNames: form.realNames,
    episode: state.season.episode + 1, done: ['summary', 'stage', 'window', 'privilege', 'limit', 'career'].includes(state.season.phase),
  };
}
