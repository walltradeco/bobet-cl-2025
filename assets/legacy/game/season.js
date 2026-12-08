// Пробна версія Choice: герой і один сезон у молодіжці — 5 епізодів «картка + матч» і підсумок.
// Чисті функції: приймають стан і повертають новий (його можна зберегти в браузері й відкотити). Вигляду тут нема.
import * as cards from './cards.js';
import * as match from './match.js';
import { NUMBERS } from './data-numbers.js';
import { castFor, CLUBS, fill } from './cast.js';
import { between, clamp, copy, gauss, next } from './rng.js';

const EPISODES = 5;
const START = NUMBERS.start;
const SEASON = NUMBERS.season;

// Старт героя — як у симуляторі: випадкові показники, пакет характеру, «свій / чужий» клуб.
export function newCareer({ name, role, accent, character, club, seed, memory }) {
  if (!NUMBERS.roles[role]) throw new Error(`невідома роль ${role}`);
  if (!NUMBERS.characters[character]) throw new Error(`невідомий характер ${character}`);
  if (!CLUBS[club]) throw new Error(`невідомий клуб ${club}`);
  const state = {
    version: 1, rng: seed >>> 0,
    hero: { name, role, accent, character, club },
    // Бачені картки, ситуації й рядки гра пам'ятає між кар'єрами (№707); «раз на кар'єру», сліди й вершини — лише в межах кар'єри.
    memory: { cards: {}, count: 0, situations: {}, lines: {}, tick: 0, ...copy(memory || {}), once: [], flags: [], top: {} },
  };
  const stat = () => clamp(gauss(state, START.mu, START.sd), START.min, START.max);
  const stats = { sk1: stat(), sk2: stat(), sk3: stat(), fit: stat(), ment: stat() };
  stats.disc = clamp(gauss(state, START.disc_mu, START.disc_sd), START.disc_min, START.disc_max);
  Object.assign(stats, { trust: START.trust, rel: START.rel, pop: START.pop, rep: START.rep });

  const pack = NUMBERS.characters[character];
  const types = NUMBERS.roles[role].t;
  for (const [key, d] of Object.entries(pack.pack)) {
    const slot = key in stats ? key : ['sk1', 'sk2', 'sk3'].find((s) => types[s] === key);
    stats[slot] = clamp(stats[slot] + d, 0, 100);
  }
  for (const [key, d] of Object.entries(pack.social)) stats[key] = clamp(stats[key] + d, 0, 100);
  state.stats = stats;

  const luck = clamp(Math.round(gauss(state, START.fit_mean, START.fit_sd)), -2, 2);
  const C = NUMBERS.cards;
  state.career = {
    clubFit: clamp(luck + (pack.clubs[club] || 0), -2, 2),
    cap: C.cap + Math.floor(next(state) * (2 * C.cap_pm + 1)) - C.cap_pm,
    risk: NUMBERS.difficulty.risk + (next(state) * 2 - 1) * C.risk_pm,
  };
  openSeason(state);
  return state;
}

function facts(state) {
  return {
    age: START.age, rung: 3, stint: 0, n_moves: 0, prev_delta: null, injured: false,
    loan_back: false, moved: false, starter: false, bench: false, coach: false, bought: false, captain_new: false, injury_back: false,
    contract_ends: false, cup: false, cup_won: false, cup_lost: false, title: false, title_won: false, nat: false, nat_lost: false, survival: false,
  };
}

function openSeason(state) {
  state.season = { episode: 0, phase: 'card', dealt: [], net: {}, temp: {}, now: [], crises: 0, base: null, matches: [], timed: 0, card: null, last: null };
  state.match = null;
  cards.markTop(state);
  const S = facts(state);
  // Як у симуляторі: перші три картки роздаються разом на старті сезону.
  for (const deal of [cards.dealStart, cards.dealMid, cards.dealMid]) {
    const card = deal(state, S);
    if (card) state.season.now.push(card.id);
    state.season.dealt.push(card ? card.id : null);
  }
  openCard(state);
}

