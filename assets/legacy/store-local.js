// Склад-заглушка (крок 2а плану збереження в базі під профілем, 17.12; §2.3, §4.4, §7 плану). Тримає ВЕСЬ профіль одним блоком у сховищі браузера
// і відповідає так, як потім відповідатиме база: `load()`, `save(пакет)`, `setAside()`. Усе, що гра знає про збереження, іде лише через цей інтерфейс,
// тож заміна на базу (крок 3) не торкнеться ні `trial.js`, ні екранів. Нічого про сам браузер модуль не знає: сховище `kv` (`getItem`/`setItem`/`removeItem`)
// подає викликач (у грі це `localStorage`, у тестах — штучне).
//
// Блок `choice-save-v2` = { v: 2, seq, op, memory, current, archive }: `seq` — номер збереженого кроку, `op` — мітка останнього пакета (щоб упізнати повтор),
// `memory` — пам'ять баченого профілю, `current` — запис кар'єри, що грається зараз (`record.pack`), `archive` — `{ v: 1, list }` записів без пам'яті (`record.packRec`).
// Запис — один `setItem` усього блоку: або все, або нічого (у базі це одна транзакція).
// Після кроку 4 це лише ДВІЙНИК бази для тестів (у грі склад — `store-db.js`): повторює і її поведінку навколо таймера (`clockStart`, початок екрана ставить склад; час подає
// викликач через `now`) і відмову в повному стиранні для звичайного гравця (`wipeAllowed: false`, як SQL 621).
import { Conflict, Rejected } from './saver.js';
import { ENGINE_VER, SEEN, emptySeen, apply, pack, packRec } from './game/record.js';

export const BLOCK = 'choice-save-v2';
export const ASIDE = 'choice-save-v2-damaged';                     // пошкоджений блок відкладається сюди, а не губиться
export const CLOCK = 'choice-save-v2-clock';                        // початок годинника екрана: { key, at } (у базі він лежить у тому ж рядку, що й збереження)
export const WIPE_TEXT = 'Choice: повне стирання дозволене лише для тестових акаунтів';      // слово в слово з SQL 621
const LEGACY = ['choice-trial-v1', 'choice-memory-v1', 'choice-archive-v1'];      // до 17.12: три окремі ключі; ЗНЯТИ при запуску (рішення Р1: з чистого аркуша)
export const STATE_VERSIONS = [7];                                  // відомі версії стану гри
// Запобіжники (§7 плану, 🔢; перевірити на справжніх кар'єрах, крок 6): символів у JSON.
export const LIMITS = { state: 32768, seen: 200000, summary: 8000, form: 2000, careers: 200 };

const size = (x) => JSON.stringify(x).length;
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const blankBlock = () => ({ v: 2, seq: 0, op: null, memory: emptySeen(), current: null, archive: { v: 1, list: [] } });

const validSeen = (m) => isObject(m) && isObject(m.cards) && isObject(m.situations) && isObject(m.lines) && Number.isFinite(m.count) && Number.isFinite(m.tick);
const validBlock = (b) => isObject(b) && b.v === 2 && Number.isInteger(b.seq) && b.seq >= 0 && validSeen(b.memory)
  && (b.current === null || isObject(b.current)) && isObject(b.archive) && b.archive.v === 1 && Array.isArray(b.archive.list) && b.archive.list.every((r) => isObject(r) && typeof r.id === 'string');

function checkState(state, what) {
  if (!isObject(state) || !STATE_VERSIONS.includes(state.version)) throw new Rejected(`${what}: невідома версія стану`);
  if (size(state) > LIMITS.state) throw new Rejected(`${what}: стан завеликий (${size(state)} > ${LIMITS.state})`);
}

