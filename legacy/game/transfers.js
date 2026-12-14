// Переходи між клубами (Choice, пробна версія): літнє вікно після сезону в дорослій команді — пропозиції клубів, оренда, коли мало граєш, прохання піти, друга
// команда клубу, продаж без згоди з 22 і розмова про контракт (перший дорослий, подовження, торг у новому клубі, відмова). Правила й числа —
// `tools/stories_core/transfers.py` (`offseason`, `sell`, `summer_end`, `own_contract`, `ask_transfer`, `extra_offers`, `second_ok`, `bought_may_second`;
// №552, №555–558, №560–564, №588, №596, №601, №644, №658–665, №675–676, №686–689, №693, №697, №699–703, №712, №753–754, №905); числа — `data-numbers.js`
// (`moves`, `second`, `money`, `bridge.clubs`). Різниця з симулятором: тут вирішує гравець, а не «поведінка гравців симулятора» (продаючи, клуб пропонує 2–3
// команди — №905, у симуляторі одна). Не зроблено: привілеї («Мережа», пропозиції топ-клубів). Вигляду тут нема; звіряє `tools/stories_game_check.py` (п. 9–11).
import { NUMBERS } from './data-numbers.js';
import { clamp, gauss, next } from './rng.js';
import { clubBar, clubLevel, fork, norm, rungFrom, youthEase } from './bridge.js';
import * as contracts from './contracts.js';

const B = NUMBERS.bridge;
const M = NUMBERS.moves;
const S = NUMBERS.second;
const SEASON = NUMBERS.season;
const MONEY = NUMBERS.money;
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
  return pickList(state, levels, M.loan.n, new Set([owner]));
}

// До `n` клубів із рівнів `levels` (від найсильнішого): є кілька рівнів — два з найсильнішого, решта — з наступного.
function pickList(state, levels, n, taken) {
  const out = [];
  for (const { level: L, off, ok } of levels) {
    while (out.length < n) {
      const x = pickClub(state, L, false, taken, ok);
      if (!x) break;
      taken.add(x);
      out.push({ club: x, level: L, off });
      if (levels.length > 1 && out.length >= 2) break;
    }
    if (out.length >= n) break;
  }
  return out;
}

