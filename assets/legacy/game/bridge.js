// Міст між сезонами (Choice, пробна версія): що симулятор робить між кінцем сезону й початком наступного (`tools/stories_core/season.py`, цикл кар'єри):
// хвилини й яскраві матчі → слава → довіра → виклик у доросле → прорив → вік. Усе — чисті функції над стороною стану; кидки беруться зі стану, тож збереження й відкат
// повертають ту саму удачу. Числа лежать у `data-numbers.js` (`bridge`, збирає `tools/stories_game_build.py`); звіряє `tools/stories_game_check.py` (п. 8).
// Вигляду тут нема. Рішення Богдана 09.12: №855 (два сезони, 17 і 18), №856 («Грати далі»), №857 (виклик у доросле є); 10.12: №858 (сезони 19–21, зупинка у 21);
// 11.12: №900 (сезони 22–26, знижка молодим тане сходинками). До 18 — ріст за командою й щаблем; з 19 — свої виміряні числа за віком (`bridge.late`): ріст, тренер,
// купівля, пари прориву.
// 10.12 (крок 3а): клуб героя міняється (`game/transfers.js`) — планка рахується для будь-якого з клубів світу, а підсумки клубу (кубок, титул, виживання) —
// формулою симулятора з таблиць клубу й внеску героя.
// 11.12 (крок 3б): друга команда (`career.team === 'second'`, №560–564, №644) — той самий клуб, нижча планка, свій виміряний ріст; слави як у молодіжці, трофеїв
// основної команди нема; наприкінці сезону герой повертається під планку основи, і тренер може покликати (`transfers.open`).
import { NUMBERS } from './data-numbers.js';
import { NAT, count as natCount } from './nat.js';
import { clamp, fork, next } from './rng.js';
import * as contracts from './contracts.js';
import * as captain from './captain.js';
import * as privileges from './privileges.js';

const B = NUMBERS.bridge;
const SECOND = NUMBERS.second;
const SEASON = NUMBERS.season;
export const FIRST_AGE = B.ages.first;
export const LAST_SEASON = B.ages.last - B.ages.first + 1;           // кінець проби (26 років)
export const STOP_SEASON = B.ages.stop - B.ages.first + 1;           // проміжна зупинка (21 рік, №858)

export { fork };

// Зсув планки основи свого клубу (±2), поле виклику (7 ± 2), «підлога» тренувань молодого в запасі (0,85 ± 0,05), частка втрати Довіри при новому тренері, зсув норми після купівлі суперника.
export function variance(seed) {
  const u = fork(seed, 'bridge');
  const sh = (pm) => Math.floor(u() * (2 * pm + 1)) - pm;
  const A = B.adult;
  const reset = B.world.reset_pm * 100;
  return {
    shift: sh(A.shift_pm),
    call: A.call - sh(A.call_pm),
    floor: Math.round(A.floor * 100 + sh(Math.round(A.floor_pm * 100))) / 100,
    reset: (Math.round(B.world.reset * 100) + sh(Math.round(reset))) / 100,
    bump: A.bump[0] + Math.floor(u() * (A.bump[1] - A.bump[0] + 1)),
  };
}

// Планка основи будь-якого клубу в цій кар'єрі: рівень клубу + свій зсув (±2) кожного клубу (№570); свого клубу старту — той самий, що був від початку.
export function clubShift(c, club) {
  if (club === c.home) return c.var.shift;
  const pm = B.adult.shift_pm;
  return Math.floor(fork(c.seed, `bar|${club}`)() * (2 * pm + 1)) - pm;
}
// `clubBar` — планка, яку треба перерости САМЕ ЦЬОМУ герою: молодому вона нижча за рівень гравців основи — на `ease_k` до `ease_to` років (№770), далі знижка тане
// сходинками `ease_steps` (№900: 10 у 22, 5 у 23), з 24 її нема. `bridge.adult.bar` у даних — уже зі знижкою `ease_k`. Екран показує обидва числа (№892):
// «рівень основи» й «тобі треба». `age` — вік сезону, для якого питаємо (без нього — теперішній).
export const youthEase = (state, age = state.career.age) => (age <= B.adult.ease_to ? B.adult.ease_k : B.adult.ease_steps?.[age] ?? 0);
export const clubBar = (state, club, age = state.career.age) => B.adult.bar[club] + B.adult.ease_k - youthEase(state, age) + clubShift(state.career, club);
export const clubLevel = (state, club) => clubBar(state, club) + youthEase(state);

