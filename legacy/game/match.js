// Матч із моментів (№828–834, №838, №839). Правила — як у чорновику, прийнятому 08.12 (№842), і в пробі `tools/stories_moments_sim.py`.
// Усі функції тут міняють переданий стан; копію робить `season.js`.
import { NUMBERS } from './data-numbers.js';
import { MATCH } from './data-match.js';
import { castFor, fill, OPPONENTS } from './cast.js';
import { clamp, int, next, oldest } from './rng.js';
import * as privileges from './privileges.js';

const N = NUMBERS.match;
const BASIC = ['safe', 'team', 'risk'];
export const PLAN_UA = { safe: 'обережно', team: 'командно', risk: 'ризик', free: 'вільно' };
export const POSITION = { 'НАП': 'Н', 'ЦЗ': 'З', 'БЗ': 'З', 'ЦПЗ': 'П', 'ОПО': 'П', 'ВІН': 'А', 'ДЕС': 'А' };

// Три навички героя за іменами: техніка й інтелект задає роль, третю — обраний фізичний акцент.
const SKILLS = {
  'НАП': { tech: 'Удар', int: 'Хладнокровність' },
  'ВІН': { tech: 'Дриблінг', int: 'Бачення' },
  'ДЕС': { tech: 'Дриблінг', int: 'Бачення' },
  'ОПО': { tech: 'Відбір', int: 'Бачення' },
  'ЦПЗ': { tech: 'Пас', int: 'Бачення' },
  'ЦЗ': { tech: 'Відбір', int: 'Позиціювання' },
  'БЗ': { tech: 'Відбір', int: 'Позиціювання' },
};

export function skillNames(hero) {
  const types = NUMBERS.roles[hero.role].t;
  return ['sk1', 'sk2', 'sk3'].map((slot) => (types[slot] === 'phys' ? hero.accent : SKILLS[hero.role][types[slot]]));
}

export const curve = (x) => (x - 50) / 2 + (x >= 90 ? 16 : x >= 75 ? 8 : x >= 60 ? 3 : 0);

function skillFor(hero, stats, sit) {
  const names = skillNames(hero);
  const values = [stats.sk1, stats.sk2, stats.sk3];
  const mean = (values[0] + values[1] + values[2]) / 3;
  if (sit.pressure) return { value: mean, own: false };
  const i = names.indexOf(sit.skill);
  return i >= 0 ? { value: values[i], own: true } : { value: mean - N.unowned, own: false };
}

// Шанс кнопки й чим вона може скінчитись. `bonus` — поправка привілеїв («Майстер моменту» +10 пунктів фірмовому варіанту, «Везіння» +5 усім кнопкам, №748, №749; частка 0–1, `privileges.momentBonus`),
// стеля 95 %; гарантовані кнопки (`p = 1`) і удар партнера не чіпаються. «Очікуване» (`expected`) її не враховує: удача привілею піднімає оцінку матчу, а не очікування.
export function option(hero, stats, sit, kind, last, bonus = 0) {
  const key = kind.startsWith('skill') ? 'skill' : kind;
  const lift = (p) => (bonus ? Math.min(privileges.momentTop, p + bonus) : p);
  const res = sit.outs[key];
  // №852: у моменті без «напевно» «обережно» вдається у 4 випадках із 5, без поправок на останній момент і тиск.
  if (res === 'надійно') return key === 'safe' && sit.nosure ? { p: lift(N.safe_chance), ok: 'надійно', bad: sit.nosure } : { p: 1, ok: 'надійно', bad: 'надійно' };
  if (res === "партнер б'є") return { p: 1, ok: 'партнер', bad: 'партнер' };
  const skill = skillFor(hero, stats, sit).value;
  const extra = (last && stats.fit >= 75 ? N.late : 0) - (sit.pressure && stats.ment < 60 ? N.pressure : 0);
  const [base, x] = key === 'safe' ? [100, 50] : key === 'team' ? [N.base.team, stats.rel] : key === 'risk' ? [N.base.risk, skill]
    : key === 'self' ? [N.base.self, stats.ment] : [N.base.skill, skill];
  const [ok, bad] = res.split('/');
  return { p: lift(clamp((base + curve(x) + extra) / 100, 0.05, 0.95)), ok, bad };
}

