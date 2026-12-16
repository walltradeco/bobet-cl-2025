// Відкат вибору (№478, №540, №725; макет №2 «decision-undo», прийнято 15.12). Вигляду тут нема, лише правила.
// «Коробка» проби: `box = { game, undo }` — стан гри (чисті функції `season.js`) і те, що відкат тримає ПОЗА станом.
// Лічильник мусить жити поза `game`: відкат повертає стан, і лічильник усередині повернувся б разом із ним (відкатів було б безліч).
// Знімок — копія стану ДО останнього вибору (картка чи момент матчу, зокрема «згорілий» за таймером, №725). Зерно кидків лежить у стані,
// тож повтор того самого вибору дає той самий результат: удача не перекидається.
import { copy } from './rng.js';

// Відкатів за сезон (№478, 🔢): Легко 2 · Нормально 1 · Складно 0. У пробі складність одна, «Нормально» (№843); решту показує меню «Тест».
export const LIMIT = { 'Легко': 2, 'Нормально': 1, 'Складно': 0 };

// Відкотити можна лише з екрана наслідку вибору (№540: останній вибір сезону).
const RESULT = ['card-result', 'moment-result'];
const onResult = (game) => RESULT.includes(game.season.phase);
const seasonOf = (game) => game.career.seasonNo;

export const blank = () => ({ season: 0, used: 0, snap: null, again: false });

// Що показати: `show` — блок відкату є на екрані (на «Складно» й поза наслідком його нема зовсім); `can` — кнопка діє;
// `missed` — вибір «згорів» за таймером (підпис «Повернути вибір»); `again` — гравець щойно повернувся й обирає знову;
// `key` — скільки відкатів витрачено в сезоні (годинник таймера від нього залежить, інакше після відкату він не почне заново).
export function info(box, difficulty) {
  const limit = LIMIT[difficulty];
  if (limit === undefined) throw new Error(`невідома складність ${difficulty}`);
  const u = box.undo;
  const used = u && u.season === seasonOf(box.game) ? u.used : 0;      // інший сезон — лічильник із нуля
  const left = Math.max(0, limit - used);
  const show = limit > 0 && Boolean(u?.snap) && onResult(box.game);
  return { limit, used, left, show, can: show && left > 0, missed: show && Boolean(box.game.season.last?.missed), again: Boolean(u?.again), key: used };
}

// Вибір картки чи моменту (і «не встиг»): запам'ятати стан ДО нього. Якщо після ходу екрана наслідку нема (картка без вибору, `card.flat`), відкату нема.
export function decide(box, move) {
  const before = box.game;
  const snap = copy(before);                        // знімок — ДО ходу: навіть хід, що псує вхідний стан, не зіпсує того, куди вертатись
  const after = move(before);                       // хід може кинути помилку — тоді нічого не змінилось
  const u = box.undo || (box.undo = blank());
  if (u.season !== seasonOf(before)) Object.assign(u, { season: seasonOf(before), used: 0 });
  u.snap = onResult(after) ? snap : null;
  u.again = false;
  box.game = after;
}

// Будь-який інший крок («Далі», вікно переходів, привілей…): знімок згорає — відкотити можна лише щойно зроблений вибір.
export function other(box, move) {
  box.game = move(box.game);
  if (box.undo) Object.assign(box.undo, { snap: null, again: false });
}

// Повернутись до вибору: стан — знімок, відкат витрачено, гравець обирає знову (з таймером, якщо картка гаряча).
export function revert(box, difficulty) {
  const i = info(box, difficulty);
  if (!i.can) throw new Error('відкат зараз недоступний');
  const u = box.undo;
  box.game = u.snap;
  Object.assign(u, { season: seasonOf(box.game), used: i.used + 1, snap: null, again: true });
}