// Норма команди на цей сезон: молодіжка — як на 17 (різниця ≤ 0,1), доросла — планка основи клубу + зсув клубу в цій кар'єрі (+ купівля суперника на позицію,
// + поправка «слабкого клубу рівня 2», №556), друга команда — планка основи мінус `gap` (суперники з нижчого дивізіону, №564; куплені в основу її не міняють).
export function norm(state) {
  const c = state.career;
  if (c.team === 'youth') return SEASON.norm[state.hero.club];
  if (c.team === 'second') return clubBar(state, state.hero.club) + c.off - SECOND.gap;
  return clubBar(state, state.hero.club) + c.off + ((c.world && c.world.bump) || 0);
}

// Планка основи свого клубу (за віком `age`) — з неї рахується виклик із молодіжки (молодіжка — лише в клубі старту, без поправок) і повернення з другої команди.
export const levelOf = (club) => B.levels[club];
export const bar = (state, age) => clubBar(state, state.hero.club, age);

export const rungFrom = (x, cuts) => cuts.filter((c) => x >= c).length;

// Що сталося з героєм улітку, що не залежить від нього: тренер змінився (Довіра йде до 45) і купили суперника на його позицію (норма вища). Лише з другого сезону.
export function openWorld(state) {
  const c = state.career;
  const L = B.late[c.age];                                    // з 19 років — свої частоти (№858)
  const coach = next(state) < (L ? L.coach : B.world.coach[c.team]);      // тренер основи — і для другої команди (той самий клуб)
  const bought = c.team === 'adult' && next(state) < (L ? L.bought : B.world.bought);
  c.world = { coach, bought, bump: bought ? c.var.bump : 0 };
  if (coach) {
    const t = state.stats.trust;
    const to = B.world.reset_to;
    state.stats.trust = clamp(t > to ? t - c.var.reset * (t - to) : t + c.var.reset * (to - t), 0, 100);
  }
}

// Ріст показників за сезон замість «Твого тижня»: виміряне середнє команди (молодіжка / доросла), помножене на щабель минулого сезону й поділене на середній множник вибірки.
export function growth(state) {
  const c = state.career;
  if (c.team === 'second') return { ...SECOND.growth[c.age] };   // №564: свій множник тренування, не залежить від щабля — виміряно на симуляторі
  const L = B.late[c.age];
  if (L) return { ...L.growth[c.prevRung] };                  // 19–26: виміряне для віку й щабля минулого сезону
  const G = B.growth[c.team];
  const mult = c.team === 'adult' ? Math.max(B.mult.youth[c.prevRung], c.var.floor) : B.mult.youth[c.prevRung];
  const out = {};
  for (const [k, v] of Object.entries(G.mean)) out[k] = k === 'trust' || k === 'rel' ? v : (v * mult) / G.mult;
  return out;
}

