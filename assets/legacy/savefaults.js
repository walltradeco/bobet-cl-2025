// ТЕСТ (лише STAGE; прибирається разом із меню «Тест»): штучні збої збереження, щоб побачити екрани кроку 2б. Після кроку 4 склад — справжня база, тож жоден збій не чіпає даних у ній:
// усе робиться навколо звернень до складу (`trial.configure({ wrap })`): обрив і повільність — відмова чи затримка звернення, «Зіграв інший пристрій» — штучний конфлікт на наступний запис
// (далі гра справді підтягує збережене з бази), «Пошкодити» — читання «пошкоджене» без звернення до бази.
import * as trial from './trial.js';
import { Conflict, Offline, Rejected } from './saver.js';
import { emptySeen } from './game/record.js';

const ONCE = 'choice-fault-once';                 // sessionStorage: збій на наступне відкриття сторінки
const DAMAGED = 'choice-fault-damaged';           // sessionStorage: штучне «пошкоджене» тримається, доки його не зняти («Почати нову кар'єру» чи «Полагодити назад»)
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

let link = 'ok';                                  // 'ok' | 'slow' | 'offline' | 'broken' — для записів і таймера; живе, доки відкрита сторінка
let once = null;                                  // 'slow' | 'offline' — для одного відкриття сторінки
let conflictNext = false;                         // наступний запис «програє» іншому пристрою
let fakeDamage = false;

export const getLink = () => link;
export const setLink = (mode) => { link = mode; };

const session = (act) => { try { return act(sessionStorage); } catch { return null; } };      // приватний режим: без разових збоїв

// Звичайний шлях — прямий виклик у тому ж такті: запис не чекає зайвого. `what`: 'load' · 'save' · 'aside' · 'clock'.
export function wrap(call, what) {
  if (fakeDamage) {
    if (what === 'load') return Promise.resolve({ seq: 0, seen: emptySeen(), current: null, archive: { v: 1, list: [] }, damaged: true, clock: null });      // бази не чіпаємо
    if (what === 'aside') { fakeDamage = false; session((s) => s.removeItem(DAMAGED)); return Promise.resolve(null); }                                  // нічого не відкладаємо: справжнє збереження ціле
  }
  if (what === 'load' && once) {
    const kind = once;
    once = null;
    return kind === 'offline' ? Promise.reject(new Offline()) : wait(2500).then(call);
  }
  if (what === 'save' && conflictNext) {
    conflictNext = false;
    return Promise.reject(new Conflict('тест: інший пристрій зберіг раніше'));
  }
  if ((what === 'save' || what === 'clock') && link === 'offline') return Promise.reject(new Offline());
  if (what === 'save' && link === 'broken') return Promise.reject(new Rejected('тест'));
  if ((what === 'save' || what === 'clock') && link === 'slow') return wait(2000).then(call);
  return call();
}

export function install() {
  once = session((s) => { const v = s.getItem(ONCE); s.removeItem(ONCE); return v; });
  fakeDamage = session((s) => s.getItem(DAMAGED)) === '1';
  trial.configure({ wrap });
}

export function reloadWith(kind) {
  session((s) => s.setItem(ONCE, kind));
  location.reload();
}

// «Інший пристрій зберіг»: наступний наш запис дасть конфлікт, і гра підтягне те, що справді в базі.
export function otherDevice() {
  conflictNext = true;
  return true;
}

export function damage() {
  session((s) => s.setItem(DAMAGED, '1'));
  location.reload();
}

// Зняти штучне «пошкоджене» (його ж знімає й «Почати нову кар'єру» на тому екрані).
export function repair() {
  if (!session((s) => s.getItem(DAMAGED))) return false;
  session((s) => s.removeItem(DAMAGED));
  location.reload();
  return true;
}
