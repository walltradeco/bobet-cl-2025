// Склад над базою (крок 4 плану збереження в базі під профілем, 18.12; БЛ «Збереження в базі (SQL 620)», §2). Той самий інтерфейс, що в складу-заглушки
// `store-local.js`: `load()` / `save(пакет)` / `setAside()`, плюс `clockStart(ключ)` для таймера. Гра (`trial.js`) про базу нічого не знає.
// Нічого про браузер тут нема: виклики до бази подає викликач як `rpc(імʼя, аргументи)` → `{ data, error, status }` (форма supabase-js; `session.js`),
// тому склад перевіряється без мережі. Помилки бази перекладено на класи `saver.js`, які чекає черга:
//   PT409 / 409 → Conflict (хтось зберіг раніше) · PT422 / 422 → Rejected (пакет не прийнято) · PT401 / 401 / PGRST301 / PGRST303 → AuthLost (вхід заново, без автоповтору)
//   обрив мережі, 5xx, 408, 429 → Offline (автоповтор безпечний: пакет має `op`) · решта 4xx (400 / 403 / 404 — напр., SQL не залито) → Rejected.
import { AuthLost, Conflict, Offline, Rejected } from './saver.js';
import { emptySeen } from './game/record.js';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (error) => String(error?.message ?? error ?? '');
const KNOWN = ['Offline', 'Conflict', 'Rejected', 'AuthLost'];

// `{ error, status }` відповіді бази → помилка для черги.
export function toError({ error, status }) {
  const code = String(error?.code ?? '');
  const http = Number(status) || 0;
  const message = text(error);
  if (code === 'PT409' || http === 409) return new Conflict(message);
  if (code === 'PT401' || code === 'PGRST301' || code === 'PGRST303' || http === 401) return new AuthLost(message);
  if (code === 'PT422' || http === 422) return new Rejected(message);
  if (http === 0 || http >= 500 || http === 408 || http === 429) return new Offline(message);
  return new Rejected(message || `база відповіла ${http}`);
}

const validSeen = (m) => isObject(m) && isObject(m.cards) && isObject(m.situations) && isObject(m.lines) && Number.isFinite(m.count) && Number.isFinite(m.tick);
const validArchive = (a) => isObject(a) && a.v === 1 && Array.isArray(a.list) && a.list.every((r) => isObject(r) && typeof r.id === 'string');
const validClock = (c) => isObject(c) && typeof c.key === 'string' && Number.isFinite(c.elapsed_ms) && c.elapsed_ms >= 0;

export function createDbStore({ rpc }) {
  let lastSeq = null;      // крок складу з ОСТАННЬОГО `load()`: за ним `setAside` перевіряє, що збереження не змінилось (PT409 = «перечитай»)

  async function call(name, args) {
    let result;
    try { result = await rpc(name, args); } catch (error) { throw KNOWN.includes(error?.name) ? error : new Offline(text(error)); }      // виняток із мережі = обрив
    if (result?.error) throw toError(result);
    if (result?.data === undefined || result?.data === null) throw new Rejected('база повернула порожню відповідь');
    return result.data;
  }

  return {
    // → { seq, seen, current, archive, damaged, clock }. Нічого не пише. Збереження, що не має правильної форми, — `damaged: true` і порожнє (як у заглушки):
    // гра його не чіпає, відкласти вбік може лише гравець (`setAside`).
    async load() {
      const data = await call('stories_save_load');
      if (!isObject(data) || !Number.isInteger(data.seq) || data.seq < 0) throw new Rejected('база повернула збереження без номера кроку');
      lastSeq = data.seq;
      const ok = validSeen(data.seen) && validArchive(data.archive) && (data.current === null || isObject(data.current));
      if (!ok) return { seq: data.seq, seen: emptySeen(), current: null, archive: { v: 1, list: [] }, damaged: true, clock: null };
      return { seq: data.seq, seen: data.seen, current: data.current, archive: data.archive, damaged: false, clock: validClock(data.clock) ? data.clock : null };
    },

    // Пакет: { op, expect_seq, current, archive: { upsert, remove }, memory_delta } → { seq[, replay] }.
    async save(pkg) {
      const data = await call('stories_save', { p_pkg: pkg });
      if (!isObject(data) || !Number.isInteger(data.seq)) throw new Rejected('база повернула відповідь без номера кроку');
      return data;
    },

    // Відкласти вбік (на слово гравця): за номером кроку з останнього читання. Без читання нічого відкладати. → { part, seq } або null.
    async setAside() {
      if (lastSeq === null) return null;
      return call('stories_save_set_aside', { p_expect_seq: lastSeq });
    },

    // Таймер екрана почався (№541): початок ставить база; той самий ключ удруге — не скидає, а каже, скільки минуло. → { key, elapsed_ms }.
    async clockStart(key) {
      const data = await call('stories_clock_start', { p_key: key });
      if (!isObject(data) || typeof data.key !== 'string' || !Number.isFinite(data.elapsed_ms)) throw new Rejected('база повернула годинник у дивній формі');
      return { key: data.key, elapsed_ms: Math.max(0, data.elapsed_ms) };
    },
  };
}