// Кульмінація (5-та картка) дорослої команди: кубок, титул, виживання — формулою симулятора (`season_titles` + `final_state`): основа з таблиці клубу, а внесок
// героя (різниця до норми, коли щабель «Основа» й вище) додає шансів. У молодіжці й другій команді титулів основи нема (№550, №644).
export function finalFacts(state) {
  const c = state.career;
  if (c.team !== 'adult') return {};
  const club = state.hero.club;
  const [lt, cup, pU, qU] = B.clubs[club];
  const T = B.trophy;
  const base = state.season.base;
  const contrib = base.rung >= 3 ? clamp(base.delta, 0, 15) : 0;
  const level = B.levels[club];
  const titleWon = next(state) < lt + Math.min(T.lt_cap, contrib * T.lt_k);
  const countryCup = next(state) < cup + contrib * T.cup_k;
  const europeCup = next(state) < pU * (qU + Math.min(T.cl_cap, contrib * T.cl_k));
  const cupWon = countryCup || europeCup;
  const lost = next(state) < cup * T.cup_lost;                  // фінал кубка країни
  const lostEurope = next(state) < pU * qU;                     // фінал Ліги чемпіонів
  const cupLost = !cupWon && (lost || lostEurope);
  const title = titleWon || (level >= 4 && next(state) < T.title_lost);
  const survival = level <= 2 && !titleWon && !cupWon && next(state) < T.survival;
  c.world = { ...c.world, title_won: titleWon, cup_won: cupWon, cups: Number(countryCup) + Number(europeCup), cup_country: countryCup, cup_europe: europeCup };      // кубок країни й Ліга чемпіонів окремо — для «Книги титулів» (крок Б, 13.12)
  return { cup: cupWon || cupLost, cup_won: cupWon, cup_lost: cupLost, title, title_won: titleWon, survival };
}