// Четверта кнопка: фірмова навичка 75 / 90 або «взяти на себе» під тиском; закрита видна сірою (№747).
export function fourth(hero, stats, sit) {
  if (sit.pressure) return stats.ment >= 75 ? { kind: 'self' } : { locked: 'Потрібно: Ментальність 75' };
  const { value, own } = skillFor(hero, stats, sit);
  if (!own) return null;
  return value >= 90 ? { kind: 'skill90' } : value >= 75 ? { kind: 'skill75' } : { locked: `Потрібно: ${sit.skill} 75` };
}

// Який це стиль гри — для настанови тренера (формат матчів §4). Гравцеві не показується.
export function style(pos, sit, kind) {
  if (BASIC.includes(kind)) return kind;
  if (kind === 'self') return 'risk';
  if (pos === 'Н') return sit.skill === 'Сила' ? 'team' : 'risk';
  if (pos === 'А') return sit.skill === 'Бачення' ? 'team' : 'risk';
  if (pos === 'П') return ['Пас', 'Бачення', 'Витривалість'].includes(sit.skill) ? 'team' : 'risk';
  return sit.skill === 'Відбір' || sit.skill === 'Гра головою' ? 'risk' : 'safe';
}

const hasGoal = (sit) => Object.values(sit.outs).some((r) => r.startsWith('гол/'));

// Ситуації матчу: спершу небачені; гольових для героя — не більш як дві, зрідка три (№838). Якщо без гола писати ще нема чим, беремо гольові.
function pickSituations(state, pos, n, big) {
  const grown = state.career.age >= MATCH.adult_age;      // №902: нові ситуації (`adult`) показуються лише з 22 років
  const mine = MATCH.situations.filter((s) => s.pos === pos && (grown || !s.adult));
  if (!mine.length) throw new Error(`ситуацій для позиції ${pos} ще нема`);
  const seen = state.memory.situations;
  const picked = [];
  const taken = new Set();                                 // 13.12: з кожної групи («склад на полі», «погода») — не більше одного моменту за матч
  const open = (s) => !s.group || !taken.has(s.group);
  const take = (s) => { if (s.group) taken.add(s.group); return s; };
  let left = N.goal_moments + (next(state) < N.third ? 1 : 0);
  let hard = null;
  if (big) {
    hard = take(oldest(state, mine.filter((s) => s.pressure), seen, (s) => s.id));
    if (hasGoal(hard)) left -= 1;
  }
  // №852: у звичайному матчі рівно один момент без «напевно»; у великому це момент під тиском, а звичайні — з «напевно».
  const usual = mine.filter((s) => !s.pressure);
  const marked = usual.filter((s) => s.nosure);
  const sure = marked.length ? usual.filter((s) => !s.nosure) : usual;
  const mark = marked.length && !big ? take(oldest(state, marked.filter(open), seen, (s) => s.id)) : null;
  if (mark && hasGoal(mark)) left -= 1;
  while (picked.length < n - (big ? 1 : 0) - (mark ? 1 : 0)) {
    const free = sure.filter((s) => !picked.includes(s) && open(s));
    const quiet = free.filter((s) => !hasGoal(s));
    const sit = oldest(state, left > 0 || !quiet.length ? free : quiet, seen, (s) => s.id);
    if (hasGoal(sit)) left -= 1;
    picked.push(take(sit));
  }
  if (mark) picked.splice(int(state, picked.length + 1), 0, mark); // у який із моментів — навмання
  if (hard) picked.push(hard); // момент під тиском — останнім
  return picked.map((s) => s.id);
}

const sitById = new Map(MATCH.situations.map((s) => [s.id, s]));