// Продаж без згоди (з 22, №552, №905): клуби, де герой підходить (від свого рівня вниз), 2–3 на вибір; не набралось — слабкі клуби рівня 2.
export function forcedOptions(state, rating, offers = []) {
  const own = state.hero.club;
  const fit = state.career.mv.fit;
  const taken = new Set([own, ...offers.map((o) => o.club)]);      // хто вже кличе сам, лишається в пропозиціях
  const levels = [];
  for (let L = B.levels[own]; L >= 2; L -= 1) {
    const ok = whoTakes(state, L, rating, -fit).filter((x) => !taken.has(x));
    if (ok.length) levels.push({ level: L, off: 0, ok });
  }
  const out = pickList(state, levels, M.sale.force_n, taken);
  while (out.length < 2) {
    const x = pickClub(state, 2, false, taken, null);
    if (!x) break;
    taken.add(x);
    out.push({ club: x, level: 2, off: M.loan.low_off });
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

// Хто не покличе окремим запрошенням: свій клуб, ті, що мовчать (№712), і ті, що вже кличуть цього літа.
const closed = (state, offers) => new Set([state.hero.club, ...muted(state.career, state.career.age), ...offers.map((o) => o.club)]);
const fitting = (state, level, rating, skip) => whoTakes(state, level, rating, -state.career.mv.fit).filter((x) => !skip.has(x));
const invitedFrom = (state, level, clubs) => ({ club: pickClub(state, level, state.career.age <= 21, new Set([state.hero.club]), clubs), level, off: 0 });

// Клуб того самого рівня або сильніший, якому герой підходить; далекий стрибок — рідко (№658, №689).
function inviteUp(state, rating, offers) {
  const level = B.levels[state.hero.club];
  const skip = closed(state, offers);
  const levels = [];
  for (let L = level; L <= 5; L += 1) {
    const ok = fitting(state, L, rating, skip);
    if (ok.length) levels.push([L, ok]);
  }
  if (!levels.length) return null;
  const [L, ok] = weighted(state, levels, levels.map(([x]) => (x === level ? 1 : M.dist_w[x - level] ?? M.dist_w[3])));
  return invitedFrom(state, L, ok);
}

// Найвищий рівень, не вищий за `top`, де героя візьмуть; інакше слабкий клуб рівня 2 з поправкою (№687, №753).
function inviteDown(state, rating, top, offers) {
  const skip = closed(state, offers);
  for (let L = top; L >= 2; L -= 1) {
    const ok = fitting(state, L, rating, skip);
    if (ok.length) return invitedFrom(state, L, ok);
  }
  const pool = (BY_LEVEL[2] || []).filter((x) => !skip.has(x));
  return pool.length ? { ...invitedFrom(state, 2, pool), off: M.loan.low_off } : null;
}

// Пропозиції понад звичайні: топ-клуб за дорогого гравця (№678–679) і запрошення під кінець контракту (№658–659) — лише коли інших того літа нема.
export function extraOffers(state, { rating, status }, offers) {
  const c = state.career;
  if (c.val >= MONEY.pull.at && next(state) < c.money.pull) {
    const top = fitting(state, 5, rating, closed(state, offers));
    if (top.length) offers.push({ ...invitedFrom(state, 5, top), kind: 'value' });
  }
  if (!offers.length && status >= MONEY.invite.rung && contracts.endsWithOwn(state) && next(state) < c.money.invite) {
    const got = inviteUp(state, rating, offers);
    if (got) offers.push({ ...got, kind: 'contract' });
  }
}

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
    contracts.penalty(state, own.pen);                                   // ціна вимоги, з якою купували, діє й після повернення (№663)
  }
  const own = state.hero.club;
  const status = back || called || second ? rungFrom(rating - clubBar(state, own) - (back || second ? c.off : 0), B.adult.cuts) : rung;
  const age = c.age;
  const offers = offersFor(state, { rating, status });
  extraOffers(state, { rating, status }, offers);
  let loan = null;
  if (status <= 1 && age <= M.loan.max_age) {                            // №509а, №551: мало граєш — можна попроситися в оренду; клуб погоджується не завжди (№579)
    const options = loanOptions(state, B.levels[own], own, rating);
    if (options.length) loan = { ok: next(state) < c.mv.loanOk, options };
  }
  // №552: два слабкі сезони поспіль — клуб готовий розійтись (охочість клубу S мінус «свій клуб»). До 21 лише пропонує; з 22 продає без згоди (№905):
  // гравець обирає, куди, а лишитись, піти в оренду чи просити щось у свого клубу вже не можна.
  let forced = null;
  if (c.low >= 2 && next(state) < clamp(B.clubs[own][4] / 10 - M.fit_sell * c.clubFit, 0, 1)) {
    if (age - 1 <= M.sale.young_to) {
      const out = saleTarget(state, rating);
      if (!offers.some((o) => o.club === out.club)) offers.push({ ...out, kind: 'part' });
    } else forced = forcedOptions(state, rating, offers);
  }
  if (forced) loan = null;
  const sale = !forced && status <= 1 && (age > M.loan.max_age || c.low >= 2) ? { ok: next(state) < c.mv.saleOk, offer: saleTarget(state, rating) } : null;      // №588
  const toSecond = canSecond(state, { rating, status });
  const need = forced ? null : contracts.need(state);                    // 'first' · 'renew' · null: розмова зі своїм клубом, якщо герой у ньому лишиться
  // №753: клуб може не подовжити слабкому — тоді «лишитись» нема, є слабший клуб
  const free = need === 'renew' && !contracts.renews(state, status) ? inviteDown(state, rating, B.levels[own] - 1, offers) : null;
  const choices = back || second || offers.length || loan || sale || toSecond || free || forced;
  if (!choices && !need) return null;
  const last = back || called || second ? null : rung;                   // статус минулого сезону в ЦЬОГО клубу (для екрана; після оренди, молодіжки чи другої команди нема)
  const window = { phase: 'offers', rating, status, last, club: own, back, offers, loan, sale, forced, refused: {}, bought: null,
    second: toSecond, fromSecond: Boolean(second), callUp: Boolean(second?.callUp), secondBought: false, need, free, deal: null, asked: null, signed: null, note: null, pen: 0 };
  if (!choices) Object.assign(window, { phase: 'deal', deal: { type: 'own', from: null, after: false } });      // вирішувати нема чого — одразу про контракт
  return window;
}