function openCard(state) {
  const s = state.season;
  const i = s.episode;
  if (i === 3) {
    // «Твій тиждень» у пробі нема: замість нього середній ріст першого сезону за симулятором.
    for (const [k, d] of Object.entries(SEASON.growth)) state.stats[k] = clamp(state.stats[k] + d, 0, 100);
    const card = cards.dealMid(state, facts(state));
    s.dealt.push(card ? card.id : null);
  }
  if (i === 4) {
    const card = cards.dealFinal(state, facts(state));
    s.dealt.push(card ? card.id : null);
  }
  const id = s.dealt[i];
  s.card = id;
  s.phase = id ? 'card' : 'match';
  if (!id) return;
  const card = cards.cardById.get(id);
  cards.show(state, card);
  // Таймер лише на «гарячих» і не більш як дві таймерні картки поспіль (№467).
  s.timed = card.hot && s.timed < NUMBERS.timer.max_cards_in_row ? s.timed + 1 : 0;
}

// Оцінка й статус — після 4-ї картки, як у симуляторі; матчі гравця додаються в кінці.
function baseline(state) {
  const st = state.stats;
  const w = NUMBERS.roles[state.hero.role].w;
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  const rating = Math.round(Object.entries(w).reduce((a, [k, v]) => a + st[k] * (v / sum), 0));
  const delta = rating - SEASON.norm[state.hero.club];
  const relpen = Math.max(0, SEASON.rel_w * (SEASON.rel0 - st.rel));
  const score = delta + 0.12 * (st.trust - 50) + 2.5 * state.career.clubFit - relpen;
  const spread = NUMBERS.difficulty.rung_spread;
  const shift = between(state, -spread, spread);
  const rung = SEASON.cuts.filter((c) => score >= c + shift).length;
  const mark = clamp(SEASON.base + SEASON.per_delta * clamp(delta, SEASON.delta_min, SEASON.delta_max) + (rung >= 3 ? SEASON.rung_bonus : 0)
    + gauss(state, 0, SEASON.noise), SEASON.min, SEASON.max);
  return { rating, rung, mark };
}

// Те, що переходить у наступну кар'єру: зберігати окремо від самої кар'єри (кинута проба теж рахується).
export function memoryOf(state) {
  const { cards: seen, count, situations, lines, tick } = state.memory;
  return copy({ cards: seen, count, situations, lines, tick });
}

// Що зараз на екрані.
export function screen(state) {
  const s = state.season;
  if (s.phase === 'summary') return { type: 'summary', ...summary(state) };
  const head = { episode: s.episode + 1, episodes: EPISODES };
  if (s.phase === 'card') {
    const card = cards.cardById.get(s.card);
    const cast = castFor(state.hero);
    const [lo, hi] = NUMBERS.timer.card;
    const size = card.choices.map((c) => c.btn + c.hint).join('').length;
    return {
      type: 'card', ...head, id: card.id, title: card.title, text: fill(card.text, cast),
      voice: card.voices ? fill(card.voices[state.hero.character], cast) : null,
      choices: card.choices.map((c) => ({ text: fill(c.btn, cast), hint: fill(c.hint, cast), risk: c.bad !== null })),
      chance: state.career.risk,
      seconds: s.timed ? Math.round(clamp(lo + ((size - 150) / 150) * (hi - lo), lo, hi)) : null,
    };
  }
  if (s.phase === 'card-result') return { type: 'card-result', ...head, ...s.last };
  if (s.phase === 'match') return { type: 'match-intro', ...head, big: bigMatch(state) };
  const m = state.match;
  const board = { score: [m.us, m.them], opponent: m.opponent, big: m.big, plan: match.PLAN_UA[m.plan], instruction: m.instruction };
  if (s.phase === 'kickoff') return { type: 'kickoff', ...head, ...board, total: m.n };
  if (s.phase === 'moment') return { type: 'moment', ...head, ...board, ...m.view };
  if (s.phase === 'moment-result') return { type: 'moment-result', ...head, ...board, ...s.last };
  return { type: 'whistle', ...head, ...s.last };
}