function line(state, shelf) {
  const list = MATCH.shelves[shelf];
  if (!list) throw new Error(`нема полиці «${shelf}»`);
  return fill(oldest(state, list, state.memory.lines, (x) => x), castFor(state.hero));
}

export function start(state, big) {
  const pos = POSITION[state.hero.role];
  const stats = state.stats;
  const n = stats.trust >= N.fourth_trust ? 4 : 3;
  const sits = pickSituations(state, pos, n, big);
  const plan = stats.trust >= N.free_trust && next(state) < N.free_share ? 'free' : ['safe', 'risk', 'team'][int(state, 3)];
  const spans = n === 4 ? [[5, 20], [27, 45], [53, 72], [78, 90]] : [[8, 30], [40, 68], [75, 90]];
  state.match = {
    pos, big, sits, plan, n, i: 0, us: 0, them: 0, good: 0, bad: 0, got: 0, exp: 0, vari: 0, followed: 0, missed: 0,
    goals: 0, assists: 0, saves: 0, view: null,
    opponent: OPPONENTS[int(state, OPPONENTS.length)],           // «Чужий серед своїх» (3.7): цього разу суперник — колишній клуб
    minutes: spans.map(([a, b]) => a + int(state, b - a + 1)),
  };
  if (state.season.card === '3.7' && state.hero.prev) state.match.opponent = state.hero.prev;
  state.match.instruction = line(state, `настанова · ${PLAN_UA[plan]}`);
  return state.match;
}

function seconds(texts) {
  const [lo, hi] = NUMBERS.timer.moment;
  const size = texts.join('').length; // довші кнопки — більше часу (№467); межі 🔢, уточнить проба
  return Math.round(clamp(lo + ((size - 150) / 100) * (hi - lo), lo, hi));
}

// Показати черговий момент: тексти обираються один раз і лежать у стані.
export function moment(state) {
  const m = state.match;
  if (m.view) return m.view;
  const sit = sitById.get(m.sits[m.i]);
  const cast = castFor(state.hero);
  const minute = m.minutes[m.i];
  const score = m.us > m.them ? 'ведете' : m.us === m.them ? 'рівно' : 'програєте';
  const phase = minute <= 30 ? 'початок' : minute <= 70 ? 'середина' : 'кінцівка';
  const intro = line(state, m.big ? `вступ · ${m.big}` : `вступ · ${phase} · ${score}`);
  const opening = fill(oldest(state, sit.open, state.memory.lines, (x) => x), cast);
  const extra = fourth(state.hero, state.stats, sit);
  const kinds = extra && extra.kind ? [...BASIC, extra.kind] : BASIC;
  const options = kinds.map((kind) => {
    const o = option(state.hero, state.stats, sit, kind, m.i === m.n - 1, privileges.momentBonus(state, kind));
    const partner = o.ok === 'партнер'; // удар партнера з пенальті: шанс його гола показуємо чесно
    return { kind, text: fill(sit.btn[kind].text, cast), hint: fill(sit.btn[kind].hint, cast), chance: partner ? N.partner : o.p, sure: !partner && o.p === 1 };
  });
  m.view = {
    id: sit.id, number: m.i + 1, total: m.n, minute, intro, opening, options,
    locked: extra && extra.locked ? extra.locked : null,
    seconds: seconds(options.flatMap((o) => [o.text, o.hint])),
  };
  return m.view;
}

function awayGoal(state) {
  const x = next(state);
  const who = x < N.away_us ? 'наші забили' : x < N.away_us + N.away_them ? 'пропустили' : null;
  if (!who) return null;
  if (who === 'наші забили') state.match.us += 1;
  else state.match.them += 1;
  return { ours: who === 'наші забили', text: line(state, `між моментами · ${who}`) };
}

function close(state, result) {
  const m = state.match;
  result.last = m.i === m.n - 1;
  result.away = result.last ? null : awayGoal(state);
  result.score = [m.us, m.them];
  m.view = null;
  m.i += 1;
  return result;
}

