// Переходи між клубами (Choice, пробна версія, кроки 3а й 3б): літнє вікно після сезону в дорослій команді — пропозиції сильніших клубів, оренда, коли мало
// граєш, прохання піти й друга команда клубу. Правила й числа — `tools/stories_core/transfers.py` (`offseason`, `second_ok`, `bought_may_second`, `leave_second`;
// №552, №555–558, №560–564, №588, №596, №601, №644, №693, №697, №712); числа — `data-numbers.js` (`moves`, `second`, `bridge.clubs`). Різниця з симулятором одна:
// тут вирішує гравець, а не «поведінка гравців симулятора». Не зроблено (наступні кроки): контракти, зарплата й запрошення з них (`contract`, `release`, `plus`,
// `free`). Вигляду тут нема; звіряє `tools/stories_game_check.py` (п. 9, п. 10).
import { NUMBERS } from './data-numbers.js';
import { clamp, gauss, next } from './rng.js';
import { clubBar, clubLevel, fork, norm, rungFrom } from './bridge.js';

const B = NUMBERS.bridge;
const M = NUMBERS.moves;
const S = NUMBERS.second;
const SEASON = NUMBERS.season;
const TALENT = new Set(M.talent);
const BY_LEVEL = {};
for (const [club, level] of Object.entries(B.levels)) (BY_LEVEL[level] ||= []).push(club);

// Свої числа КОЖНОЇ кар'єри (№566, №568, №573, №579, №588, №596, №601): окремий потік зі зерна — головний не зсувається.
export function variance(seed) {
  const u = fork(seed, 'moves');
  const sh = (pm) => Math.floor(u() * (2 * pm + 1)) - pm;
  const pp = (base, pm) => Math.min(1, (Math.round(base * 100) + sh(pm)) / 100);
  const V = M.var;
  return {
    prosp: sh(V.prosp_pm),                         // зсув порога «перспективний» для всіх віків
    fit: M.fit - sh(V.fit_pm),                     // клуб кличе з «планка − fit»
    fitProsp: M.fit_prosp - sh(V.fit_pm),          // перспективного бере з «планка − fitProsp»
    loanOk: pp(M.loan.ok, V.loan_pp), saleOk: pp(M.sale.ok, V.sale_pp),
    qOut: pp(M.q_out, V.q_pp), qStart: pp(M.q_start, V.q_pp), qProsp: pp(M.q_prosp, V.q_pp), topQ: pp(M.tt_q, V.tt_pp),
    sec: S.call - sh(S.call_pm),                   // №563, №567: тренер основи кличе з другої команди від «планка − sec»; останнім у потоці — попередні числа не зсуваються
  };
}

// Друга команда (№560): чи є вона в клубу й з якого рейтингу герой «уже тягне на основу» свого клубу (№563, №693).
export const secondTeam = (club) => S.teams[club] || null;
export const firstLine = (state, club, off) => clubBar(state, club) + off - (state.career.mv.sec ?? S.call);

// Чи можна перед сезоном піти в другу команду свого клубу (№560, №562): за віком, ще не в оренді, мало граєш і ще не тягнеш на основу.
export function canSecond(state, { rating, status }) {
  const c = state.career;
  const own = state.hero.club;
  return Boolean(secondTeam(own)) && !c.loan && c.age >= S.ages[0] && c.age <= S.ages[1] && status <= S.status_max && rating < firstLine(state, own, c.off);
}

// Куплений на виріст (№693): у клубі з другою командою гравець 19–21, що ще не тягне на основу, обирає — друга команда чи оренда (статус тут не рахується).
export function canSecondBought(state, rating) {
  const c = state.career;
  const own = state.hero.club;
  return Boolean(secondTeam(own)) && c.age >= S.bought_ages[0] && c.age <= S.bought_ages[1] && rating < firstLine(state, own, c.off);
}

// Клуби рівня `level`, яким герой підходить: рейтинг не нижчий за планку клубу + `room`.
export const whoTakes = (state, level, rating, room) => (BY_LEVEL[level] || []).filter((x) => rating >= clubBar(state, x) + room);

function weighted(state, items, weights) {
  let x = next(state) * weights.reduce((a, w) => a + w, 0);
  const i = weights.findIndex((w) => (x -= w) < 0);
  return items[i < 0 ? items.length - 1 : i];
}

