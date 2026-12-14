// Травми (Choice, крок 2, №859): дзеркало `tools/stories_core/injuries_end.py` (ключ `inj` набору `final_ep`) для віку 17–26. Кожен негативний удар по Фізичній
// формі (дві події сезону й подія-удар) — травма з пропуском матчів; тяжкість і тривалість; місце в сезоні; після повернення «не в формі». Матч, на який припав
// пропуск, гравець не грає (замість нього картка про відновлення). Кінця кар'єри через травму в пробі нема (у симуляторі до 26 — у менш ніж 1 % кар'єр).
// Чисті функції; числа — `data-numbers.js` (`injury`).
import { NUMBERS } from './data-numbers.js';
import { clamp, next } from './rng.js';
import * as privileges from './privileges.js';

const I = NUMBERS.injury;
export const MATCHES = I.matches;                                  // матчів у сезоні (як у симуляторі)
// На який матч сезону припадає кожен із 5 епізодів (рівномірно): 3-й, 10-й, 17-й, 23-й, 30-й.
export const positions = (episodes) => Array.from({ length: episodes }, (_, i) => Math.floor(((i + 0.5) * MATCHES) / episodes));

const int = (u, n) => Math.min(n - 1, Math.floor(u * n));
const shift = (u, pm) => int(u, 2 * pm + 1) - pm;                  // ціле від −pm до +pm, усі рівноймовірні

// Свої числа КОЖНОЇ кар'єри (№568, №694): шанс ±10 %, знижка за дисципліну, штраф «не в формі», частки тяжкості, проміжки матчів, половина пропуску.
export function variance(roll) {
  const u = Array.from({ length: 4 }, roll);                       // порядок як у симуляторі: шанс · дисципліна · вік (до 21 не діє) · штраф
  const q = I.qty;
  const w = Array.from({ length: 10 }, () => roll() * 2 - 1);
  const k = (i, pc) => 1 + (w[i] * pc) / 100;
  const share = I.share.map((s, i) => s * (100 + Math.floor(((w[i] + 1) / 2) * (2 * q.share + 1)) - q.share));
  let top = 0;
  const tiers = I.tiers.map(([lo, hi], i) => {
    const lo2 = Math.max(top + 1, Math.floor(lo * k(3 + i, q.tiers) + 0.5));
    top = Math.max(lo2, Math.floor(hi * k(3 + i, q.tiers) + 0.5));
    return [lo2, top];
  });
  return {
    chance: (100 + shift(u[0], I.chance_pm)) / 100,
    cut: (I.disc_cut + shift(u[1], I.disc_pm)) / 100,
    pen: I.mark.map((p) => Math.max(0, p + shift(u[3], I.mark_pm))),
    share,
    tiers,
    sev: I.sev_k === 1 ? 1 : I.sev_k * k(6, q.sev),
    half: I.half * k(8, q.half),
    short: 1 - (1 - I.short) * k(9, q.short),
  };
}

const relCut = (rel) => (rel >= I.soc.t75 ? I.soc.v75 : rel >= I.soc.t60 ? I.soc.v60 : 1);
const shield = (disc) => (disc >= 90 ? 1 : disc >= 75 ? 0.8 : disc >= 60 ? 0.4 : 0);

// У скільки разів шанс травми цієї кар'єри в цю мить відрізняється від базового (№598, №602): дисципліна 75+ — рідше. `by` — частка, на яку шанс зменшує «Машина» (№612, `privileges.cut`).
export const factor = (own, disc, by = 0) => I.norm * own.chance * (disc >= I.disc_at ? 1 - own.cut : 1) * (1 - by);

// Тяжкість (0 легка · 1 середня · 2 важка) й кількість пропущених матчів; Форма 75+ перед ударом вкорочує пропуск на третину.
function hurt(state, own, fitWas, list) {
  const total = own.share[0] + own.share[1] + own.share[2];
  const sev = (own.share[2] / total) * own.sev;
  const light = ((1 - sev) * own.share[0]) / (own.share[0] + own.share[1]);
  const x = next(state);
  const tier = x < light ? 0 : x < 1 - sev ? 1 : 2;
  const [lo, hi] = own.tiers[tier];
  let n = lo + int(next(state), hi - lo + 1);
  if (fitWas >= I.fit_high) n = Math.max(1, Math.floor(n * own.short + 0.5));
  const quick = privileges.cut(state, 'recovery');             // №612: «Швидке відновлення» — коротший пропуск (після правила «Форма 75+», як у симуляторі)
  if (quick) n = Math.max(1, Math.floor(n * (1 - quick) + 0.5));
  list.push({ tier, n });
}

