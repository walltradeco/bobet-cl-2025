// Матч із моментів (№828–834, №838, №839). Правила — як у чорновику, прийнятому 08.12 (№842), і в пробі `tools/stories_moments_sim.py`.
// Усі функції тут міняють переданий стан; копію робить `season.js`.
import { NUMBERS } from './data-numbers.js';
import { MATCH } from './data-match.js';
import { castFor, fill, OPPONENTS } from './cast.js';
import { clamp, int, next, oldest } from './rng.js';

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

// Шанс кнопки й чим вона може скінчитись.
export function option(hero, stats, sit, kind, last) {
  const key = kind.startsWith('skill') ? 'skill' : kind;
  const res = sit.outs[key];
  if (res === 'надійно') return { p: 1, ok: 'надійно', bad: 'надійно' };
  if (res === "партнер б'є") return { p: 1, ok: 'партнер', bad: 'партнер' };
  const skill = skillFor(hero, stats, sit).value;
  const extra = (last && stats.fit >= 75 ? N.late : 0) - (sit.pressure && stats.ment < 60 ? N.pressure : 0);
  const [base, x] = key === 'safe' ? [100, 50] : key === 'team' ? [N.base.team, stats.rel] : key === 'risk' ? [N.base.risk, skill]
    : key === 'self' ? [N.base.self, stats.ment] : [N.base.skill, skill];
  const [ok, bad] = res.split('/');
  return { p: clamp((base + curve(x) + extra) / 100, 0.05, 0.95), ok, bad };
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
  const mine = MATCH.situations.filter((s) => s.pos === pos);
  if (!mine.length) throw new Error(`ситуацій для позиції ${pos} ще нема`);
  const seen = state.memory.situations;
  const picked = [];
  let left = N.goal_moments + (next(state) < N.third ? 1 : 0);
  let hard = null;
  if (big) {
    hard = oldest(state, mine.filter((s) => s.pressure), seen, (s) => s.id);
    if (hasGoal(hard)) left -= 1;
  }
  const usual = mine.filter((s) => !s.pressure);
  while (picked.length < n - (big ? 1 : 0)) {
    const free = usual.filter((s) => !picked.includes(s));
    const quiet = free.filter((s) => !hasGoal(s));
    const sit = oldest(state, left > 0 || !quiet.length ? free : quiet, seen, (s) => s.id);
    if (hasGoal(sit)) left -= 1;
    picked.push(sit);
  }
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
    opponent: OPPONENTS[int(state, OPPONENTS.length)],
    minutes: spans.map(([a, b]) => a + int(state, b - a + 1)),
  };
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
    const o = option(state.hero, state.stats, sit, kind, m.i === m.n - 1);
    return { kind, text: fill(sit.btn[kind].text, cast), hint: fill(sit.btn[kind].hint, cast), chance: o.p, sure: o.p === 1 };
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

// Чого варті три основні кнопки цьому героєві в цій ситуації — з цим порівнюється зігране (№839).
function expected(hero, stats, sit, last) {
  const three = BASIC.map((kind) => {
    const o = option(hero, stats, sit, kind, last);
    const a = N.value[o.ok];
    const b = N.value[o.bad];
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
  const o = option(state.hero, state.stats, sit, kind, last);
  const button = sit.btn[kind];
  const won = next(state) < o.p;
  const res = won ? o.ok : o.bad;
  const penalty = o.ok === 'партнер';
  const scored = penalty && next(state) < N.partner;
  const text = penalty ? (scored ? button.win : button.lose) : kind === 'safe' || won ? button.win : button.lose;

  const e = expected(state.hero, state.stats, sit, last);
  m.got += N.value[res];
  m.exp += e.mean;
  m.vari += e.vari;
  m.followed += style(m.pos, sit, kind) === m.plan ? 1 : 0;

  if (res === 'гол' || res === 'асист' || scored) m.us += 1;
  if (res === 'пропустили') m.them += 1;
  m.goals += res === 'гол' ? 1 : 0;
  m.assists += res === 'асист' ? 1 : 0;
  m.saves += res === 'порятунок' ? 1 : 0;
  const good = ['гол', 'асист', 'порятунок'].includes(res);
  const bad = res === 'невдало' || res === 'пропустили';
  m.good += good ? 1 : 0;
  m.bad += bad ? 1 : 0;

  let shelf = m.big && res !== 'надійно' ? `відгук · ${m.big} · ${bad ? 'погано' : 'добре'}` : `відгук · ${res}`;
  if (penalty) shelf = scored ? 'між моментами · наші забили' : 'відгук · невдало';
  return close(state, { res, penalty, scored, text: fill(text, castFor(state.hero)), reaction: line(state, shelf) });
}

// Не встиг (№467, №482): момент згаяно — без ризику й без виграшу, з ціною в Довірі; оцінку сезону знижує `season.js`.
export function miss(state) {
  const m = state.match;
  moment(state);
  m.missed += 1;
  state.stats.trust = clamp(state.stats.trust + N.miss_trust, 0, 100);
  return close(state, { res: null, missed: true });
}

export function finish(state) {
  const m = state.match;
  if (m.i < m.n) throw new Error('матч ще не дограно');
  const result = m.us > m.them ? 'перемога' : m.us === m.them ? 'нічия' : 'поразка';
  const form = m.good >= 2 && m.bad <= 1 ? 'яскраво' : m.bad > m.good ? 'невдало' : 'рівно';
  let verdict;
  if (m.plan === 'free') verdict = m.good > m.bad ? 'задоволений' : 'стримано';
  else if (m.followed >= (m.n === 3 ? 2 : 3)) verdict = m.good >= m.bad ? 'задоволений' : 'стримано';
  else verdict = m.good > m.bad ? 'по-своєму й вийшло' : m.bad > m.good ? 'я ж казав' : 'стримано';
  const z = m.vari > 0 ? (m.got - m.exp) / Math.sqrt(m.vari) : 0;
  return {
    result, form, score: [m.us, m.them], opponent: m.opponent, big: m.big,
    whistle: line(state, `свисток · ${result} · ${form}`),
    verdict: line(state, `вердикт тренера · ${verdict}`),
    season: z >= N.z_hi ? 1 : z <= N.z_lo ? -1 : 0,
    goals: m.goals, assists: m.assists, saves: m.saves, missed: m.missed, moments: m.n,
  };
}
