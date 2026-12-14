// Привілеї 90+ (Choice, крок В «Привілеї», хвиля 1, 14.12): дзеркало `privileges.privileges` і `privileges.init` симулятора (набір `final_ep`: №610, №612, №622, №735, №745) для пробної гри.
// Хвиля 1 — шість привілеїв: «Ім'я в лізі», «Майстер моменту», «Везіння» (внутрішня назва «Бонус до кидків», №749) — навички зі спільного набору; «Машина» і «Швидке відновлення» — Форма;
// «Не ламається» — Ментальність (без вибору, Q10). Лише ПЕРШИЙ привілей на показник (Q4: «Твого тижня» в пробі нема, тож другого й посилення нема). «Крижаний» з проби прибрано (Q8).
// Стан — `state.career.privs`: `{ sk1?: { key, on }, … }` (`on: false` — загублений: чекає свій показник, на 90 повертається той самий) і `state.career.privOffer` — черга показників,
// де привілей щойно відкрився й чекає вибору гравця (екран «Привілей»). Складність у пробі одна («Нормально»): привілей діє, поки показник вище 80; на 80 і нижче губиться (№121, №735).
// Оцінка — раз на кінець сезону, ПІСЛЯ Довіри й ДО переходів (`bridge.close`), як у симуляторі (`status_awards.coach_and_trust` → `privileges.season_end`).
// Сила привілею — одна на кар'єру (25–35 %), окремий потік зі зерна (`fork`), як `captain.fromAge`: головний потік гри не зсувається.
import { NUMBERS } from './data-numbers.js';
import { fork } from './rng.js';

const K = NUMBERS.priv;

// Показники, що дають привілеї в пробі; решта (Дисципліна, Стосунки, Популярність, Репутація) — друга хвиля чи поза пробою.
export const STATS = ['sk1', 'sk2', 'sk3', 'fit', 'ment'];
const SKILLS = ['sk1', 'sk2', 'sk3'];

// Що пропонується показнику: навичкам — спільний набір з трьох (кожен береться лише раз), Формі — пара, Ментальності — один.
const OWN = { fit: ['machine', 'recovery'], ment: ['unbroken'] };

// Тексти затверджено Богданом 13.12 (`bobet/docs/STORIES-привілеї-тексти-13.12.md`): назва ≤ 21 знак, фраза ≤ 90, без цифр і слова «привілей».
export const NAMES = { name: 'Ім’я в лізі', master: 'Майстер моменту', luck: 'Везіння', machine: 'Машина', recovery: 'Швидке відновлення', unbroken: 'Не ламається' };
export const TEXTS = {
  name: 'Слава про тебе росте швидше.',
  master: 'Фірмовий прийом у моментах матчу вдається частіше.',
  luck: 'Усі моменти матчу вдаються трохи частіше.',
  machine: 'Травми трапляються рідше.',
  recovery: 'Травми минають швидше.',
  unbroken: 'Ментальність рідше просідає.',
};

// Яка «річ» гри полегшується яким привілеєм (`privileges.EFFECT` симулятора; «Майстер моменту» і «Везіння» грають лише в моментах матчу — `moment`).
const EFFECT = { name: 'fame', machine: 'injury', recovery: 'recovery', unbroken: 'ment_neg' };

const own = (state) => state.career?.privs ?? {};                // без `career` (проби травм і матчів на голих станах) привілеїв нема

// Сила привілею цієї кар'єри: `e` ± `e_pm` пунктів, рівномірно (одна на кар'єру, №612, №568). «Легко» (+5) у пробі нема.
export const strength = (seed) => (K.e + Math.floor(fork(seed, 'priv')() * (2 * K.e_pm + 1)) - K.e_pm) / 100;

// Чи діє зараз привілей `key` (взятий і не загублений).
export const has = (state, key) => Object.values(own(state)).some((p) => p.on && p.key === key);

// На яку частку полегшена річ: 0, якщо відповідного привілею нема (як `privileges.cut`). Для «Не ламається» (`ment_neg`) у пробі це лише заготовка: випадкових негативних подій
// Ментальності гра не розігрує (кризова картка вмикається при ≤ 29), тож вимірного ефекту нема (Q10, 13.12).
export function cut(state, effect) {
  const key = Object.keys(EFFECT).find((k) => EFFECT[k] === effect);
  return key && has(state, key) ? strength(state.career.seed) : 0;
}

// Поправка до шансу кнопки моменту, у частках: «Майстер моменту» — +10 пунктів фірмовому варіанту (`skill75` / `skill90`), «Везіння» — +5 усім кнопкам, стеля 95 % (№748, №749).
// Гарантовані кнопки (`p = 1`) і удар партнера не чіпаються — це перевіряє `match.option`.
export function momentBonus(state, kind) {
  const m = K.moment;
  return ((has(state, 'master') && kind.startsWith('skill') ? m.master : 0) + (has(state, 'luck') ? m.luck : 0)) / 100;
}
export const momentTop = K.moment.top / 100;

// Які привілеї ще вільні для показника: навичкам — набір мінус усе вже зайняте іншими навичками (взяте й загублене: загублений чекає свою навичку, №745).
export function free(state, stat) {
  if (OWN[stat]) return OWN[stat].filter((k) => k !== own(state)[stat]?.key);
  const taken = new Set(SKILLS.filter((s) => s !== stat).map((s) => own(state)[s]?.key).filter(Boolean));
  return K.pool.filter((k) => !taken.has(k));
}

// Оцінка наприкінці сезону. Повертає події (`lost` / `back`) для рядка підсумку; показники, що вперше дійшли до 90, іде у чергу вибору `career.privOffer`.
// Показник вище 80 привілей тримає; на 80 і нижче губить (№735); загублений повертається той самий, коли показник знову 90+ (№610).
export function season(state) {
  const c = state.career;
  c.privs = c.privs ?? {};
  c.privOffer = [];
  const events = [];
  for (const stat of STATS) {
    const v = state.stats[stat];
    const p = c.privs[stat];
    if (v >= K.at) {
      if (!p) c.privOffer.push(stat);
      else if (!p.on) {
        p.on = true;
        events.push({ stat, kind: 'back', key: p.key });
      }
    } else if (p && p.on && v <= K.at - K.drop) {
      p.on = false;
      events.push({ stat, kind: 'lost', key: p.key });
    }
  }
  return events;
}

// Що показує екран «Привілей» зараз: показник, на якому відкрився привілей, і з чого вибирати (одна картка — Ментальність чи останній вільний із набору).
export function offer(state) {
  const stat = (state.career.privOffer ?? [])[0];
  if (!stat) return null;
  return { stat, options: free(state, stat).map((key) => ({ key, name: NAMES[key], text: TEXTS[key] })), left: state.career.privOffer.length };
}

// Гравець вибрав. Кидає помилку, коли такого привілею не пропонували.
export function choose(state, key) {
  const o = offer(state);
  if (!o) throw new Error('привілею зараз ніхто не пропонує');
  if (!o.options.some((x) => x.key === key)) throw new Error(`привілей «${key}» цьому показнику не пропонували`);
  state.career.privs[o.stat] = { key, on: true };
  state.career.privOffer.shift();
}
