// Загальний рейтинг героя (Choice, пробна версія): середнє показників з вагами ролі, зі стелею (№282, №340): 91 — звичайний максимум, 92–94 лише «супер-карʼєра», вище
// не буває. Стеля стискає лише загальний рейтинг, самі показники лишаються. Правило й числа — `tools/stories_core/hero.py` (`init_rating_cap`) і
// `status_awards.season_status`; числа — `data-numbers.js` (`cap`); звіряє `tools/stories_game_check.py` (п. 12). Вигляду тут нема.
import { NUMBERS } from './data-numbers.js';
import { fork } from './rng.js';

const C = NUMBERS.cap;

// Своя стеля КОЖНОЇ карʼєри (№340): окремий потік зі зерна — головний не зсувається, а збережена проба щоразу дістає ту саму.
export function capOf(seed) {
  const [after, longer] = C.tail;
  let x = -C.tail_mean * Math.log(1 - fork(seed, 'cap')());
  if (x > after) x = after + (x - after) * longer;
  return Math.min(C.top, C.base + x);
}

// Понад 90 рейтинг мʼяко тягнеться до своєї стелі (без «полички» рівно на одному числі).
export function squeeze(raw, cap) {
  let r = raw > C.over ? C.over + (raw - C.over) * C.k : raw;
  if (r > C.over) r = C.over + (cap - C.over) * Math.tanh((r - C.over) / ((cap - C.over) * C.soft));
  return r;
}

export function ratingOf(role, stats, seed) {
  const w = NUMBERS.roles[role].w;
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  const raw = Object.entries(w).reduce((a, [k, v]) => a + stats[k] * (v / sum), 0);
  return Math.round(squeeze(raw, capOf(seed)));
}