function pickClub(state, level, young, taken, only) {
  const pool = (BY_LEVEL[level] || []).filter((x) => !taken.has(x) && (!only || only.includes(x)));
  if (!pool.length) return null;
  return weighted(state, pool, pool.map((x) => (young && TALENT.has(x) ? M.talent_w : 1)));      // клуби талантів молодого кличуть утричі частіше (№558, №575)
}

// Довіра на старті в клубі: наскільки тренер тебе хоче — різниця рейтингу й планки (№112, №362), плюс трохи за Репутацію.
export function trustStart(state, club, off, rating) {
  const at = M.soc.at;
  const bonus = state.stats.rep >= at[1] ? M.soc.rep[1] : state.stats.rep >= at[0] ? M.soc.rep[0] : 0;
  return clamp(M.tt.base + M.tt.k * (rating - (clubBar(state, club) + off)) + bonus, M.tt.lo, M.tt.hi);
}

// Вхід у клуб (покупка, продаж, оренда, повернення): Довіра й Стосунки — заново, «свій / чужий» клуб — новий розіграш.
function join(state, club, off, rating) {
  const c = state.career;
  state.hero.club = club;
  c.off = off;
  state.stats.trust = trustStart(state, club, off, rating);
  state.stats.rel = SEASON.rel0;
  const luck = clamp(Math.round(gauss(state, 0.3, 1.0)), -2, 2);
  c.clubFit = clamp(luck + (M.club_fit[state.hero.character][club] || 0), -2, 2);
  c.prevRung = 2;
  c.low = 0;
}

function move(state, offer, rating) {
  join(state, offer.club, offer.off || 0, rating);
  state.career.stint = 0;
  state.career.moves += 1;
}

function goLoan(state, option, rating) {
  const c = state.career;
  c.loan = { club: state.hero.club, off: c.off, fit: c.clubFit };       // повертається в той самий клуб із тією самою відповідністю
  join(state, option.club, option.off, rating);
}

// Оренда (№555): 2–3 слабші клуби, де герой гратиме.
export function loanOptions(state, level, owner, rating) {
  const levels = [];
  for (let L = level - 1; L >= 2; L -= 1) {
    const ok = whoTakes(state, L, rating, 0);
    if (ok.length) levels.push({ level: L, off: 0, ok });
  }
  if (!levels.length) {
    const ok = whoTakes(state, 2, rating, M.loan.low_off);
    if (ok.length) levels.push({ level: 2, off: M.loan.low_off, ok });
  }
  const out = [];
  const taken = new Set([owner]);
  for (const { level: L, off, ok } of levels) {
    while (out.length < M.loan.n) {
      const x = pickClub(state, L, false, taken, ok);
      if (!x) break;
      taken.add(x);
      out.push({ club: x, level: L, off });
      if (levels.length > 1 && out.length >= 2) break;                  // є кілька рівнів: два з найсильнішого, решта — з наступного
    }
    if (out.length >= M.loan.n) break;
  }
  return out;
}

// Продаж (№556): туди, де герой підходить (найвищий такий рівень не вище свого), інакше слабкий клуб рівня 2.
export function saleTarget(state, rating) {
  const own = state.hero.club;
  const fit = state.career.mv.fit;
  for (let L = B.levels[own]; L >= 2; L -= 1) {
    const ok = whoTakes(state, L, rating, -fit).filter((x) => x !== own);
    if (ok.length) return { club: pickClub(state, L, false, new Set([own]), ok), level: L, off: 0 };
  }
  return { club: pickClub(state, 2, false, new Set([own]), null), level: 2, off: M.loan.low_off };
}

const muted = (c, age) => Object.entries(c.mute).filter(([, till]) => age <= till).map(([club]) => club);