// Клуб, якого покликали й не обрали, мовчить 1–2 літа (№712). «Клуб готовий відпустити» — не запрошення клубу, його це не стосується; клуб, що сам відмовив на
// вимогу, теж не мовчить.
function silence(state, window) {
  const c = state.career;
  window.offers.forEach((o) => {
    if (o.kind !== 'part') c.mute[o.club] = c.age + M.mute.lo + Math.floor(next(state) * (M.mute.hi - M.mute.lo + 1));
  });
  window.offers = [];
}

// Про який клуб зараз розмова про контракт.
function target(state, w) {
  const own = state.hero.club;
  const { type, i } = w.deal;
  if (type === 'own') return { club: own, level: B.levels[own], off: state.career.off };
  if (type === 'sale') return w.sale.offer;
  if (type === 'free') return w.free;
  if (type === 'force') return w.forced[i];
  return w.offers[i];
}

const offerFor = (state, w, t) => contracts.offerSal(state, t.club, t.level, w.rating);

// Контракт підписано: чужі пропозиції мовчать; куплений на виріст далі обирає, де грати.
function signed(state, w, info, then = null) {
  silence(state, w);
  Object.assign(w, { phase: 'signed', signed: { ...info, then }, deal: null, asked: null, sale: null, free: null, forced: null, note: null, need: null });
  return false;
}

// Перехід у новий клуб із підписаним контрактом (№662: торг уже пройдено). `penalty` — мінус Довіри за вимогу.
function sealMove(state, w, offer, sal, up, pen, info) {
  move(state, offer, w.rating);
  contracts.penalty(state, pen);
  contracts.sign(state, offer.club, sal, up);
  const bought = offer.kind === 'buyloan';                               // куплений на виріст їде в оренду (№556) або, якщо є, обирає другу команду (№693)
  const options = bought ? loanOptions(state, offer.level, offer.club, w.rating) : [];
  const secondBought = bought && canSecondBought(state, w.rating);
  const then = options.length || secondBought ? 'loan' : null;
  Object.assign(w, { bought: then ? offer.club : null, club: offer.club, loan: then ? { ok: true, options } : null, back: null, second: false, fromSecond: false, callUp: false, secondBought, pen });
  return signed(state, w, { club: offer.club, sal: state.career.con.sal, ...info }, then);
}

// Лишаємось у своєму клубі на старій сумі (№664, №688): стара зарплата ще 3 сезони; у першому контракті — сума клубу без надбавки.
const oldSal = (state, w) => (w.need === 'first' ? contracts.offerSal(state, state.hero.club, B.levels[state.hero.club], w.rating) : state.career.con.sal);

function stayOld(state, w, info = {}) {
  const sal = oldSal(state, w);
  contracts.sign(state, state.hero.club, sal, 0);
  return signed(state, w, { club: state.hero.club, sal, kind: 'old', ...info });
}

// Вимога в розмові: 0 — не просити · 1 — помірно · 2 — високо.
function demand(state, w, level) {
  const t = target(state, w);
  const base = offerFor(state, w, t);
  const { type, i, after } = w.deal;
  const got = contracts.negotiate(state, t.level, level);
  if (type === 'own') {
    contracts.penalty(state, got.pen);                                   // №663, №665: ціна вимоги — і після відмови
    if (got.refused) {
      Object.assign(w, { phase: 'refused', deal: null });
      return false;
    }
    contracts.sign(state, t.club, base, got.up);
    return signed(state, w, { club: t.club, sal: state.career.con.sal, kind: w.need });
  }
  const offer = type === 'offer' ? w.offers.splice(i, 1)[0] : t;
  const kind = type === 'free' ? 'free' : type === 'force' ? 'sold' : 'new';
  if (!got.refused) return sealMove(state, w, offer, base, got.up, got.pen, { kind });
  // №753 і №905: без команди не лишається (клуб не подовжив чи продає) — переходить на умовах клубу без надбавки
  if (type === 'free' || type === 'force') return sealMove(state, w, offer, base, 0, 0, { kind, plain: true });
  if (after) return stayOld(state, w, { refusedBy: offer.club });          // після відмови свого клубу відмовив і новий — лишається на старій сумі
  if (type === 'sale') w.refused.sale = true;
  Object.assign(w, { phase: 'offers', deal: null, note: { club: offer.club } });                     // №702: відмова зриває лише його пропозицію
  return false;
}

