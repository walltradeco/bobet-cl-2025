// Пробна версія Choice: герой і сезони з 17 до 26 років — у кожному 5 епізодів «картка + матч» і підсумок; у 21 — зупинка «Завершити / Грати далі» (№855–858),
// у 26 проба поки закінчується (11.12: сезони 22–26).
// Травми (№859): матчі, на які припав пропуск, не граються — замість них картка про відновлення (`injury.js`).
// Чисті функції: приймають стан і повертають новий (його можна зберегти в браузері й відкотити). Вигляду тут нема.
import * as cards from './cards.js';
import * as match from './match.js';
import { NUMBERS } from './data-numbers.js';
import { castFor, CLUBS, fill } from './cast.js';
import * as transfers from './transfers.js';
import * as contracts from './contracts.js';
import { between, clamp, copy, gauss, next } from './rng.js';
import * as bridge from './bridge.js';
import * as injury from './injury.js';
import { CARDS } from './data-cards.js';
import { MATCH } from './data-match.js';
import { ratingOf } from './rating.js';
import { COUNTRY_IDS } from './countries.js';
import * as nat from './nat.js';
import * as verdict from './verdict.js';
import * as captain from './captain.js';
import * as privileges from './privileges.js';
import { NAT_CARDS } from './nat-cards.js';