// П'ятий матч — кульмінація сезону: дербі з моментом під тиском (один із п'яти, як частка великих матчів у пробі).
const bigMatch = (state) => (state.season.episode === EPISODES - 1 ? 'дербі' : null);

function need(state, phase) {
  if (state.season.phase !== phase) throw new Error(`зараз «${state.season.phase}», а не «${phase}»`);
}

function afterCard(state, result) {
  const s = state.season;
  s.last = result;
  s.phase = 'card-result';
  if (s.episode === 3) s.base = baseline(state);
}

export function chooseCard(state, i) {
  need(state, 'card');
  const out = copy(state);
  const card = cards.cardById.get(out.season.card);
  const result = cards.play(out, card, i);
  result.text = fill(result.text, castFor(out.hero));
  afterCard(out, result);
  return out;
}

export function missCard(state) {
  need(state, 'card');
  const out = copy(state);
  afterCard(out, cards.miss(out));
  return out;
}

// «Далі»: єдина кнопка між екранами, де нема вибору.
export function proceed(state) {
  const out = copy(state);
  const s = out.season;
  if (s.phase === 'card-result') s.phase = 'match';
  else if (s.phase === 'match') {
    if (s.episode === 3 && !s.base) s.base = baseline(out);
    match.start(out, bigMatch(out));
    s.phase = 'kickoff';
  } else if (s.phase === 'kickoff') {
    match.moment(out);
    s.phase = 'moment';
  } else if (s.phase === 'moment-result') {
    if (s.last.last) {
      s.last = match.finish(out);
      s.matches.push(s.last);
      s.phase = 'whistle';
    } else {
      match.moment(out);
      s.phase = 'moment';
    }
  } else if (s.phase === 'whistle') {
    out.match = null;
    if (s.episode === EPISODES - 1) {
      cards.dropTemp(out);
      s.phase = 'summary';
    } else {
      s.episode += 1;
      openCard(out);
    }
  } else throw new Error(`з екрана «${s.phase}» кнопки «Далі» нема`);
  return out;
}

export function chooseMoment(state, kind) {
  need(state, 'moment');
  const out = copy(state);
  out.season.last = match.play(out, kind);
  out.season.phase = 'moment-result';
  return out;
}

export function missMoment(state) {
  need(state, 'moment');
  const out = copy(state);
  out.season.last = match.miss(out);
  out.season.phase = 'moment-result';
  return out;
}

export function summary(state) {
  const s = state.season;
  const played = s.matches;
  const total = (key) => played.reduce((a, m) => a + m[key], 0);
  const grades = { good: played.filter((m) => m.season > 0).length, even: played.filter((m) => m.season === 0).length, bad: played.filter((m) => m.season < 0).length };
  const swing = played.length ? (SEASON.matches * (grades.good - grades.bad)) / played.length : 0;
  const lost = total('moments') ? (SEASON.miss_rating * total('missed')) / total('moments') : 0;
  const mark = clamp(s.base.mark + swing - lost, SEASON.min, SEASON.max);
  return {
    rating: s.base.rating, status: SEASON.statuses[s.base.rung], mark: Math.round(mark * 100) / 100, fromMatches: Math.round((swing - lost) * 100) / 100,
    matches: played.length, grades,
    results: { win: played.filter((m) => m.result === 'перемога').length, draw: played.filter((m) => m.result === 'нічия').length, loss: played.filter((m) => m.result === 'поразка').length },
    goals: total('goals'), assists: total('assists'), saves: total('saves'), missed: total('missed'),
  };
}