// Які травми трапляться в цьому сезоні: дві події (негативна по Фізичній формі — травма) і подія-удар. `stats` — показники, з якими герой підходить до цих подій
// (у симуляторі це вже після росту сезону, тож гра передає старт + ріст).
export function roll(state, own, age, stats = state.stats) {
  const list = [];
  const mult = age >= I.gm_age ? I.gm[1] : I.gm[0];
  let fit = stats.fit;
  const disc = stats.disc;
  const soc = relCut(stats.rel);
  const machine = privileges.cut(state, 'injury');             // №612: «Машина» — травми рідші
  for (let e = 0; e < 2; e++) {
    const axis = I.axes[int(next(state), I.axes.length)];
    let mag = (1 + int(next(state), 3)) * mult;
    let pn = I.neg_p * (axis === 'fit' && fit >= I.fit_low ? I.fit_low_k : 1) * soc;
    if (axis === 'fit') pn = Math.min(1, pn * factor(own, disc, machine));
    const neg = next(state) < pn;
    if (axis !== 'fit') continue;
    if (neg && fit >= I.fit_high) mag *= 2 / 3;
    const was = fit;
    fit = clamp(fit + (neg ? -mag : mag), 0, 100);
    if (neg) hurt(state, own, was, list);
  }
  const q = I.blow_p * (1 - shield(disc));
  const f = factor(own, disc, machine);
  const blow = () => {
    const was = fit;
    fit = clamp(fit - 5 * I.sev_p * (was >= I.fit_high ? 2 / 3 : 1), 0, 100);
    hurt(state, own, was, list);
  };
  if (next(state) < q) {
    if (next(state) < f) blow();
  } else if (f > 1 && next(state) < ((f - 1) * q) / (1 - q)) blow();
  return list;
}

// Де в сезоні припали пропуски: кожна травма цілком уміщається; після повернення ще пів пропущеного «не в формі» (штраф оцінки), що не вмістилось — на наступний сезон.
// `starts` — з якого матчу починається кожна травма; без нього кидаємо тут (так робить гра).
export function place(state, own, list, carry = [], starts = null) {
  const slot = Array(MATCHES).fill(0);                              // 0 — здоровий · −1 — пропуск · >0 — штраф «не в формі»
  const next_ = [];
  const mark = (a, length, pen) => {
    for (let j = a; j < Math.min(a + length, MATCHES); j++) if (slot[j] >= 0) slot[j] = Math.max(slot[j], pen);
    if (a + length > MATCHES && pen > 0) next_.push([Math.min(a + length - MATCHES, length), pen]);
  };
  for (const [length, pen] of carry) mark(0, length, pen);
  const injuries = list.map(({ tier, n }, i) => {
    const len = Math.min(n, MATCHES);
    const a = starts ? starts[i] : int(next(state), MATCHES - len + 1);
    for (let j = a; j < a + len; j++) slot[j] = -1;
    mark(a + len, Math.floor(len * own.half), own.pen[tier]);
    return { tier, n: len, at: a };
  });
  const miss = slot.filter((x) => x === -1).length;
  const marks = slot.filter((x) => x > 0);
  return { list: injuries, miss, marks, slot, carry: next_ };
}

// Штраф оцінки сезону за матчі «не в формі» (№603): 0,05 за пункт, розкладено на матчі без пропуску.
export const penalty = (season) => (season.marks.length ? (I.mark_rate * season.marks.reduce((a, b) => a + b, 0)) / (MATCHES - season.miss) : 0);

// Ріст за сезон уже виміряно в середньому разом із травмованими, тому здорового сезону трохи піднімаємо, а травмованого опускаємо — середнє лишається тим самим.
export function adjust(grown, age, hurtNow) {
  const d = I.growth[age];
  const p = I.rate[age];
  const out = {};
  for (const [k, v] of Object.entries(grown)) out[k] = v + (d[k] || 0) * (hurtNow ? 1 - p : -p);
  return out;
}