// Вага рахунку (№853): скільки варті результати, коли команда веде / програє, і в останньому моменті (де відхилення сильніші).
// `sc`: +1 веде, 0 рівно, −1 програє — на початку моменту. «Невдало» й удар партнера рахунок не міняє. Те саме рахує `val` у `stories_moments_sim.py`.
export function val(res, sc, last) {
  const base = N.value[res];
  const W = N.score;
  if (!W || !sc || res === 'невдало' || res === 'партнер') return base;
  const w = sc > 0 ? W.lead : W.trail;
  const adj = res === 'надійно' ? base + w.safe : res === 'пропустили' ? base * w.lose : base * w.win;
  return base + (adj - base) * (last ? W.late : 1);
}

const standing = (m) => Math.sign(m.us - m.them);

// Чого варті три основні кнопки цьому героєві в цій ситуації — з цим порівнюється зігране (№839); з урахуванням рахунку (№853).
export function expected(hero, stats, sit, last, sc = 0) {
  const three = BASIC.map((kind) => {
    const o = option(hero, stats, sit, kind, last);
    const a = val(o.ok, sc, last);
    const b = val(o.bad, sc, last);
    const mean = o.p * a + (1 - o.p) * b;
    return { mean, vari: o.p * (a - mean) ** 2 + (1 - o.p) * (b - mean) ** 2 };
  });
  const mean = three.reduce((s, t) => s + t.mean, 0) / 3;
  return { mean, vari: three.reduce((s, t) => s + t.vari + (t.mean - mean) ** 2, 0) / 3 };
}

export function play(state, kind) {
  const m = state.match;
  const view = moment(state);
  if (!view.options.some((o) => o.kind === kind)) throw new Error(`кнопки ${kind} у цьому моменті нема`);
  const sit = sitById.get(m.sits[m.i]);
  const last = m.i === m.n - 1;
  const o = option(state.hero, state.stats, sit, kind, last, privileges.momentBonus(state, kind));
  const button = sit.btn[kind];
  const won = next(state) < o.p;
  const res = won ? o.ok : o.bad;
  const penalty = o.ok === 'партнер';
  const scored = penalty && next(state) < N.partner;
  const text = penalty ? (scored ? button.win : button.lose) : won ? button.win : button.lose;

  m.followed += style(m.pos, sit, kind) === m.plan ? 1 : 0;
  const bad = tally(state, sit, res, scored, last, standing(m)); // рахунок — на початку моменту, до цього результату

  let shelf = m.big && res !== 'надійно' ? `відгук · ${m.big} · ${bad ? 'погано' : 'добре'}` : `відгук · ${res}`;
  if (penalty) shelf = scored ? 'між моментами · наші забили' : 'відгук · невдало';
  return close(state, { res, penalty, scored, text: fill(text, castFor(state.hero)), reaction: line(state, shelf) });
}

// Зараховує результат моменту в матч: рахунок, голи героя, оцінка «проти очікуваного». Каже, чи це невдача.
function tally(state, sit, res, scored, last, sc) {
  const m = state.match;
  const e = expected(state.hero, state.stats, sit, last, sc);
  m.got += val(res, sc, last);
  m.exp += e.mean;
  m.vari += e.vari;
  if (res === 'гол' || res === 'асист' || scored) m.us += 1;
  if (res === 'пропустили') m.them += 1;
  m.goals += res === 'гол' ? 1 : 0;
  m.assists += res === 'асист' ? 1 : 0;
  m.saves += res === 'порятунок' ? 1 : 0;
  const good = ['гол', 'асист', 'порятунок'].includes(res);
  const bad = res === 'невдало' || res === 'пропустили';
  m.good += good ? 1 : 0;
  m.bad += bad ? 1 : 0;
  return bad;
}