// «Просити трансфер» після відмови свого клубу (№675–676, №687, №689): одне з двох — клуб відпускає (точне запрошення) або шанс, що хтось покличе.
function askTransfer(state, w) {
  const c = state.career;
  contracts.penalty(state, c.money.ask);                                 // №701
  let got = null;
  if (next(state) < MONEY.deal.release / 100) {
    got = inviteDown(state, w.rating, B.levels[state.hero.club], w.offers);
    if (got) got.kind = 'release';
  } else if (next(state) < (w.status >= MONEY.invite.rung ? c.money.invite : 0) + c.money.plus) {
    got = inviteUp(state, w.rating, w.offers);
    if (got) got.kind = 'plus';
  }
  if (got) w.offers.push(got);
  Object.assign(w, { phase: 'asked', asked: got ? w.offers.length - 1 : null });
  return false;
}

const toDeal = (w, type, i = null) => {
  const from = w.phase;
  Object.assign(w, { phase: 'deal', deal: { type, i, from, after: from === 'refused' || from === 'asked' }, note: null });
  return false;
};

// Рішення гравця у вікні й у розмові про контракт. Повертає true, коли літо скінчилось і починається сезон.
export function choose(state, choice) {
  const w = state.season.window;
  const at = (...phases) => {
    if (!phases.includes(w.phase)) throw new Error(`«${choice.kind}» зараз не можна`);
  };
  if (choice.kind === 'stay') {                                          // і «піти в основу», коли тренер кличе з другої команди
    at('offers', 'loan');
    if (w.bought && w.loan.options.length) throw new Error('купили на виріст — обери, де грати');
    if (w.free) throw new Error('клуб не подовжує контракт — лишитись не можна');
    if (w.forced) throw new Error('клуб тебе продає — лишитись не можна');
    if (w.need) return toDeal(w, 'own');                                 // лишаєшся, а контракту нема чи скінчився — спершу розмова про нього
    silence(state, w);
    return true;
  }
  if (choice.kind === 'second') {                                        // друга команда: клуб той самий, тож Довіра, Стосунки й відповідність лишаються (№562)
    const can = w.phase === 'offers' ? !w.free && !w.forced && (w.second || w.callUp) : w.phase === 'loan' && w.secondBought;
    if (!can) throw new Error('у другу команду зараз не можна');
    state.career.team = 'second';                                        // №674: у другій команді торгу нема
    state.career.low = 0;
    silence(state, w);
    return true;
  }
  if (choice.kind === 'offer') {
    at('offers');
    if (!w.offers[choice.i]) throw new Error('такої пропозиції нема');
    return toDeal(w, 'offer', choice.i);
  }
  if (choice.kind === 'free') {
    at('offers');
    if (!w.free) throw new Error('такого клубу нема');
    return toDeal(w, 'free');
  }
  if (choice.kind === 'forced') {                                        // №905: клуб продає — обираєш, куди
    at('offers');
    if (!w.forced?.[choice.i]) throw new Error('такого клубу нема');
    return toDeal(w, 'force', choice.i);
  }
  if (choice.kind === 'ask_loan') {
    at('offers');
    if (!w.loan || w.free || w.refused.loan) throw new Error('попроситися в оренду зараз не можна');
    w.note = null;
    if (w.loan.ok) w.phase = 'loan';
    else w.refused.loan = true;
    return false;
  }
  if (choice.kind === 'loan') {
    const o = w.phase === 'loan' ? w.loan.options[choice.i] : null;
    if (!o) throw new Error('такої оренди нема');
    goLoan(state, o, w.rating);                                          // №703: в оренді платить клуб-власник, торгу нема
    if (w.pen) state.career.loan.pen = w.pen;
    silence(state, w);
    return true;
  }
  if (choice.kind === 'ask_sale') {
    at('offers');
    if (!w.sale || w.free || w.refused.sale) throw new Error('попроситися на трансфер зараз не можна');
    if (!w.sale.ok) {
      w.refused.sale = true;
      w.note = null;
      return false;
    }
    return toDeal(w, 'sale');
  }
  if (choice.kind === 'back') {
    at('deal');
    if (!w.deal.from) throw new Error('повертатись нема куди');
    Object.assign(w, { phase: w.deal.from, deal: null });
    return false;
  }
  if (choice.kind === 'demand') {
    at('deal');
    if (![0, 1, 2].includes(choice.level)) throw new Error('такої вимоги нема');
    return demand(state, w, choice.level);
  }
  if (choice.kind === 'old') {                                           // «Лишитись» після відмови (чи після «Просити трансфер»)
    at('refused', 'asked');
    return stayOld(state, w);
  }
  if (choice.kind === 'ask_transfer') {
    at('refused');
    return askTransfer(state, w);
  }
  if (choice.kind === 'invite') {                                        // №686: після відмови можна піти за пропозицією, що вже лежить
    at('refused');
    const o = w.offers[choice.i];
    if (!o || o.kind === 'part') throw new Error('такого запрошення нема');
    return toDeal(w, 'offer', choice.i);
  }
  if (choice.kind === 'go') {
    at('asked');
    if (w.asked === null) throw new Error('кликати нема кому');
    return toDeal(w, 'offer', w.asked);
  }
  if (choice.kind === 'next') {
    at('signed');
    if (w.signed.then !== 'loan') return true;
    Object.assign(w, { phase: 'loan', signed: null });
    return false;
  }
  throw new Error(`невідомий вибір «${choice.kind}»`);
}

