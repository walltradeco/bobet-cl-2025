// Збірна героя: турнір після сезону (крок Г, Богдан 12.12; `bobet/docs/STORIES-крок-Г-збірна-12.12.md`).
// Турнір іде ПІСЛЯ останнього (5-го) матчу сезону, коли сезон уже зіграно, і ПЕРЕД підсумком сезону: тоді статус «у світі» й оцінка відомі точно (як у симуляторі, `status_awards.national_team`).
// Усі випадкові числа беруться з окремих потоків зерна кар'єри (`fork`), а не з головного (`state.rng`): турнір не зсуває удачу сезону.
// Числа нижче — рішення Богдана 12.12 (база титулу 5 %, Україна без титулу зі стелею «півфінал») і ПЛЕЙСХОЛДЕРИ, помічені [П]: їх треба підігнати окремим виміром у симуляторі (док §1в, §10).
import { NUMBERS } from './data-numbers.js';
import { clamp, fork } from './rng.js';
import { countryOf } from './countries.js';
import { cardById, fits } from './cards.js';

export const NAT = NUMBERS.nat;                  // числа збірної — з `tools/stories_game_build.py` (`nat_numbers`): база титулу сильних 5 % (Богдан 12.12), шанс півфіналу України та інші [П]

// Вік героя → турнір (кар'єра стартує 2026 у 17 років): Євро-2028 (19), ЧС-2030 (21), Євро-2032 (23), ЧС-2034 (25).
export const TOUR_AGES = { 19: 'euro', 21: 'wc', 23: 'euro', 25: 'wc' };

// Назви турніру у відмінках для текстів ({cup.gen}, {cup.acc}, {cup.loc}) і «титул» ({title}).
const CUPS = {
  wc: { '': 'чемпіонат світу', gen: 'чемпіонату світу', acc: 'чемпіонат світу', loc: 'чемпіонаті світу' },
  euro: { '': 'Євро', gen: 'Євро', acc: 'Євро', loc: 'Євро' },
  copa: { '': 'Копа Америка', gen: 'Копа Америка', acc: 'Копа Америка', loc: 'Копа Америка' },
};
export const TITLES = { wc: 'Чемпіон світу', euro: 'Чемпіон Європи', copa: 'Володар Копа Америка' };      // заголовок екрана «Підсумок турніру» (виграли): з великої літери

// Що кому підставляти в тексти карток турніру.
export function cast(state) {
  const out = {};
  const country = countryOf(state.hero.country);
  if (country) out.country = { '': country.id, gen: country.gen };
  const t = state.season.nat;
  if (t && t.kind) {
    out.cup = CUPS[t.kind];
    out.title = { '': TITLES[t.kind] };
  }
  return out;
}

// Чи «викликаний» у збірну за віком не дивлячись: статус «у світі» й щабель у клубі (один рядок і для турніру, і для лічильника матчів).
export const isCalled = (country, wr, rung) => wr >= (country.strong ? NAT.wr_min.strong : NAT.wr_min.ukr) && rung >= NAT.rung_min;

// Що з цього сезону відомо до турніру: `wr` (статус «у світі»), `rung` (щабель у клубі), `rating`, `out` (сезон повністю пропущено через травму: збірної нема, №605).
export function tournament(state, { wr, rung, rating, out }) {
  const c = state.career;
  c.nat ??= { calls: 0, wins: [], tours: [], games: { matches: 0, goals: 0, seasons: [] } };                // збереження до кроку «Збірна»
  const country = countryOf(state.hero.country);
  let kind = TOUR_AGES[c.age];
  if (!country || !kind || c.team !== 'adult') return null;                         // не рік турніру, країни нема чи герой не в основі клубу — турніру нема
  if (!isCalled(country, wr, rung)) return { called: false, wr, rung };
  const copa = kind === 'euro' && NAT.copa[country.id] !== undefined;
  if (copa) kind = 'copa';
  if (out) return { called: false, injured: true, kind, wr, rung };                           // підходить за віком і статусом, але сезон пропущено: «Збір без тебе»
  const rng = fork(c.seed, `nat|${c.seasonNo}`);
  const bonus = clamp(rating - NAT.rating_from, 0, NAT.rating_cap) * NAT.rating_k;
  const base = copa ? NAT.copa[country.id] : NAT.strong * (kind === 'wc' ? 1 : NAT.euro_k);
  const win = country.strong && rng() < base + bonus;                               // Україна титулу не має (Богдан 12.12: стеля — півфінал)
  let stage = null;                                                                 // 0 група · 1 плей-оф · 2 півфінал (чи фінал без титулу, лише в сильних)
  if (!win) {
    const u = rng();
    if (country.strong) stage = u < NAT.stage.strong[0] ? 0 : u < NAT.stage.strong[0] + NAT.stage.strong[1] ? 1 : 2;
    else stage = rng() < NAT.ukr_semi ? 2 : u < NAT.stage.ukr[0] ? 0 : 1;
  }
  return { called: true, kind, win, stage, first: c.nat.calls === 0, wr, rung };
}

