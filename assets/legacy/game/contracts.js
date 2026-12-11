// Контракти й гроші (Choice, пробна версія): дорослий контракт на 3 сезони, зарплата «рівень клубу × у світі», торг трьома вимогами, трансферна вартість, реклама й
// заробіток. Правила й числа — `tools/stories_core/contracts.py` (№660–672, №698–705, №753–754), статус «у світі» — `status_awards.world_rank`, реклама — `money_fame.sponsors`;
// числа — `data-numbers.js` (`money`). Куди переходити й коли відкривається торг — `transfers.js`. Гроші — млн € на рік. Вигляду тут нема; звіряє `tools/stories_game_check.py` (п. 11).
import { NUMBERS } from './data-numbers.js';
import { clamp, fork, next } from './rng.js';

const M = NUMBERS.money;
const K = NUMBERS.bridge.carry;
export const TERM = M.term;                                         // №667: контракт на 3 сезони

// Свої числа КОЖНОЇ кар'єри (№568): окремі потоки зі зерна — головний не зсувається. Порядок кидків у потоці — сталий.
export function variance(seed) {
  const u = fork(seed, 'money');
  const sh = (pm) => Math.floor(u() * (2 * pm + 1)) - pm;
  const D = M.deal;
  const up = [0, (D.up[0] + sh(D.up_pm[0])) / 100, (D.up[1] + sh(D.up_pm[1])) / 100];        // №663: надбавка до зарплати
  const trust = [0, D.trust[0] + sh(D.trust_pm), D.trust[1] + sh(D.trust_pm)];                // №663: мінус Довіри за вимогу
  const own = {
    up, trust,
    refuse: (D.refuse + sh(D.refuse_pm)) / 100,                                              // №663: відмова на високу вимогу
    ask: D.ask + sh(D.ask_pm),                                                               // №701: «Просити трансфер»
    plus: (D.plus + sh(D.plus_pm)) / 100,                                                    // №675, №689: добавка до шансу запрошення
    pull: (M.pull.pts + sh(M.pull.pm)) / 100,                                                // №679: топ-клуб за дорогого гравця
    invite: (M.invite.p + sh(M.invite.pm)) / 100,                                            // №659: запрошення під кінець контракту
    res: (M.renew.res + sh(M.renew.res_pm)) / 100,                                           // №754: «Резерв» не подовжують
    youth: (M.youth.cap + sh(M.youth.cap_pm)) / 100,                                         // №606: частка грошей у молодіжці й другій команді
    fame: (M.youth.fame + sh(M.youth.fame_pm)) / 100,                                        // №606: частка слави там
  };
  const a = Math.max(u(), 1e-12);
  const b = u();
  own.floor = M.world.floor + M.world.floor_sd * Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);      // поріг «Світового»
  return own;
}

// Статус гравця «у світі» (0…5): рейтинг + рівень клубу + оцінка сезону + недавні трофеї. Від нього залежить стовпець таблиці зарплат і реклама.
export function worldRank(state, { rating, mark, level, junior }) {
  const c = state.career;
  const W = M.world;
  const fame = Math.max(0, (state.stats.pop - K.p0) / K.kp) + Math.max(0, (state.stats.rep - K.r0) / K.kr);
  const est = rating + 3 * (level - 2) + 8 * ((mark ?? 6) - 6.9) + 4 * c.recent.reduce((a, x) => a + x, 0);
  let wr = W.cuts.filter((x) => est >= x).length;
  if (rating < c.money.floor + (c.age <= 21 ? W.floor_young : 0) - Math.min(W.fame_max, W.fame_k * fame)) wr = Math.min(wr, 4);
  return junior ? Math.min(wr, W.youth_max) : wr;
}

// Таблиця «рівень клубу × у світі» (млн € на рік): задана для опорного рейтингу, кожен пункт — ± `per_pt` % (№660, №669).
export const tableSal = (level, wr, rating) => M.pay.table[level][wr] * (1 + M.pay.per_pt / 100) ** (rating - (M.pay.anchor[wr] ?? M.pay.anchor_rest));
const spread = (state, tag, pm) => 1 + (pm / 100) * (2 * fork(state.career.seed, `${tag}|${state.career.seasonNo}`)() - 1);

// Пропозиція клубу — таблиця × свій розкид ±10 % (№572): за сезоном і клубом, тож повторно відкрита розмова показує ту саму суму.
export const offerSal = (state, club, level, rating) => tableSal(level, state.career.wr, rating) * spread(state, `sal|${club}`, M.pay.pm);