// Усе, що можна перевірити, не відкриваючи блок: форма й розміри пакета. Нічого не пишемо, доки не пройдено все.
function checkPackage(pkg, memory) {
  if (!isObject(pkg) || !isObject(pkg.archive) || !Array.isArray(pkg.archive.upsert) || !Array.isArray(pkg.archive.remove)) throw new Rejected('пакет має неправильну форму');
  const c = pkg.current;
  if (c !== null) {
    if (!isObject(c)) throw new Rejected('кар\'єра в пакеті має неправильну форму');
    if (!Number.isInteger(c.engine_ver) || c.engine_ver < 1) throw new Rejected('кар\'єра без номера випуску гри');
    if (c.engine_ver > ENGINE_VER) throw new Rejected(`кар'єра новішого випуску гри (${c.engine_ver} > ${ENGINE_VER})`);
    checkState(c.state, 'кар\'єра');
    if (c.undo?.snap) checkState(c.undo.snap, 'знімок відкату');
    if (c.undo?.snap && !isObject(c.undo_back)) throw new Rejected('знімок відкату без зворотного приросту пам\'яті');
    if (size(c.form) > LIMITS.form) throw new Rejected('форма героя завелика');
  }
  for (const rec of pkg.archive.upsert) {
    if (!isObject(rec) || typeof rec.id !== 'string') throw new Rejected('запис архіву має неправильну форму');
    for (const [age, state] of Object.entries(rec.stops || {})) checkState(state, `зупинка ${age}`);
    if (size(rec.form) > LIMITS.form) throw new Rejected('форма героя завелика');
    const summaries = [rec.summary, ...Object.values(rec.replays || {}).map((row) => row.summary)];
    if (summaries.some((s) => s && size(s) > LIMITS.summary)) throw new Rejected('підсумок завеликий');
  }
  const delta = pkg.memory_delta ?? {};
  if (!isObject(delta) || !Object.keys(delta).every((key) => SEEN.includes(key))) throw new Rejected('приріст пам\'яті: невідомі поля');
  if (size(memory) > LIMITS.seen) throw new Rejected(`пам'ять баченого завелика (${size(memory)} > ${LIMITS.seen})`);
}

// Нові записи ставимо спереду (як `unshift` у грі), наявні міняємо на місці: порядок після оновлення сторінки такий самий, як був.
function mergeList(list, { upsert, remove }) {
  const gone = new Set(remove);
  const byId = new Map(upsert.map((rec) => [rec.id, rec]));
  const kept = list.filter((rec) => !gone.has(rec.id)).map((rec) => byId.get(rec.id) ?? rec);
  const known = new Set(list.map((rec) => rec.id));
  const fresh = upsert.filter((rec) => !known.has(rec.id) && !gone.has(rec.id));
  return [...fresh, ...kept];
}

// Сховище в пам'яті сторінки: коли справжнього нема (приватний режим, заблоковані дані сайту), проба живе до перезавантаження, як і раніше.
export function memoryKv() {
  const items = new Map();
  return { getItem: (key) => (items.has(key) ? items.get(key) : null), setItem: (key, value) => { items.set(key, String(value)); }, removeItem: (key) => { items.delete(key); } };
}