// Записати результат в кар'єру (ачівки, лічильники) і в «недавні трофеї» світу (титул збірної важить 2, як у симуляторі: `car.recent[1] = n_main + 2 × nat_t`).
export function apply(state, t) {
  const c = state.career;
  if (!t.called) return;
  c.nat.calls += 1;
  c.nat.tours.push({ age: c.age, kind: t.kind, win: t.win, stage: t.stage });
  if (t.win) {
    c.nat.wins.push(t.kind);
    c.natTitle = true;
  }
}

// Матчі й голи за збірну в сезони БЕЗ турніру (№744, №762): викликаному гра сама додає матчі й голи; лише лічильник, ні на що не впливає. Числа — `natcount` симулятора (`tools/stories_cfg_m5.py`), позиція — з ролі.
const COUNT = { ...NAT.count, league: NUMBERS.bridge.minutes.matches };
const POS = { 'НАП': 'ST', 'ВІН': 'ATK', 'ДЕС': 'ATK', 'ОПО': 'MF', 'ЦПЗ': 'MF' };      // решта ролей (захисники) — DF
export function count(state, { wr, rung, rating, miss, junior }) {
  const c = state.career;
  const country = countryOf(state.hero.country);
  if (!country || junior || c.age < 19 || TOUR_AGES[c.age] || !isCalled(country, wr, rung)) return;
  c.nat ??= { calls: 0, wins: [], tours: [], games: { matches: 0, goals: 0, seasons: [] } };
  c.nat.games ??= { matches: 0, goals: 0, seasons: [] };
  const k = fork(c.seed, 'natk');                                                  // свої на кар'єру коефіцієнти матчів і голів (±pm %), як `natc_m`, `natc_g`
  const km = 1 + ((k() * 2 - 1) * COUNT.pm) / 100;
  const kg = 1 + ((k() * 2 - 1) * COUNT.pm) / 100;
  const R = fork(c.seed, `natcount|${c.seasonNo}`);
  const share = clamp(COUNT.share + (rating - COUNT.share_at) * COUNT.share_k, COUNT.share_min, 1);
  const m = Math.max(0, Math.round((COUNT.matches * share + (R() * 2 - 1) * COUNT.noise) * km * (1 - miss / COUNT.league)));
  const rate = clamp(COUNT.goals[POS[state.hero.role] || 'DF'] * Math.max(COUNT.goal_min, 1 + (rating - COUNT.goal_at) * COUNT.goal_k) * kg, 0, 1);
  let g = 0;
  for (let i = 0; i < m; i++) if (R() < rate) g += 1;
  c.nat.games.matches += m;
  c.nat.games.goals += g;
  c.nat.games.seasons.push([c.age, m, g]);
}

// Ланцюжок карток турніру: виклик → збір → матч → (вирішальна гра, якщо дійшли до плей-оф) → кінець (золото чи вильот) → підсумок. `S` — факти для умов карток.
const SCENES = {
  gather: ['2.10', '15.5'],
  match: ['6.7', '13.1', '6.8', '15.6', 'T.phone'],
  decisive: ['13.2', '15.8', '10.10', 'T.kick'],
  lost: ['6.9', '15.7'],
};
export function queue(state, t, S) {
  if (t.injured) return ['T.out'];
  if (!t.called) return [];
  const rng = fork(state.career.seed, `natq|${state.career.seasonNo}`);
  const pick = (ids) => {
    const ok = ids.filter((id) => fits(state, cardById.get(id), S));
    if (!ok.length) return null;
    const fresh = ok.filter((id) => !(id in state.memory.cards));
    const seen = state.memory.cards;
    const list = fresh.length ? fresh : [ok.reduce((a, id) => (seen[id] < seen[a] ? id : a), ok[0])];      // небачені першими, далі найдавніша
    return list[Math.floor(rng() * list.length)];
  };
  const out = [t.first ? 'T.call1' : 'T.call2', pick(SCENES.gather), pick(SCENES.match)];
  if (t.win || t.stage >= 1) out.push(pick(SCENES.decisive));
  if (t.win) out.push('T.gold', 'T.win');
  else {
    out.push(pick(SCENES.lost));
    out.push(t.stage === 0 ? 'T.group' : t.stage === 1 ? 'T.playoff' : state.hero.country === 'Україна' ? 'T.ukr' : 'T.close');
  }
  return out.filter(Boolean);
}

// Рядок про збірну в «Підсумку сезону» (пакет 6, §6.14; тексти затверджено Богданом 14.12; без чисел, лише в рік турніру).
export function reportLine(state) {
  const t = state.season.nat;
  const country = countryOf(state.hero.country);
  if (!t || !country || !(t.called || t.injured)) return null;
  const cup = CUPS[t.kind];
  if (t.injured) return `Травма не дозволила тобі поїхати зі збірною ${country.gen} на ${cup.acc}.`;
  if (t.win) return `Збірна ${country.gen} виграла ${cup.acc}.`;
  if (t.stage === 0) return `Збірна ${country.gen} не вийшла з групи ${cup.gen}.`;
  if (t.stage === 1) return `Збірна ${country.gen} вилетіла у плей-оф ${cup.gen}.`;
  return country.strong ? `Збірна ${country.gen} дійшла до вирішальних матчів ${cup.gen}, але без титулу.` : `Збірна ${country.gen} дійшла до півфіналу ${cup.gen}. Для неї це велика рідкість.`;
}