// Пропозиції клубів (№556, №558, №509б, №601): кличе клуб, якому герой підходить; далекий стрибок — рідко; від однієї до трьох.
export function offersFor(state, { rating, status }) {
  const c = state.career;
  const own = state.hero.club;
  const level = B.levels[own];
  const age = c.age;                                                     // вік у наступному сезоні
  const young = age <= 21;
  const prosp = young && rating >= (M.prosp[age] ?? Infinity) + c.mv.prosp;                              // №557
  let q = status >= 4 && rating - clubBar(state, own) >= M.out_d ? c.mv.qOut : status >= 3 ? c.mv.qStart : 0;
  if (prosp) q = Math.min(1, q + c.mv.qProsp);
  if (!(q > 0 && next(state) < q)) return [];
  const levels = new Map();
  for (let L = level + 1; L <= 5; L += 1) {
    const direct = whoTakes(state, L, rating, -c.mv.fit);
    const later = prosp ? whoTakes(state, L, rating, -c.mv.fitProsp) : [];
    if (direct.length || later.length) levels.set(L, { kind: direct.length ? 'direct' : 'buyloan', direct, only: [...direct, ...later] });
  }
  if (level === 5 && status >= 4 && next(state) < c.mv.topQ) levels.set(5, { kind: 'toptop', direct: null, only: null });      // топ → топ
  if (!levels.size) return [];
  const taken = new Set([own, ...muted(c, age)]);                        // №712: клуб, якому відмовили, мовчить
  const out = [];
  const count = weighted(state, [1, 2, 3], M.n_off);
  for (let i = 0; i < count; i += 1) {
    const Ls = [...levels.keys()].sort((a, b) => a - b);
    const L = weighted(state, Ls, Ls.map((x) => (levels.get(x).kind === 'buyloan' ? M.bl_w : M.dist_w[Math.max(1, x - level)] ?? M.dist_w[3])));
    const { kind: k, direct, only } = levels.get(L);
    const club = pickClub(state, L, young, taken, only);
    if (!club) continue;
    const kind = k === 'direct' && !direct.includes(club) ? 'buyloan' : k;      // №570: у цього клубу своя планка — купує лише на виріст
    taken.add(club);
    out.push({ club, level: L, off: 0, kind });
  }
  return out;
}

// Літо після сезону в дорослій команді: повернення з оренди чи другої команди, пропозиції, оренда, друга команда й прохання піти. Повертає вікно (все розігране
// наперед — перезавантаження не перекидає удачу) або null, коли говорити нема про що. `rung` — щабель сезону, що скінчився; `called` — щойно перейшов із молодіжки;
// `second` — щойно скінчився сезон у другій команді (`{ callUp }`: тренер основи кличе).
export function open(state, { rating, rung, called, second = null }) {
  const c = state.career;
  if (c.team !== 'adult') return null;
  let back = null;
  if (c.loan) {                                                          // №555: оренда — на сезон; далі клуб-власник знову порівнює з командою
    const own = c.loan;
    back = { from: state.hero.club, to: own.club };
    c.loan = null;
    join(state, own.club, own.off, rating);
    c.clubFit = own.fit;
  }
  const own = state.hero.club;
  const status = back || called || second ? rungFrom(rating - clubBar(state, own) - (back || second ? c.off : 0), B.adult.cuts) : rung;
  const age = c.age;
  const offers = offersFor(state, { rating, status });
  let loan = null;
  if (status <= 1 && age <= M.loan.max_age) {                            // №509а, №551: мало граєш — можна попроситися в оренду; клуб погоджується не завжди (№579)
    const options = loanOptions(state, B.levels[own], own, rating);
    if (options.length) loan = { ok: next(state) < c.mv.loanOk, options };
  }
  // №552: два слабкі сезони поспіль — клуб готовий розійтись (охочість клубу S мінус «свій клуб»); до 21 року лише пропонує. Понад 21 вікна в пробі нема.
  if (c.low >= 2 && age - 1 <= M.sale.young_to && next(state) < clamp(B.clubs[own][4] / 10 - M.fit_sell * c.clubFit, 0, 1)) {
    const out = saleTarget(state, rating);
    if (!offers.some((o) => o.club === out.club)) offers.push({ ...out, kind: 'part' });
  }
  const sale = status <= 1 && (age > M.loan.max_age || c.low >= 2) ? { ok: next(state) < c.mv.saleOk, offer: saleTarget(state, rating) } : null;      // №588
  const toSecond = canSecond(state, { rating, status });
  if (!back && !second && !offers.length && !loan && !sale && !toSecond) return null;
  const last = back || called || second ? null : rung;                   // статус минулого сезону в ЦЬОГО клубу (для екрана; після оренди, молодіжки чи другої команди нема)
  return { phase: 'offers', rating, status, last, club: own, back, offers, loan, sale, refused: {}, bought: null,
    second: toSecond, fromSecond: Boolean(second), callUp: Boolean(second?.callUp), secondBought: false };
}

// Клуб, якого покликали й не обрали, мовчить 1–2 літа (№712). «Клуб готовий відпустити» — не запрошення клубу, його це не стосується.
function silence(state, window, chosen) {
  const c = state.career;
  window.offers.forEach((o, i) => {
    if (i !== chosen && o.kind !== 'part') c.mute[o.club] = c.age + M.mute.lo + Math.floor(next(state) * (M.mute.hi - M.mute.lo + 1));
  });
  window.offers = [];
}