// Відбиток правил і контенту, на яких почата кар'єра. Знімок героя на зупинці 21 · 26 · 30 (копія стану у фазі підсумку) несе його, щоб переграш ішов на тих самих числах і текстах (№543, №657).
let stamped = null;
export function rulesStamp() {
  if (stamped) return stamped;
  const text = JSON.stringify([CARDS, MATCH, NUMBERS, NAT_CARDS, nat.NAT]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  stamped = (h >>> 0).toString(16).padStart(8, '0');
  return stamped;
}

const EPISODES = 5;
const START = NUMBERS.start;
const SEASON = NUMBERS.season;

// Старт героя — як у симуляторі: випадкові показники, пакет характеру, «свій / чужий» клуб.
export function newCareer({ name, role, accent, character, club, seed, memory, country }) {
  if (!NUMBERS.roles[role]) throw new Error(`невідома роль ${role}`);
  if (!NUMBERS.characters[character]) throw new Error(`невідомий характер ${character}`);
  if (country !== undefined && !COUNTRY_IDS.includes(country)) throw new Error(`невідома збірна ${country}`);      // крок Г (12.12): без країни (тести ядра) турнірів збірної нема
  if (SEASON.norm[club] === undefined) throw new Error(`невідомий клуб старту ${club}`);      // почати можна лише з восьми (№407); далі клуб міняється
  const state = {
    version: 7, rules: rulesStamp(), rng: seed >>> 0,
    hero: { name, role, accent, character, club, ...(country === undefined ? {} : { country }) },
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
    // Для переходу між сезонами (№855–857): вік, команда, щаблі минулих сезонів, власні числа кар'єри (окремий потік зі зерна — головний не зсувається).
    age: START.age, seasonNo: 1, team: 'youth', rungs: {}, prevRung: 3, prevDelta: null, stint: 0, history: [],
    world: { coach: false, bought: false, bump: 0 }, var: bridge.variance(seed >>> 0),
    // Травми (№859): свої числа кар'єри, позначки «не в формі», що переходять у наступний сезон, і чи була важка минулого сезону.
    inj: injury.variance(bridge.fork(seed >>> 0, 'injury')), carry: [], hardBack: false,
    // Переходи (крок 3а): клуб старту, поправка «слабкого клубу», оренда {club, off, fit}, клуби, що мовчать, слабкі сезони поспіль, свої числа кар'єри.
    seed: seed >>> 0, home: club, off: 0, loan: null, mute: {}, low: 0, moves: 0, mv: transfers.variance(seed >>> 0),
    // Контракти й гроші: свої числа кар'єри, контракт {club, sal, since}, статус «у світі», недавні трофеї (за часткою хвилин) і трансферна вартість минулого сезону.
    money: contracts.variance(seed >>> 0), con: null, wr: 0, recent: [0, 0], val: 0,
    // Збірна (крок Г, 12.12): скільки разів викликали, які титули, усі турніри; `natTitle` — свіжий титул збірної (міст додасть його до «недавніх трофеїв» і скине).
    nat: { calls: 0, wins: [], tours: [], games: { matches: 0, goals: 0, seasons: [] } }, natTitle: false,
  };
  openSeason(state);
  return state;
}

// Що сталося з героєм: перший сезон — як було (17 років, молодіжка, ніяких трофеїв); далі — зі стану кар'єри (щаблі минулих сезонів, тренер, купівля) і підсумків.
export function facts(state, extra = {}) {
  const c = state.career;
  const before = c.rungs[c.age - 1];
  const long = c.rungs[c.age - 2];
  // Минулий сезон: з якого клубу герой прийшов і чи був там в оренді — як `transfers` / `episodes` симулятора.
  const last = c.history[c.history.length - 1];
  const loanBack = !!last && last.loan && !c.loan;
  const moved = !!last && last.club !== state.hero.club && !loanBack;
  return {
    age: c.age, rung: before === undefined ? c.prevRung : before, stint: c.stint, n_moves: c.moves, prev_delta: c.prevDelta, injured: false,
    loan_back: loanBack, moved,
    starter: before !== undefined && before >= 3 && (long === undefined || long < 3),
    bench: before !== undefined && long !== undefined && before <= 2 && long >= 3,
    coach: c.world.coach, bought: c.world.bought, ...captain.cycle(state, moved), captain: captain.wears(state), injury_back: c.hardBack,
    // «Контракт закінчується»: наступного літа буде 3 сезони від підпису (№667); в оренді картки про це не кажуть — «{club}» там чужий.
    contract_ends: c.con?.club === state.hero.club && contracts.due(state, c.age + 1), cup: false, cup_won: false, cup_lost: false, title: false, title_won: false, nat: false, nat_lost: false, survival: false,
    ...extra,
  };
}

function openSeason(state) {
  state.season = { episode: 0, phase: 'card', dealt: [], net: {}, temp: {}, now: [], crises: 0, base: null, matches: [], timed: 0, card: null, last: null, after: null, over: false, nat: null, queue: [] };
  state.match = null;
  const before = [...state.career.history].reverse().find((r) => r.club !== state.hero.club);
  if (before) state.hero.prev = before.club;                    // «колишній клуб» ({club_prev}) — останній інший клуб героя
  if (state.career.seasonNo > 1) bridge.openWorld(state);       // тренер змінився / купили суперника — до карток, як у симуляторі
  state.season.injury = seasonInjury(state);                    // чи буде травма цього сезону й на які епізоди припаде
  state.season.start = { ...state.stats };                      // показники на початку сезону (до першого вибору) — звіт «було → стало»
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

// «Твій тиждень» у пробі нема: замість нього середній ріст сезону за симулятором — перший сезон плоский, далі за командою й щаблем минулого сезону (міст).
const seasonGrowth = (state) => (state.career.seasonNo === 1 ? SEASON.growth : bridge.growth(state));

// Травми сезону (№859): які, коли, які епізоди припали на пропуск і перед яким епізодом про кожну сказати.
function seasonInjury(state) {
  const c = state.career;
  // Симулятор кидає травму вже після росту сезону, тож і тут — зі стартовими показниками плюс цей ріст.
  const grown = seasonGrowth(state);
  const ready = Object.fromEntries(['fit', 'disc', 'rel'].map((k) => [k, clamp(state.stats[k] + (grown[k] || 0), 0, 100)]));
  const plan = injury.place(state, c.inj, injury.roll(state, c.inj, c.age, ready), c.carry);
  c.carry = plan.carry;
  const at = injury.positions(EPISODES);
  const missed = at.map((p, i) => (plan.slot[p] === -1 ? i : -1)).filter((i) => i >= 0);
  const notices = plan.list.map(({ tier, n, at: from }) => ({
    at: at.findIndex((p) => p >= from), tier, matches: n, games: at.filter((p) => p >= from && p < from + n).length, shown: false,
  })).filter((x) => x.at >= 0);                                  // травма після останнього епізоду — лише рядок у звіті
  return { list: plan.list, miss: plan.miss, marks: plan.marks, missed, notices };
}

const isMissed = (state) => state.season.injury.missed.includes(state.season.episode);

function openCard(state) {
  const s = state.season;
  const i = s.episode;
  const due = s.injury.notices.find((x) => x.at === i && !x.shown);
  if (due) {                                                    // повідомлення про травму — перед карткою епізоду
    due.shown = true;
    s.notice = due;
    s.phase = 'injury';
    s.card = null;
    return;
  }
  if (i === 3) {
    const grown = injury.adjust(seasonGrowth(state), state.career.age, s.injury.list.length > 0);
    for (const [k, d] of Object.entries(grown)) state.stats[k] = clamp(state.stats[k] + d, 0, 100);
    // `hurt` — цього сезону були пропущені матчі: «здорові» картки після травми не випадають (як у симуляторі). Перші три картки роздано ще до травми.
    const card = isMissed(state) ? null : cards.dealMid(state, facts(state, { hurt: s.injury.miss > 0 }));
    s.dealt.push(card ? card.id : null);
  }
  if (i === 4) {
    const end = bridge.finalFacts(state);                       // трофеї клубу записуються, навіть якщо герой пропускає кульмінацію
    const card = isMissed(state) ? null : cards.dealFinal(state, facts(state, { ...end, hurt: s.injury.miss > 0 }));
    // Картка про вже зіграний сезон чекає кінця матчу: перед матчем її місце порожнє.
    s.after = card && cards.FINAL_AFTER.includes(card.id) ? card.id : null;
    s.dealt.push(card && !s.after ? card.id : null);
  }
  if (isMissed(state)) {                                        // матч пропущено: замість картки епізоду — про відновлення
    const card = cards.dealInjury(state, facts(state, { injured: true }));
    s.dealt[i] = card ? card.id : null;
  }
  const id = s.dealt[i];
  if (id) { showCard(state, id); return; }
  s.card = null;
  s.phase = 'match';
}

function showCard(state, id) {
  const s = state.season;
  s.card = id;
  s.phase = 'card';
  const card = cards.cardById.get(id);
  cards.show(state, card);
  // Таймер лише на «гарячих» і не більш як дві таймерні картки поспіль (№467).
  s.timed = card.hot && s.timed < NUMBERS.timer.max_cards_in_row ? s.timed + 1 : 0;
}

// Оцінка й статус — після 4-ї картки, як у симуляторі; матчі гравця додаються в кінці.
function baseline(state) {
  const st = state.stats;
  const rating = ratingOf(state.hero.role, st, state.career.seed);       // зі стелею (№282, №340)
  const delta = rating - bridge.norm(state);
  const relpen = Math.max(0, SEASON.rel_w * (SEASON.rel0 - st.rel));
  const score = delta + 0.12 * (st.trust - 50) + 2.5 * state.career.clubFit - relpen;
  const spread = NUMBERS.difficulty.rung_spread;
  const shift = between(state, -spread, spread);
  const rung = SEASON.cuts.filter((c) => score >= c + shift).length;
  const healthy = clamp(SEASON.base + SEASON.per_delta * clamp(delta, SEASON.delta_min, SEASON.delta_max) + (rung >= 3 ? SEASON.rung_bonus : 0)
    + gauss(state, 0, SEASON.noise), SEASON.min, SEASON.max);
  const mark = clamp(healthy - injury.penalty(state.season.injury), SEASON.min, SEASON.max);     // матчі «не в формі» після травми
  return { rating, rung, mark, healthy, delta, trust: st.trust };   // `delta`, `trust`, `healthy` — для мосту між сезонами (довіра й хвилини рахуються на мить статусу)
}

// Екран «Привілей» (крок В, хвиля 1): показник, що вперше дійшов до 90, і з чого вибирати. `age` — вік сезону, що закрився (останній рядок історії).
function privilegeView(state) {
  const o = privileges.offer(state);
  const i = ['sk1', 'sk2', 'sk3'].indexOf(o.stat);
  return { age: state.career.history[state.career.history.length - 1].age, stat: o.stat, skill: i >= 0 ? match.skillNames(state.hero)[i] : null, options: o.options, left: o.left };
}

// Те, що переходить у наступну кар'єру: зберігати окремо від самої кар'єри (кинута проба теж рахується).
export function memoryOf(state) {
  const { cards: seen, count, situations, lines, tick } = state.memory;
  return copy({ cards: seen, count, situations, lines, tick });
}

// Що зараз на екрані.
export function screen(state) {
  const s = state.season;
  if (s.phase === 'career') return { type: 'career', ...careerView(state) };
  if (s.phase === 'window') return { type: 'window', season: state.career.seasonNo, ...transfers.view(state, (club) => CLUBS[club].land) };
  if (s.phase === 'limit') return { type: 'limit', ...info(state) };
  if (s.phase === 'privilege') return { type: 'privilege', ...privilegeView(state) };      // крок В «Привілеї»: екран-нагорода між підсумком сезону й літом
  if (s.phase === 'stage') return { type: 'stage', ...stopView(state) };      // «Підсумок етапу» на зупинці в 26 (крок Б, №903)
  if (s.phase === 'summary') return { type: 'summary', ...summary(state) };
  const head = { episode: s.episode + 1, episodes: EPISODES };
  if (s.phase === 'injury') return { type: 'injury', ...head, tier: s.notice.tier, matches: s.notice.matches, games: s.notice.games, of: injury.MATCHES };
  if (s.phase === 'card') {
    const card = cards.look(state, cards.cardById.get(s.card));          // для героя-капітана — з «заступником» замість «капітана» (крок В, хвиля 1)
    const cast = { ...castFor(state.hero), ...nat.cast(state) };      // + {country.gen}, {cup.*}, {title} для карток турніру збірної
    const [lo, hi] = NUMBERS.timer.card;
    const size = card.choices.map((c) => c.btn + c.hint).join('').length;
    return {
      type: 'card', ...head, over: !!s.over, more: s.queue.length > 0, id: card.id, deputy: captain.wears(state), title: fill(card.title, cast), text: fill(card.text, cast),
      voice: card.voices ? fill(card.voices[state.hero.character], cast) : null,
      choices: card.choices.map((c) => ({ text: fill(c.btn, cast), hint: fill(c.hint, cast), risk: c.bad !== null })),
      chance: state.career.risk,
      seconds: s.timed ? Math.round(clamp(lo + ((size - 150) / 150) * (hi - lo), lo, hi)) : null,
    };
  }
  if (s.phase === 'card-result') return { type: 'card-result', ...head, ...s.last, deputy: captain.wears(state), over: !!s.over, more: s.queue.length > 0, noMatch: isMissed(state) };   // матч пропущено через травму
  if (s.phase === 'match') return { type: 'match-intro', ...head, big: bigMatch(state), team: state.career.team,
    second: state.career.team === 'second' ? transfers.secondTeam(state.hero.club) : null };
  const m = state.match;
  const board = { score: [m.us, m.them], opponent: m.opponent, big: m.big, plan: match.PLAN_UA[m.plan], instruction: m.instruction, team: state.career.team,
    second: state.career.team === 'second' ? transfers.secondTeam(state.hero.club) : null };
  if (s.phase === 'kickoff') return { type: 'kickoff', ...head, ...board, total: m.n };
  if (s.phase === 'moment') return { type: 'moment', ...head, ...board, ...m.view };
  if (s.phase === 'moment-result') return { type: 'moment-result', ...head, ...board, ...s.last };
  return { type: 'whistle', ...head, ...s.last, more: !!s.after || s.queue.length > 0, team: state.career.team, second: state.career.team === 'second' ? transfers.secondTeam(state.hero.club) : null };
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
  result.text = fill(result.text, { ...castFor(out.hero), ...nat.cast(out) });
  afterCard(out, result);
  if (card.flat) return proceed(out);                          // екран тексту без вибору (крок Г): екрана результату нема, одразу далі
  return out;
}

export function missCard(state) {
  need(state, 'card');
  const out = copy(state);
  afterCard(out, cards.miss(out));
  return out;
}

// Турнір збірної (крок Г, 12.12): рахується один раз, після 5-го матчу, коли відомі остаточна оцінка й статус «у світі»; далі — черга карток
// (виклик → збір → матч → вирішальна гра → кінець → підсумок турніру), а потім підсумок сезону. Нічого не споживає з головної удачі стану.
function tourStart(state) {
  const s = state.season;
  if (s.nat !== null || !state.hero.country) return;
  const c = state.career;
  const v = totals(state);
  const probe = copy(state);                                      // `bridge.minutes` може кинути жереб на лавку — на копії, щоб не зсунути удачу
  const m = bridge.minutes(probe, s.base.rung, s.base.trust, s.injury.miss);
  const wr = c.team === 'adult' && c.money ? contracts.worldRank(state, { rating: v.rating, mark: m > 0 ? v.mark : null, level: bridge.levelOf(state.hero.club), junior: false }) : 0;
  const t = nat.tournament(state, { wr, rung: s.base.rung, rating: v.rating, out: s.injury.miss >= injury.MATCHES }) || { called: false };
  s.nat = t;
  nat.apply(state, t);
  s.queue = nat.queue(state, t, facts(state, { nat: true, nat_lost: !t.win, hurt: s.injury.miss > 0 }));
}

// Наступний епізод або підсумок сезону.
function nextEpisode(state) {
  const s = state.season;
  if (s.episode === 3 && !s.base) s.base = baseline(state);
  if (s.episode === EPISODES - 1) {
    tourStart(state);                                           // (на випадок, коли матч пропущено через травму й свистка не було)
    const id = s.after || s.queue.shift();                      // картка після останнього матчу (клубна), далі — ланцюжок турніру збірної, далі — підсумок
    if (id) {
      s.after = null;
      s.over = true;
      showCard(state, id);
      return;
    }
    cards.dropTemp(state);
    s.phase = 'summary';
  } else {
    s.episode += 1;
    openCard(state);
  }
}

// «Далі»: єдина кнопка між екранами, де нема вибору.
export function proceed(state) {
  const out = copy(state);
  const s = out.season;
  if (s.phase === 'injury') openCard(out);
  else if (s.phase === 'card-result') {
    if (isMissed(out) || s.over) nextEpisode(out);                // пропущений матч не граємо; після картки кінця сезону — підсумок
    else s.phase = 'match';
  } else if (s.phase === 'match') {
    if (isMissed(out)) { nextEpisode(out); return out; }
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
      if (s.episode === EPISODES - 1) tourStart(out);               // п'ятий матч зіграно: рахуємо виклик у збірну, щоб екран свистка знав, чи ще будуть картки
    } else {
      match.moment(out);
      s.phase = 'moment';
    }
  } else if (s.phase === 'whistle') {
    out.match = null;
    nextEpisode(out);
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

// Підсумки сезону + гроші: той самий міст, що спрацює на «Грати далі», прогнаний на копії — удача лежить у стані, тож числа на звіті й далі в кар'єрі однакові.
export function summary(state) {
  const v = totals(state);
  const out = copy(state);
  bridge.close(out, closing(out, v));
  const rows = out.career.history;
  const row = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  // Прорив (№907) показуємо в звіті: які навички виросли «за літо».
  const breakthrough = row.breakthrough ? Object.keys(row.breakthrough).map((key) => ({ key, from: state.stats[key], to: out.stats[key] })) : [];
  return { ...v, breakthrough, priv: row.priv ?? [], wr: row.wr ?? 0, money: { income: row.income, value: row.value, delta: prev ? row.value - prev.value : null, earned: rows.reduce((a, r) => a + r.income, 0) } };
}

// Що міст між сезонами бере з сезону (`bridge.close`) — і на копії для звіту, і насправді в `nextSeason`.
function closing(state, v) {
  const s = state.season;
  const played = s.matches;
  const q = (played.filter((m) => m.season > 0).length - played.filter((m) => m.season < 0).length) / EPISODES;
  return { rating: s.base.rating, rung: s.base.rung, avg: s.base.mark, mark: v.mark, q, trust: s.base.trust, delta: s.base.delta,
    goals: v.goals, assists: v.assists, matches: v.matches, healthy: s.base.healthy, miss: s.injury.miss, marks: s.injury.marks, injury: v.injury };
}

function totals(state) {
  const s = state.season;
  const played = s.matches;
  const total = (key) => played.reduce((a, m) => a + m[key], 0);
  const grades = { good: played.filter((m) => m.season > 0).length, even: played.filter((m) => m.season === 0).length, bad: played.filter((m) => m.season < 0).length };
  const swing = (SEASON.matches * (grades.good - grades.bad)) / EPISODES;     // пропущений через травму матч оцінку не рухає
  const lost = total('moments') ? (SEASON.miss_rating * total('missed')) / total('moments') : 0;
  const mark = clamp(s.base.mark + swing - lost, SEASON.min, SEASON.max);
  return {
    rating: s.base.rating, status: SEASON.statuses[s.base.rung], mark: Math.round(mark * 100) / 100, fromMatches: Math.round((swing - lost) * 100) / 100,
    matches: played.length, grades,
    results: { win: played.filter((m) => m.result === 'перемога').length, draw: played.filter((m) => m.result === 'нічия').length, loss: played.filter((m) => m.result === 'поразка').length },
    goals: total('goals'), assists: total('assists'), saves: total('saves'), missed: total('missed'),
    // Травма сезону (№859): найтяжча (0 легка · 1 середня · 2 важка, null — не було), скільки матчів сезону пропущено.
    injury: s.injury.list.length ? Math.max(...s.injury.list.map((x) => x.tier)) : null, out: s.injury.miss,
    // Для екрану звіту: який це сезон, скільки років, у якій команді, чи це зупинка (21) чи кінець проби (26), і підсумки попередніх сезонів (№855–857).
    season: state.career.seasonNo, age: state.career.age, team: state.career.team, club: state.hero.club, loan: state.career.loan?.club ?? null,
    stop: atStop(state), last: state.career.seasonNo >= bridge.LAST_SEASON, history: state.career.history,
    second: state.career.team === 'second' ? transfers.secondTeam(state.hero.club) : null,
    norm: bridge.norm(state), delta: s.base.delta,
    // Що здобув клуб за сезон (рядок у звіті); поза основною командою трофеїв нема.
    trophies: state.career.team === 'adult' ? { title: !!state.career.world.title_won, cup: !!state.career.world.cup_won } : null,
    natLine: nat.reportLine(state),                    // рядок про збірну в звіті (крок Г, §6.14; тексти затверджено Богданом 14.12, показує `scr-report.js`)
  };
}

// Де герой зараз — для будь-якого екрану (табло, Скіли, «Кар'єра»): який це сезон, скільки років, у якій команді, норма команди, чи це межа проби.
export function info(state) {
  const c = state.career;
  // `need` — скільки зараз досить для ОСНОВИ клубу (у другій команді `norm` — її власна, нижча); `second` — назва другої команди, якщо герой грає за неї.
  return { season: c.seasonNo, age: c.age, team: c.team, club: state.hero.club, loan: c.loan?.club ?? null, norm: bridge.norm(state), full: bridge.clubLevel(state, state.hero.club),
    need: c.team === 'second' ? bridge.bar(state) + c.off : bridge.norm(state), second: c.team === 'second' ? transfers.secondTeam(state.hero.club) : null, last: c.seasonNo >= bridge.LAST_SEASON };
}

// «Грати далі» після підсумку: міст між сезонами (`bridge.close`), літнє вікно переходів (крок 3а), якщо є про що говорити, і наступний сезон.
// Старий стан не міняється (збереження й відкат лишаються чинними).
export function nextSeason(state) {
  need(state, 'summary');
  if (state.career.seasonNo >= bridge.LAST_SEASON) throw new Error('це поки межа проби: далі сезонів нема');
  const out = copy(state);
  const { called, second } = bridge.close(out, closing(out, totals(out)));
  const summer = transfers.open(out, { rating: out.season.base.rating, rung: out.season.base.rung, called, second });
  if (out.career.privOffer?.length) {                    // крок В «Привілеї»: спершу екран-нагорода, потім літнє вікно (чи наступний сезон)
    out.season.phase = 'privilege';
    out.season.window = summer;
  } else if (summer) {
    out.season.phase = 'window';
    out.season.window = summer;
  } else openSeason(out);
  return out;
}

// Вибір привілею на екрані «Привілей» (крок В, хвиля 1): `key` — один із запропонованих (`privileges.offer`). Показників може бути кілька — екрани йдуть по одному; далі літнє вікно чи наступний сезон.
export function choosePrivilege(state, key) {
  need(state, 'privilege');
  const out = copy(state);
  privileges.choose(out, key);
  if (!out.career.privOffer.length) {
    if (out.season.window) out.season.phase = 'window';
    else openSeason(out);
  }
  return out;
}

// Рішення у літньому вікні й у розмові про контракт: { kind: 'stay' | 'second' | 'offer' | 'free' | 'ask_loan' | 'loan' | 'ask_sale' | 'demand' | 'old' | 'ask_transfer' |
// 'invite' | 'go' | 'back' | 'next', i?, level? } — `transfers.choose`.
export function chooseWindow(state, choice) {
  need(state, 'window');
  const out = copy(state);
  if (transfers.choose(out, choice)) openSeason(out);
  return out;
}

// Підсумок кар'єри для «Завершити» (№858): усі сезони рядками, найкращий, титули й кубки клубу, голи й передачі у зіграних матчах. Слова-вердикту тут нема — його ще не затверджено.
export function careerView(state) {
  const v = summary(state);
  const c = state.career;
  const adult = c.team === 'adult';
  const now = { season: c.seasonNo, age: c.age, team: c.team, club: state.hero.club, loan: !!c.loan, status: state.season.base.rung, mark: v.mark, rating: v.rating, goals: v.goals, assists: v.assists, matches: v.matches,
    injury: v.injury, missed: v.out, armband: captain.wears(state), title_won: adult && !!c.world.title_won, cup_won: adult && !!c.world.cup_won, cup_country: adult && !!c.world.cup_country, cup_europe: adult && !!c.world.cup_europe, wr: v.wr };
  // `rung` і `wr` — числа (для вердикту), `status` — слово; `cupCountry` і `cupEurope` — кубок країни й Ліга чемпіонів окремо (у старих збереженнях їх нема, лишається лише `cupWon`).
  const rows = [...c.history, now].map((r) => ({ age: r.age, team: r.team, club: r.club, loan: r.loan, rung: r.status, status: SEASON.statuses[r.status], wr: r.wr ?? 0, mark: r.mark, rating: r.rating, goals: r.goals, assists: r.assists,
    matches: r.matches, injury: r.injury, missed: r.missed, armband: !!r.armband, titleWon: r.title_won, cupWon: r.cup_won, cupCountry: !!r.cup_country, cupEurope: !!r.cup_europe }));
  const played = rows.filter((r) => r.matches > 0);              // сезон без жодного матчу (травма) найкращим не буває
  const best = (played.length ? played : rows).reduce((a, r) => (r.mark > a.mark || (r.mark === a.mark && r.rating >= a.rating) ? r : a));
  const sum = (key) => rows.reduce((a, r) => a + Number(r[key]), 0);
  // `earned` — зарплата й реклама за всю кар'єру (з цим сезоном), `value` — вартість наприкінці.
  return { club: state.hero.club, nat: c.nat, rows, best, titles: sum('titleWon'), cups: sum('cupWon'), goals: sum('goals'), assists: sum('assists'), matches: sum('matches'), earned: v.money.earned, value: v.money.value, captain: captain.lines(rows) };
}

// Зупинки (№631, №856, №858): у 21 — «Завершити» (підсумок кар'єри) чи «Грати далі» (наступний сезон, `nextSeason`); у 26 проба поки закінчується — «Завершити»
// чи «Грати далі» → чесна «межа проби». З межі теж можна подивитись підсумок.
const atStop = (state) => state.career.seasonNo === bridge.STOP_SEASON || state.career.seasonNo >= bridge.LAST_SEASON;

export function finish(state) {
  if (state.season.phase !== 'limit') need(state, 'summary');
  if (!atStop(state)) throw new Error('завершити можна на зупинці: у 21 чи в кінці проби');
  const out = copy(state);
  out.season.phase = 'career';
  return out;
}

// «Грати далі» (і «Лишаюсь ще на рік») у 26: сезонів 27+ поки нема, тож це «межа проби». Кнопка стоїть на «Підсумку етапу»; зі звіту сезону без нього теж можна (старі збереження).
export function playOn(state) {
  if (state.season.phase !== 'stage') need(state, 'summary');
  if (state.career.seasonNo < bridge.LAST_SEASON) throw new Error('до кінця проби — наступний сезон, а не межа');
  if (state.career.ended) throw new Error('кар\'єру вже завершено');
  const out = copy(state);
  out.season.phase = 'limit';
  return out;
}

// ---- Підсумок етапу в 26 (крок Б, №903, №913–914): звіт сезону → «Підсумок етапу» → «Грати далі» чи «Завершити кар'єру» (розмова з тренером).
// Нова фаза `stage` і поле `career.ended` — додаткові, версію збереження (7) не міняють: старі стани їх не мають і сходять на звіт сезону.

// Що береться для вердикту: щабель у команді, статус у світі, рівень клубу, Довіра тренера. Сезон без жодного матчу (травма) вердикту не дає — рахуємо за попереднім.
function stopFacts(state) {
  const rows = careerView(state).rows;
  const last = rows[rows.length - 1];
  const ref = last.matches === 0 && rows.length > 1 ? rows[rows.length - 2] : last;
  return { rows, last, facts: { rung: ref.rung, wr: ref.wr, level: bridge.levelOf(ref.club), trust: state.season.base?.trust ?? state.stats.trust } };
}

// Звіт сезону (чи «межа проби») → «Підсумок етапу». Лише в останньому сезоні проби.
export function toStage(state) {
  if (state.season.phase !== 'limit') need(state, 'summary');
  if (state.career.seasonNo < bridge.LAST_SEASON) throw new Error('підсумок етапу — лише в кінці проби');
  const out = copy(state);
  out.season.phase = 'stage';
  return out;
}

// «Завершити кар'єру» після відповіді клубу («Рішення остаточне» чи «Попрощатися»): позначка «Завершив сам» і вердикт «Міг ще більше» / «Пішов у спокої».
export function retire(state) {
  need(state, 'stage');
  if (state.career.ended) throw new Error('кар\'єру вже завершено');
  const out = copy(state);
  out.career.ended = verdict.endingOf(stopFacts(out).facts);
  return out;
}

const GEN = { 'Іспанія': 'Іспанії', 'Англія': 'Англії', 'Німеччина': 'Німеччини', 'Франція': 'Франції', 'Італія': 'Італії', 'Україна': 'України', 'Португалія': 'Португалії', 'Туреччина': 'Туреччини',
  'Нідерланди': 'Нідерландів', 'Бельгія': 'Бельгії', 'Греція': 'Греції', 'Австрія': 'Австрії', 'Шотландія': 'Шотландії', 'Сербія': 'Сербії', 'Швейцарія': 'Швейцарії' };
const short = (club) => CLUBS[club]?.club[''] ?? club;

// Усе, що малює «Підсумок етапу» (`scr-stage.js`): обкладинка (вердикт чи завершення), статуси й ціна, титули, графік, шлях по клубах, відповідь клубу. Нічого не міняє в стані.
export function stopView(state) {
  const cv = careerView(state);
  const { rows, last, facts } = stopFacts(state);
  const v = verdict.verdictOf(facts);
  const ended = state.career.ended ?? null;
  const two = rows.find((r) => r.age === last.age - 2);
  const growth = two ? last.rating - two.rating : 0;
  const titles = [];
  for (const r of rows) {
    const land = GEN[CLUBS[r.club]?.land];
    const where = short(r.club);
    if (r.titleWon) titles.push({ age: r.age, name: land ? `Чемпіон ${land}` : 'Чемпіон', club: where });
    if (r.cupCountry) titles.push({ age: r.age, name: land ? `Кубок ${land}` : 'Кубок', club: where });
    if (r.cupEurope) titles.push({ age: r.age, name: 'Ліга чемпіонів', club: where });
    if (r.cupWon && !r.cupCountry && !r.cupEurope) titles.push({ age: r.age, name: 'Кубок', club: where });      // старе збереження: кубок країни й Ліга чемпіонів ще не розділялись
  }
  // Титули збірної (Богдан 13.12): назви — з підсумку турніру (`nat.TITLES`), підпис — країна героя; у тому ж віці клубні йдуть перед збірною (сортування стабільне).
  for (const t of cv.nat?.tours ?? []) if (t.win && nat.TITLES[t.kind]) titles.push({ age: t.age, name: nat.TITLES[t.kind], club: state.hero.country ?? '' });
  titles.sort((x, y) => x.age - y.age);
  const path = [];
  for (const r of rows) {
    const tail = path[path.length - 1];
    if (tail && tail.club === r.club && tail.loan === r.loan) tail.to = r.age;
    else path.push({ from: r.age, to: r.age, club: r.club, short: short(r.club), loan: !!r.loan });
  }
  const best = rows.reduce((a, r) => (r.rating > a.rating ? r : a), rows[0]);
  const ending = ended ? verdict.ENDINGS[ended] : null;
  return {
    age: last.age, club: state.hero.club, short: short(state.hero.club), role: state.hero.role, rating: last.rating,
    ended, ending,
    verdict: { n: v + 1, ...verdict.VERDICTS[v] },
    team: { step: facts.rung, name: SEASON.statuses[facts.rung] },
    world: { step: facts.wr, name: verdict.WORLD_STEPS[facts.wr] },
    value: cv.value, earned: cv.earned,
    scout: verdict.scoutOf({ rating: last.rating, growth }),
    titles, peak: { rating: Math.max(...rows.map((r) => r.rating)), world: verdict.WORLD_STEPS[Math.max(...rows.map((r) => r.wr))] },
    chart: rows.map((r) => ({ age: r.age, rating: r.rating })), best: { age: best.age, rating: best.rating },
    path, matches: cv.matches, goals: cv.goals, assists: cv.assists, captain: cv.captain,
    farewell: { asks: verdict.clubAsks(facts), coach: castFor(state.hero).coach[''] },
  };
}