// Не встиг (№467, №482): момент згаяно — без ризику й без виграшу, з ціною в Довірі; оцінку сезону знижує `season.js`.
// У моменті без «напевно» це ще й провал (№852): інакше пропуск таймера став би новим «напевно».
export function miss(state) {
  const m = state.match;
  moment(state);
  const sit = sitById.get(m.sits[m.i]);
  const last = m.i === m.n - 1;
  m.missed += 1;
  state.stats.trust = clamp(state.stats.trust + N.miss_trust, 0, 100);
  if (!sit.nosure) return close(state, { res: null, missed: true });
  tally(state, sit, sit.nosure, false, last, standing(m));
  const shelf = m.big ? `відгук · ${m.big} · погано` : `відгук · ${sit.nosure}`;
  return close(state, { res: sit.nosure, missed: true, text: fill(sit.miss, castFor(state.hero)), reaction: line(state, shelf) });
}

// Що тренер робить із Довірою після матчу — рівно як `coach_match` у симуляторі (№136, №303–306, №328; числа 🔢 у `NUMBERS.coach`):
// збіг (≥ 2 з 3, при 4 — ≥ 3 моментів у стилі настанови) — плюс; жодного в стилі: вдалий матч — не карається (від 60 ще й плюс),
// інакше мінус із сходинками (до 45 суворо, 60–74 вдвічі м'якше, від 75 — лише «я ж казав»), поганий матч — мінус удвічі («я ж казав»).
// `up` / `down` — оцінка матчу для сезону вища / нижча за звичну (№839); середина (1 момент у стилі) — нічого.
export function coachChange(trust, plan, followed, n, up, down) {
  const C = NUMBERS.coach;
  if (plan === 'free') return { kind: 'free', d: 0 };
  if (followed >= (n === 3 ? 2 : 3)) return { kind: 'match', d: C.match };
  if (followed > 0) return { kind: 'mid', d: 0 };
  if (up) return { kind: 'own', d: trust >= C.own_trust ? C.own : 0 };
  if (trust >= N.free_trust) return down ? { kind: 'told', d: C.miss } : { kind: 'miss', d: 0 };
  const scale = trust < C.strict_trust ? C.strict : trust < C.own_trust ? C.base : C.soft;
  return down ? { kind: 'told', d: C.miss * scale * C.told } : { kind: 'miss', d: C.miss * scale };
}

function verdictOf(m, coach, season) {
  switch (coach.kind) {
    case 'free': return m.good > m.bad ? 'задоволений' : 'стримано';
    case 'match': return m.good >= m.bad ? 'задоволений' : 'стримано';
    case 'mid': return season > 0 ? 'по-своєму й вийшло' : 'стримано'; // тренер прощає одну відхилену сцену (№304)
    case 'own': return 'по-своєму й вийшло';
    case 'told': return 'я ж казав';
    default: return coach.d < 0 ? 'незадоволений' : 'стримано';
  }
}

export function finish(state) {
  const m = state.match;
  if (m.i < m.n) throw new Error('матч ще не дограно');
  const result = m.us > m.them ? 'перемога' : m.us === m.them ? 'нічия' : 'поразка';
  const form = m.good >= 2 && m.bad <= 1 ? 'яскраво' : m.bad > m.good ? 'невдало' : 'рівно';
  const z = m.vari > 0 ? (m.got - m.exp) / Math.sqrt(m.vari) : 0;
  const season = z >= N.z_hi ? 1 : z <= N.z_lo ? -1 : 0;
  const coach = coachChange(state.stats.trust, m.plan, m.followed, m.n, season > 0, season < 0);
  state.stats.trust = clamp(state.stats.trust + coach.d, 0, 100);
  return {
    result, form, score: [m.us, m.them], opponent: m.opponent, big: m.big,
    whistle: line(state, `свисток · ${result} · ${form}`),
    verdict: line(state, `вердикт тренера · ${verdictOf(m, coach, season)}`),
    coach: coach.d,
    season,
    goals: m.goals, assists: m.assists, saves: m.saves, missed: m.missed, moments: m.n,
  };
}