// Рішення гравця у вікні. Повертає true, коли літо скінчилось і починається сезон.
export function choose(state, choice) {
  const w = state.season.window;
  if (choice.kind === 'stay') {                                          // і «піти в основу», коли тренер кличе з другої команди
    if (w.bought && w.loan.options.length) throw new Error('купили на виріст — обери, де грати');
    silence(state, w, -1);
    return true;
  }
  if (choice.kind === 'second') {                                        // друга команда: клуб той самий, тож Довіра, Стосунки й відповідність лишаються (№562)
    const can = w.phase === 'offers' ? w.second || w.callUp : w.secondBought;
    if (!can) throw new Error('у другу команду зараз не можна');
    state.career.team = 'second';
    state.career.low = 0;
    silence(state, w, -1);
    return true;
  }
  if (choice.kind === 'offer') {
    const o = w.offers[choice.i];
    if (!o || w.phase !== 'offers') throw new Error('такої пропозиції нема');
    const { club, level } = o;
    move(state, o, w.rating);
    const bought = o.kind === 'buyloan';                                 // куплений на виріст їде в оренду (№556) або, якщо є, обирає другу команду (№693)
    const options = bought ? loanOptions(state, level, club, w.rating) : [];
    const secondBought = bought && canSecondBought(state, w.rating);
    silence(state, w, choice.i);
    if (!options.length && !secondBought) return true;
    Object.assign(w, { phase: 'loan', bought: club, club, loan: { ok: true, options }, sale: null, back: null, second: false, fromSecond: false, callUp: false, secondBought });
    return false;
  }
  if (choice.kind === 'ask_loan') {
    if (!w.loan || w.phase !== 'offers' || w.refused.loan) throw new Error('попроситися в оренду зараз не можна');
    if (w.loan.ok) w.phase = 'loan';
    else w.refused.loan = true;
    return false;
  }
  if (choice.kind === 'loan') {
    const o = w.phase === 'loan' ? w.loan.options[choice.i] : null;
    if (!o) throw new Error('такої оренди нема');
    goLoan(state, o, w.rating);
    silence(state, w, -1);
    return true;
  }
  if (choice.kind === 'ask_sale') {
    if (!w.sale || w.phase !== 'offers' || w.refused.sale) throw new Error('попроситися на трансфер зараз не можна');
    if (!w.sale.ok) {
      w.refused.sale = true;
      return false;
    }
    move(state, w.sale.offer, w.rating);
    silence(state, w, -1);
    return true;
  }
  throw new Error(`невідомий вибір «${choice.kind}»`);
}

// Те, що показує екран: клуби з країною, рівнем і нормою основи (рівень гравця старту; з бонусом «слабкого клубу», №556), друга команда з її нормою та твій
// рейтинг — лише те, що є в правилах (№888, №890): без «обіцяної ролі», зарплати й терміну. `last` — твій статус минулого сезону в цьому клубі.
export function view(state, land) {
  const w = state.season.window;
  const show = (o) => ({ club: o.club, land: land(o.club), level: B.levels[o.club], kind: o.kind || null, norm: Math.round(clubBar(state, o.club) + (o.off || 0)), full: Math.round(clubLevel(state, o.club)) });
  return {
    phase: w.phase, own: w.club, level: B.levels[w.club], norm: Math.round(norm(state)), full: Math.round(clubLevel(state, w.club)), rating: w.rating, last: w.last == null ? null : SEASON.statuses[w.last], back: w.back, bought: w.bought, age: state.career.age,
    offers: w.phase === 'offers' ? w.offers.map(show) : [],
    loans: w.phase === 'loan' ? w.loan.options.map(show) : [],
    canLoan: w.phase === 'offers' && Boolean(w.loan) && !w.refused.loan,
    sale: w.phase === 'offers' && w.sale && !w.refused.sale ? show(w.sale.offer) : null,      // куди переведуть, якщо клуб погодиться відпустити
    canSale: w.phase === 'offers' && Boolean(w.sale) && !w.refused.sale,
    refused: w.refused,
    team: secondTeam(w.club), teamNorm: Math.round(clubBar(state, w.club) + state.career.off - S.gap),      // №564: планка другої команди нижча на `gap`
    canSecond: Boolean(w.phase === 'offers' ? w.second || w.callUp : w.secondBought), callUp: Boolean(w.callUp), fromSecond: Boolean(w.fromSecond),
  };
}