// Те, що показує екран: клуби з країною, рівнем і нормою основи (рівень гравця старту; з бонусом «слабкого клубу», №556), друга команда з її нормою, твій рейтинг,
// чинний контракт і розмова про новий: три вимоги з сумами, мінусом Довіри й шансом відмови (№704, №890). `last` — твій статус минулого сезону в цьому клубі.
export function view(state, land) {
  const w = state.season.window;
  const c = state.career;
  const show = (o) => ({ club: o.club, land: land(o.club), level: B.levels[o.club], kind: o.kind || null, norm: Math.round(clubBar(state, o.club) + (o.off || 0)), full: Math.round(clubLevel(state, o.club)) });
  const open = w.phase === 'offers' && !w.free && !w.forced;
  let deal = null;
  if (w.phase === 'deal') {
    const t = target(state, w);
    const base = offerFor(state, w, t);
    deal = { ...show(t), type: w.deal.type, first: w.need === 'first', canBack: Boolean(w.deal.from), after: w.deal.after,
      sals: [0, 1, 2].map((k) => base * (1 + c.money.up[k])), trust: c.money.trust, risk: contracts.refuseChance(state, t.level) };
  }
  return {
    phase: w.phase, own: w.club, level: B.levels[w.club], norm: Math.round(norm(state)), full: Math.round(clubLevel(state, w.club)), rating: w.rating, last: w.last == null ? null : SEASON.statuses[w.last], back: w.back, bought: w.bought, age: c.age,
    offers: w.phase === 'offers' ? w.offers.map(show) : [],
    loans: w.phase === 'loan' ? w.loan.options.map(show) : [],
    canLoan: open && Boolean(w.loan) && !w.refused.loan,
    sale: open && w.sale && !w.refused.sale ? show(w.sale.offer) : null,      // куди переведуть, якщо клуб погодиться відпустити
    canSale: open && Boolean(w.sale) && !w.refused.sale,
    refused: w.refused,
    team: secondTeam(w.club), teamNorm: Math.round(clubBar(state, w.club) + c.off - S.gap),      // №564: планка другої команди нижча на `gap`
    canSecond: Boolean(w.phase === 'offers' ? !w.free && !w.forced && (w.second || w.callUp) : w.secondBought), callUp: Boolean(w.callUp && !w.free), fromSecond: Boolean(w.fromSecond),
    forced: w.phase === 'offers' && w.forced ? w.forced.map(show) : [],      // №905: куди клуб продає
    ease: youthEase(state),                                              // на скільки молодому нижча планка (№770, №900)
    // контракт зі своїм клубом: сума й скільки сезонів лишилось (0 — скінчився); null — ще нема
    contract: c.con && c.con.club === w.club ? { sal: c.con.sal, left: contracts.left(state, w.club) } : null,
    need: w.need, free: w.free ? show(w.free) : null, deal, note: w.note,
    stay: w.phase === 'refused' || w.phase === 'asked' ? oldSal(state, w) : null,
    ask: c.money.ask,
    invites: w.phase === 'refused' ? w.offers.map((o, i) => ({ ...show(o), i })).filter((o) => o.kind !== 'part') : [],
    asked: w.phase === 'asked' && w.asked !== null ? show(w.offers[w.asked]) : null,
    signed: w.phase === 'signed' ? { ...w.signed, land: land(w.signed.club) } : null,
  };
}