// `kv` — `localStorage` або його подібність; `now` — поточний час у мс (без нього годинник «стоїть»); `wipeAllowed: false` — як у звичайного гравця на базі.
export function createLocalStore({ kv, now = () => 0, wipeAllowed = true }) {
  const parse = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

  function readBlock() {
    const raw = kv.getItem(BLOCK);
    if (raw === null || raw === undefined) return null;
    const block = parse(raw);
    return validBlock(block) ? { block } : { damaged: true, raw };
  }

  // Переїзд зі старих трьох ключів (проба до 17.12) в один блок. Той самий критерій придатності, що був у `trial.js`; щось не так — старе ігноруємо, як і раніше.
  function migrateLegacy() {
    if (!LEGACY.some((key) => kv.getItem(key) !== null && kv.getItem(key) !== undefined)) return;
    try {
      const [trial, memory, archive] = LEGACY.map((key) => parse(kv.getItem(key)));
      const current = trial?.game?.version === 7 && Array.isArray(trial.game.season?.queue) ? trial : null;
      const list = archive?.v === 1 && Array.isArray(archive.list) ? archive.list : [];
      const packed = current ? pack(current) : null;
      const seen = packed ? packed.seen : { ...emptySeen(), ...Object.fromEntries(SEEN.filter((key) => memory?.[key] !== undefined).map((key) => [key, memory[key]])) };
      const block = { v: 2, seq: 0, op: null, memory: seen, current: packed ? packed.rec : null, archive: { v: 1, list: list.map(packRec) } };
      if (validBlock(block)) kv.setItem(BLOCK, JSON.stringify(block));
    } catch { /* нечитабельне старе — як і раніше, починаємо з чистого */ }
  }
  const dropLegacy = () => LEGACY.forEach((key) => { try { kv.removeItem(key); } catch { /* ігноруємо */ } });

  const readClock = () => {
    const c = parse(kv.getItem(CLOCK));
    return isObject(c) && typeof c.key === 'string' && Number.isFinite(c.at) ? c : null;
  };
  const elapsedOf = (c) => ({ key: c.key, elapsed_ms: Math.max(0, now() - c.at) });
  const blank = (m) => JSON.stringify(m) === JSON.stringify(emptySeen());

  function setAside(raw) {
    try { kv.setItem(ASIDE, raw); } catch { /* місця нема: пошкоджене пропаде, але гра піде далі */ }
    kv.removeItem(BLOCK);
  }

  return {
    // → { seq, seen, current, archive, damaged }: усе в «запакованій» формі, розпаковує гравець (`trial.js`). Пошкоджений блок ЛИШАЄТЬСЯ на місці
    // (крок 2б: нічого не підміняється мовчки); віддається `damaged: true` і порожнє, а відкласти його вбік може лише `setAside()`, на слово гравця.
    async load() {
      let found = readBlock();
      if (!found) { migrateLegacy(); found = readBlock(); }
      const damaged = Boolean(found?.damaged);
      if (found && !damaged) dropLegacy();                 // переїзд не вдався (старе не розібралось): ключі лишаються, доки нема чим їх замінити
      const block = damaged || !found ? blankBlock() : found.block;
      const clock = !damaged && readClock();
      return { seq: block.seq, seen: block.memory, current: block.current, archive: block.archive, damaged, clock: clock ? elapsedOf(clock) : null };
    },

    // Початок екрана з таймером (№541): ставить склад. Той самий ключ удруге не скидає — каже, скільки минуло. → { key, elapsed_ms }.
    async clockStart(key) {
      if (typeof key !== 'string' || !key || key.length > 200) throw new Rejected('ключ годинника має неправильну форму');
      const known = readClock();
      if (known?.key === key) return elapsedOf(known);
      kv.setItem(CLOCK, JSON.stringify({ key, at: now() }));
      return { key, elapsed_ms: 0 };
    },

    // Відкласти поточний блок (пошкоджений чи такий, що гра не змогла розпакувати): не видаляється, а переїжджає в окремий ключ; наступний `load()` дасть чисте.
    async setAside() {
      const raw = kv.getItem(BLOCK);
      if (raw !== null && raw !== undefined) setAside(raw);
    },

    // Пакет: { op, expect_seq, current: запис | null, archive: { upsert: [запис], remove: [id] }, memory_delta }. Тіло йде синхронно до самого запису:
    // викликана, заглушка пише в тому ж такті (закриття сторінки одразу після ходу не губить його).
    async save(pkg) {
      if (!isObject(pkg)) throw new Rejected('пакет має неправильну форму');
      const found = readBlock();
      if (found?.damaged) throw new Rejected('збереження пошкоджене');
      const block = found?.block ?? blankBlock();
      if (pkg.op && pkg.op === block.op) return { seq: block.seq, replay: true };      // цей самий пакет уже записано, а відповідь загубилась
      if (pkg.expect_seq !== block.seq) throw new Conflict(`очікували крок ${pkg.expect_seq}, у складі ${block.seq}`);
      let memory;
      try { memory = apply(block.memory, pkg.memory_delta ?? {}); } catch { throw new Rejected('приріст пам\'яті не застосувався'); }
      checkPackage(pkg, memory);
      const list = mergeList(block.archive.list, pkg.archive);
      if (list.length > LIMITS.careers) throw new Rejected('забагато кар\'єр у профілі');
      if (!wipeAllowed && pkg.current === null && list.length === 0 && blank(memory) && (block.archive.list.length > 0 || !blank(block.memory))) throw new Rejected(WIPE_TEXT);      // повне стирання (SQL 621)
      const next = { v: 2, seq: block.seq + 1, op: pkg.op ?? null, memory, current: pkg.current, archive: { v: 1, list } };
      try { kv.setItem(BLOCK, JSON.stringify(next)); } catch { throw new Rejected('сховище браузера не прийняло запис'); }
      return { seq: next.seq };
    },
  };
}
