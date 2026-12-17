// ТЕСТ (лише STAGE; прибирається разом із меню «Тест»): штучні збої збереження, щоб побачити екрани кроку 2б, поки бази нема.
import * as trial from './trial.js';
import { Offline, Rejected } from './saver.js';
import { ASIDE, BLOCK } from './store-local.js';

const ONCE = 'choice-fault-once';                 // sessionStorage: збій на наступне відкриття сторінки
const MARK = '{пошкоджено';                       // так псуємо блок: за префіксом його можна полагодити назад, пробу не губимо
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

let link = 'ok';                                  // 'ok' | 'slow' | 'offline' | 'broken' — для записів; живе, доки відкрита сторінка
let once = null;                                  // 'slow' | 'offline' — для одного відкриття сторінки

export const getLink = () => link;
export const setLink = (mode) => { link = mode; };

// Звичайний шлях — прямий виклик у тому ж такті: запис не чекає зайвого.
export function wrap(call, what) {
  if (what === 'load' && once) {
    const kind = once;
    once = null;
    return kind === 'offline' ? Promise.reject(new Offline()) : wait(2500).then(call);
  }
  if (what === 'save' && link === 'offline') return Promise.reject(new Offline());
  if (what === 'save' && link === 'broken') return Promise.reject(new Rejected('тест'));
  if (what === 'save' && link === 'slow') return wait(2000).then(call);
  return call();
}

export function install() {
  try {
    once = sessionStorage.getItem(ONCE);
    sessionStorage.removeItem(ONCE);
  } catch { /* приватний режим: без разових збоїв */ }
  trial.configure({ wrap });
}

export function reloadWith(kind) {
  sessionStorage.setItem(ONCE, kind);
  location.reload();
}

// «Інший пристрій зберіг»: крок складу росте, тож наступний наш запис дасть конфлікт.
export function otherDevice() {
  const raw = localStorage.getItem(BLOCK);
  if (!raw) return false;
  const block = JSON.parse(raw);
  block.seq += 1;
  block.op = `test-${Date.now()}`;
  localStorage.setItem(BLOCK, JSON.stringify(block));
  return true;
}

export function damage() {
  const raw = localStorage.getItem(BLOCK);
  if (!raw || raw.startsWith(MARK)) return;
  localStorage.setItem(BLOCK, MARK + raw);
  location.reload();
}

// Повернути те, що було до «пошкодити» (і з місця, куди його відклали кнопкою «Почати нову кар'єру»).
export function repair() {
  for (const key of [BLOCK, ASIDE]) {
    const raw = localStorage.getItem(key);
    if (!raw?.startsWith(MARK)) continue;
    localStorage.setItem(BLOCK, raw.slice(MARK.length));
    if (key === ASIDE) localStorage.removeItem(ASIDE);
    location.reload();
    return true;
  }
  return false;
}