// Реклама сезону: статус «у світі» × слава × Популярність (№705).
export function sponsors(state, wr) {
  const { pop, rep } = state.stats;
  const S = M.spon;
  const fame = Math.max(0, (pop - K.p0) / K.kp) + Math.max(0, (rep - K.r0) / K.kr);
  const soc = pop >= S.at[1] ? S.pop[1] : pop >= S.at[0] ? S.pop[0] : 1;
  return S.table[wr] * S.k * (1 + S.fame_k * fame) * soc;
}

// Заробіток сезону: зарплата (за контрактом; нема його — за таблицею, щосезону заново) + реклама; у молодіжці й другій команді — лише частка (№606, №668).
// В оренді платить контракт клубу-власника (№703).
export function seasonIncome(state, { rating, wr, level, junior, levels }) {
  const c = state.career;
  const club = c.loan ? c.loan.club : state.hero.club;
  const mine = Boolean(c.con) && c.con.club === club;
  const sal = mine ? c.con.sal : tableSal(c.loan ? levels[club] : level, wr, rating) * spread(state, 'pay', M.pay.pm);
  const ad = sponsors(state, wr) * spread(state, 'ad', M.pay.ad_pm);
  const share = junior ? c.money.youth : 1;
  return { sal, ad, share, mine, total: (sal + ad) * share };
}

export function baseValue(points, rating) {                          // між опорними точками — пряма, за краями — крайня ціна
  if (rating <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [r0, v0] = points[i - 1];
    const [r1, v1] = points[i];
    if (rating <= r1) return v0 + ((v1 - v0) * (rating - r0)) / (r1 - r0);
  }
  return points[points.length - 1][1];
}

// Трансферна вартість сезону: рейтинг × вік, + топ-клуб, + «Світовий», ±10 % щосезону (№670–672).
export function seasonValue(state, { rating, level, wr, age }) {
  const V = M.value;
  let v = baseValue(V.base, rating) * V.age.find(([upto]) => age <= upto)[1];
  if (level === 5) v *= 1 + V.top / 100;
  if (wr === 5) v *= 1 + V.world / 100;
  return v * spread(state, 'val', V.pm);
}

// ---------------- контракт
export const due = (state, age) => Boolean(state.career.con) && age - state.career.con.since >= TERM;        // №667, №699: 3 сезони від останнього контракту
export const endsWithOwn = (state) => due(state, state.career.age) && state.career.con.club === state.hero.club;

// Чи потрібна розмова зі своїм клубом перед сезоном: перший дорослий контракт ('first') чи подовження ('renew'). В оренді й у другій команді розмови нема.
export function need(state) {
  const c = state.career;
  if (c.team !== 'adult' || c.loan) return null;
  if (!c.con || c.con.club !== state.hero.club) return 'first';
  return due(state, c.age) ? 'renew' : null;
}

// Скільки сезонів контракту лишилось, разом із наступним (0 — скінчився чи нема).
export const left = (state, club) => (state.career.con && state.career.con.club === club ? Math.max(0, state.career.con.since + TERM - state.career.age) : 0);

export function sign(state, club, base, up) {                       // №668: сума не міняється до нового контракту
  state.career.con = { club, sal: base * (1 + up), since: state.career.age };
}

// Шанс відмови на ВИСОКУ вимогу (№662, №702); топ-клуб дорогому герою відмовляє рідше (№679). Помірній не відмовляють ніколи.
export function refuseChance(state, level) {
  const c = state.career;
  const p = c.money.refuse - (level === 5 && c.val >= M.pull.at ? c.money.pull : 0);
  return Math.max(0, p);
}

// Вимога: 0 — не просити · 1 — помірно · 2 — високо. → чи відмовили, надбавка часткою, мінус Довіри.
export function negotiate(state, level, demand) {
  if (!demand) return { refused: false, up: 0, pen: 0 };
  const m = state.career.money;
  const refused = demand === 2 && next(state) < refuseChance(state, level);
  return { refused, up: m.up[demand], pen: m.trust[demand] };
}

// Чи подовжує клуб старий контракт (№753–754): «Поза планами» — ніколи, «Резерв» — зі своїм шансом, решта — завжди.
export function renews(state, status) {
  if (status >= 2) return true;
  const p = status <= 0 ? M.renew.out / 100 : state.career.money.res;
  return !(p >= 1 || next(state) < p);
}

export const penalty = (state, pen) => { if (pen) state.stats.trust = clamp(state.stats.trust - pen, 0, 100); };
