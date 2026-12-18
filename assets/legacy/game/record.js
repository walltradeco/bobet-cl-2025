// «Запис кар'єри» для збереження (крок 1 плану збереження в базі під профілем, 17.12): стан гри БЕЗ пам'яті баченого + одна пам'ять на профіль.
// Лише чисті функції: ні сховища, ні мережі, ні годинника. Базу й екрани підключають пізніше (крок 2); сюди їх нічого не тягне.
//
// Чому: «бачене» (картки, ситуації матчу, рядки тексту; №707) переживає кар'єру й зараз копіюється в КОЖЕН стан, знімок відкату й знімок зупинки
// (≈ 47 КБ замість ≈ 6 КБ на 21 році). Тут воно живе окремо: п'ять полів у `seen`, у стані лишаються лише сліди самої кар'єри (`once`, `flags`, `top`).
//
// Відкат: знімок «до вибору» мусить повернути й пам'ять «до вибору», інакше повтор того самого вибору покаже інші рядки (виміряно 17.12: на 1699
// повторах 1299 дали інший текст на екрані). Тому в записі лежить `undo_back`: що змінити в пам'яті профілю, щоб вона стала такою, як у знімку.
import { copy } from './rng.js';
import { memoryOf } from './season.js';

// Номер випуску гри, під яким кар'єра почалась (§5.2 плану). Піднімають ВРУЧНУ, коли міняється те, що впливає на гру (числа, механіка, добір
// карток); виправлення помилок і опечаток його не піднімають. Лежить у записі, не в стані: `state.version` (7) і відбиток правил не міняються.
export const ENGINE_VER = 1;

// Пам'ять бачених, п'ять полів: учасника, а не кар'єри. Той самий список у `season.memoryOf` і `replay.js` — це перевіряє розділ 22.
export const SEEN = ['cards', 'count', 'situations', 'lines', 'tick'];
const MAPS = ['cards', 'situations', 'lines'];      // ключ → «на якому кроці бачили»
const SCALARS = ['count', 'tick'];
export const emptySeen = () => ({ cards: {}, count: 0, situations: {}, lines: {}, tick: 0 });

const isSeen = (key) => SEEN.includes(key);

// Стан → { стан без пам'яті бачених, пам'ять бачених }. Вхід не мутує: обидва результати — глибокі копії.
export function split(state) {
  const memory = Object.fromEntries(Object.entries(state.memory).filter(([key]) => !isSeen(key)));
  return { state: copy({ ...state, memory }), seen: memoryOf(state) };
}

// Назад: стан без пам'яті + пам'ять бачених. Порядок ключів як у `newCareer` (спершу п'ять полів, далі сліди кар'єри): так JSON збігається байт у байт.
export function join(state, seen) {
  const full = copy(state);
  const blank = emptySeen();
  full.memory = { ...Object.fromEntries(SEEN.map((key) => [key, copy(seen?.[key] ?? blank[key])])), ...full.memory };
  return full;
}

// Приріст пам'яті: що треба змінити в `a`, щоб вийшло `b`. Лише змінені ключі (значення; `null` — ключа в `b` нема) і змінені `count`/`tick`.
// Той самий механізм дає і «злити приріст» у профіль (`diff(було, стало)`), і «зворотний приріст» відкату (`diff(стало, було)`).
export function diff(a, b) {
  const out = {};
  for (const map of MAPS) {
    const part = {};
    for (const key of Object.keys(b[map])) if (a[map][key] !== b[map][key]) part[key] = b[map][key];
    for (const key of Object.keys(a[map])) if (!(key in b[map])) part[key] = null;
    if (Object.keys(part).length) out[map] = part;
  }
  for (const key of SCALARS) if (a[key] !== b[key]) out[key] = b[key];
  return out;
}

// Застосувати приріст до пам'яті; повертає нову, вхід не мутує.
export function apply(seen, change) {
  const out = copy(seen);
  for (const map of MAPS) {
    for (const [key, value] of Object.entries(change[map] || {})) {
      if (value === null) delete out[map][key];
      else out[map][key] = value;
    }
  }
  for (const key of SCALARS) if (key in change) out[key] = change[key];
  return out;
}

// Запис кар'єри: обгортка проби `{ id, form, boost, game, undo, replay, clock }` → `{ rec, seen }`. У `rec` стан (і знімок відкату) без пам'яті,
// порядок і набір решти ключів не міняються; `seen` — пам'ять профілю на цей момент (її пишуть окремо, приростом `diff(було, seen)`).
// `engineVer` — випуск гри, під яким кар'єра ПОЧАЛАСЬ (крок 4): не випуск сторінки. Інакше після першого підняття `ENGINE_VER` база відхиляла б кожен запис старої кар'єри.
export function pack(current, engineVer = ENGINE_VER) {
  const rec = { engine_ver: engineVer };
  const seen = memoryOf(current.game);
  for (const [key, value] of Object.entries(current)) {
    if (value === undefined) continue;
    if (key === 'game') rec.state = split(value).state;
    else if (key === 'undo' && value?.snap) {
      rec.undo = { ...copy({ ...value, snap: null }), snap: split(value.snap).state };
      rec.undo_back = diff(seen, memoryOf(value.snap));
    } else rec[key] = copy(value);
  }
  return { rec, seen };
}

// Назад: `rec` + пам'ять профілю → обгортка проби, байт у байт така, як була. Знімок відкату отримує свою пам'ять: профільну зі зворотним приростом.
export function unpack(rec, seen) {
  if (!Number.isInteger(rec.engine_ver) || rec.engine_ver < 1) throw new Error('запис без номера випуску гри');
  if (rec.engine_ver > ENGINE_VER) throw new Error(`запис новішої версії гри (${rec.engine_ver} > ${ENGINE_VER})`);
  const current = {};
  for (const [key, value] of Object.entries(rec)) {
    if (key === 'engine_ver' || key === 'undo_back') continue;
    if (key === 'state') current.game = join(value, seen);
    else if (key === 'undo' && value?.snap) {
      if (!rec.undo_back) throw new Error('знімок відкату без зворотного приросту пам\'яті');
      current.undo = { ...copy({ ...value, snap: null }), snap: join(value.snap, apply(seen, rec.undo_back)) };
    } else current[key] = copy(value);
  }
  return current;
}

// Архівний запис кар'єри: знімки зупинок без пам'яті. Назад вони отримують порожню пам'ять: `replay.begin` однаково замінює п'ять полів
// «останньою пам'яттю учасника» (№707), тож у знімку вони зайві; порожня форма лише рятує від стану без `cards`.
export function packRec(rec) {
  const out = copy(rec);
  for (const age of Object.keys(out.stops || {})) out.stops[age] = split(out.stops[age]).state;
  return out;
}

export function unpackRec(rec) {
  const out = copy(rec);
  for (const age of Object.keys(out.stops || {})) out.stops[age] = join(out.stops[age], emptySeen());
  return out;
}