// Функція розподілу нормального закону (Абрамовіц і Стіган 7.1.26, похибка < 1,5·10⁻⁷).
export function cdf(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

// Хвилини сезону: частка за щаблем; пропущені через травму матчі її зменшують (№859); при Довірі нижче порога лавка в кожному матчі (імовірність росте, чим нижча
// Довіра) — як `season_status` симулятора.
export function minutes(state, rung, trust, miss = 0) {
  const M = B.minutes;
  let m = M.rung[rung] * (1 - Math.min(miss, M.matches) / M.matches);
  if (m > 0 && trust < M.bench_thr) {
    const p = (M.bench_pmax * (M.bench_thr - trust)) / M.bench_thr;
    let bench = 0;
    for (let i = 0; i < M.matches; i++) if (next(state) < p) bench += 1;
    m *= 1 - bench / M.matches;
  }
  return m;
}

// Яскраві матчі сезону (оцінка ≥ 8,0): кількість матчів за хвилинами, оцінка матчу ~ N(оцінка сезону; 0,75); матчі гравця зсувають кількість (№740).
// `avg` — оцінка здорового матчу; матчі «не в формі» після травми (`marks`, штраф у пунктах) яскраві рідше (№603).
export function bright(state, m, avg, q, marks = [], miss = 0) {
  const M = B.minutes;
  const total = Math.round(M.matches * m);
  const chanceAt = (mark) => 1 - cdf((M.bright_line - mark) / M.bright_sd);
  const p = chanceAt(avg);
  const marked = marks.length ? Math.min(total, Math.round((total * marks.length) / (M.matches - miss))) : 0;
  let n = 0;
  for (let i = 0; i < total; i++) if (next(state) < (i < marked ? chanceAt(avg - NUMBERS.injury.mark_rate * marks[i]) : p)) n += 1;
  const add = Math.floor(Math.abs(M.own_bright * q) + 0.5) * (q > 0 ? 1 : -1);
  return clamp(n + add, 0, total);
}

// Прорив (№315–321): раз на сезон наприкінці; умови — щабель, яскраві матчі, серія (у симуляторі виконана завжди); шанс ≈ базис віку × k(n) × множник молодих; приріст ділиться між двома осями.
export function breakthrough(state, rung, brightN) {
  const T = B.breakthrough;
  const c = state.career;
  if (c.age < T.from_age) return null;
  const n = Number(rung >= T.rung_need) + Number(brightN >= T.bright_need) + 1;
  const base = T.base.find(([age]) => c.age <= age)[1];
  const p = base * T.k[n] * T.pmul[Number(c.age >= 22)];
  if (!(next(state) < p)) return { n, p, hit: false };
  let pool = T.pool[0] + (T.pool[1] - T.pool[0]) * next(state);
  if (c.age <= T.young_age) pool *= 1 + (T.young_kn[n] - 1) * clamp((state.stats.disc - (T.disc_gate - T.disc_w / 2)) / T.disc_w, 0, 1);      // «вундеркінд» — лише юним (№335–337)
  const pairs = (B.late[c.age] && B.late[c.age].pairs) || T.pairs;
  let x = next(state) * pairs.reduce((a, [, , w]) => a + w, 0);
  const pair = pairs.find(([, , w]) => (x -= w) < 0) || pairs[0];
  const gain = {};
  [pair[0], pair[1]].forEach((k, i) => {
    const v = state.stats[k];
    const room = v >= T.room[0][0] ? T.room[0][1] : v >= T.room[1][0] ? T.room[1][1] : 1;
    const to = clamp(v + pool * T.shares[i] * room, 0, 100);
    gain[k] = to - v;
    state.stats[k] = to;
  });
  return { n, p, hit: true, pool, gain };
}

// Кінець сезону → наступний: `v` = що відомо з сезону { rating, rung, avg (оцінка до матчів), mark (підсумкова), q (матчі гравця), trust (на мить статусу), delta,
// goals, assists, matches (зіграні в пробі), healthy (оцінка без штрафу «не в формі»), miss (пропущені матчі), marks (штрафи), injury (найтяжча: 0–2 або null) }.
export function close(state, v) {
  const c = state.career;
  const K = B.carry;
  const youth = c.team === 'youth';
  const second = c.team === 'second';
  const junior = youth || second;                                // №644: друга команда щодо слави, трофеїв і слабких сезонів — «як молодіжка»
  const st = state.stats;
  const m = minutes(state, v.rung, v.trust, v.miss);
  const brightN = bright(state, m, v.healthy ?? v.avg, v.q, v.marks, v.miss);
  // статус «у світі» — за станом ДО приросту слави цього сезону (`world_rank` у симуляторі йде перед `season_fame`)
  const level = B.levels[state.hero.club];
  const wr = c.money ? contracts.worldRank(state, { rating: v.rating, mark: m > 0 ? v.mark : null, level, junior }) : 0;      // без жодної хвилини оцінки нема (у симуляторі так само)
  // слава: накопичувачі Поп і Реп спадають (×0,6 / ×0,85) і ростуть яскравими матчами й трофеями; у молодіжці й другій команді приріст — частка своя в кожній кар'єрі (№606)
  const cut = junior ? c.money?.fame ?? K.youth_fame : 1;
  const titles = c.world && !junior ? Number(!!c.world.title_won) + Number(!!c.world.cup_won) : 0;
  const pf = (st.pop - K.p0) / K.kp;
  const rf = (st.rep - K.r0) / K.kr;
  const quick = 1 + privileges.cut(state, 'fame');                // №750: «Ім'я в лізі» — слава росте швидше (приріст обох накопичувачів × (1 + сила), як `money_fame.season_fame`)
  st.pop = clamp(K.p0 + K.kp * (pf * K.pop_decay + K.fame_bright * brightN * cut * quick), 0, 100);
  const natFame = c.natTitle ? NAT.fame * cut : 0;                // крок Г: титул збірної росте Реп так само, але від хвилин не залежить (як `fame_nat` симулятора)
  st.rep = clamp(K.r0 + K.kr * (rf * K.rep_decay + (K.fame_title * titles * clamp(m, 0, 1) * cut + natFame) * quick), 0, 100);
  st.rel += K.rel_back * (SEASON.rel0 - st.rel);
  // гроші й вартість сезону: заробіток — із щойно оновленими Поп і Реп, статус «у світі» — як порахований вище; недавні трофеї (за часткою хвилин) потрібні наступному сезону
  let money = {};
  if (c.money) {
    const income = contracts.seasonIncome(state, { rating: v.rating, wr, level, junior, levels: B.levels }).total;
    const value = contracts.seasonValue(state, { rating: v.rating, level, wr, age: c.age });
    const own = junior ? 0 : (Number(!!c.world?.title_won) + (c.world?.cups || 0)) * clamp(m, 0, 1);
    c.recent = [c.recent[1], own + (c.natTitle ? 2 : 0)];      // крок Г: титул збірної важить 2 серед «недавніх» і від хвилин не залежить (як `car.recent[1] = n_main + 2 × nat_t`)
    c.wr = wr;
    c.val = value;
    money = { income, value, wr };
  }
  c.natTitle = false;                                           // свіжий титул збірної враховано (крок Г)
  natCount(state, { wr, rung: v.rung, rating: v.rating, miss: v.miss || 0, junior });      // матчі й голи за збірну (№744): лише лічильник
  // довіра відстає від цілі
  const target = clamp(K.trust_base + K.trust_per_m * m + K.trust_per_delta * clamp(v.delta, K.trust_delta_lo, K.trust_delta_hi) + K.trust_per_fit * c.clubFit, 0, 100);
  st.trust += K.trust_pull * (target - st.trust);
  const wore = captain.wears(state);                             // крок В, хвиля 1: чи носив пов'язку цього сезону (до оцінки — вона діє з наступного)
  const priv = privileges.season(state);                         // привілеї 90+ (крок В, хвиля 1 «Привілеї»): губляться / повертаються, нові стають у чергу вибору; у симуляторі — перед пов'язкою (`season_end`)
  captain.season(state, v.rung);                                // оцінка пов'язки: після Довіри й до переходів, як у симуляторі (`privileges.season_end`)
  // кінець молодіжки: достроковий виклик (рейтинг ≥ планка основи − поле) або після 18 років — усі в основній (№858); щабель не вищий за «очікуваний» там
  let called = false;
  let prevRung = v.rung;
  if (youth) {
    const gap = v.rating - bar(state, c.age + 1);              // планка — для віку наступного сезону, як у симуляторі
    if (c.age >= B.adult.to || gap >= -c.var.call) {
      called = true;
      prevRung = Math.min(v.rung, rungFrom(gap, B.adult.cuts));
    }
  }
  // з другої команди (№563): статус у другій в основу не переноситься — щабель не вищий за «очікуваний» там, а тренер основи кличе з «планка − sec»
  const overMain = second ? v.rating - bar(state, c.age + 1) - c.off : null;
  if (second) prevRung = Math.min(v.rung, rungFrom(overMain, B.adult.cuts));
  const callUp = second && c.age + 1 <= SECOND.ages[1] && overMain >= -(c.mv.sec ?? SECOND.call);
  const br = breakthrough(state, v.rung, brightN);
  c.history.push({ season: c.seasonNo, age: c.age, team: c.team, club: state.hero.club, loan: !!c.loan, rating: v.rating, status: v.rung, mark: v.mark, delta: v.delta, bright: brightN, minutes: m,
    trust: st.trust, called, n: br ? br.n : null, breakthrough: br && br.hit ? br.gain : null, armband: wore, ...(priv.length ? { priv } : {}),
    goals: v.goals, assists: v.assists, matches: v.matches, injury: v.injury ?? null, missed: v.miss || 0, ...money,
    title_won: !junior && !!(c.world && c.world.title_won), cup_won: !junior && !!(c.world && c.world.cup_won),
    cup_country: !junior && !!(c.world && c.world.cup_country), cup_europe: !junior && !!(c.world && c.world.cup_europe) });
  c.hardBack = v.injury === 2;                                  // «Назад до команди» — після важкої травми минулого сезону
  c.low = junior || c.loan ? 0 : v.rung <= 1 ? c.low + 1 : 0;    // слабкі сезони поспіль («Резерв» чи гірше) — як у симуляторі
  c.rungs[c.age] = v.rung;
  c.prevRung = prevRung;
  c.prevDelta = second ? overMain : v.delta;
  c.stint += 1;
  if (called || second) c.team = 'adult';                        // з другої команди повертаємось у клуб; лишитись у ній можна у вікні
  c.age += 1;
  c.seasonNo += 1;
  return { called, breakthrough: br, second: second ? { callUp } : null };
}
