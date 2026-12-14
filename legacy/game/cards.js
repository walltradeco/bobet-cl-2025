// Картки-сцени: яка випадає і що змінює. Дзеркало `tools/stories_core/episodes.py` (звіряє `tools/stories_game_check.py`).
// Усі функції тут міняють переданий стан; копію робить `season.js`.
import { CARDS } from './data-cards.js';
import { NAT_CARDS } from './nat-cards.js';
import { NUMBERS } from './data-numbers.js';
import { clamp, int, next } from './rng.js';
import { wears } from './captain.js';

const N = NUMBERS.cards;
const BY_SLOT = { start: {}, mid: {}, final: {} };
for (const card of CARDS) (BY_SLOT[card.slot][card.kind] ||= []).push(card);
export const cardById = new Map([...CARDS, ...NAT_CARDS].map((c) => [c.id, c]));      // картки турніру збірної (крок Г) — лише за id, у пули клубних карток (`BY_SLOT`) не йдуть

// Криза популярності — лише як падіння (№836): пам'ятаємо, як високо показник піднімався.
export function markTop(state) {
  for (const k of Object.keys(N.crisis_fall)) state.memory.top[k] = Math.max(state.memory.top[k] || 0, state.stats[k]);
}

// `S` — що сталося з героєм (літо, трофеї, збірна, травми); у пробному сезоні молодіжки майже все «ні».
export function check(state, atom, S) {
  const [name, a, b] = atom;
  if (name === 'crisis') {
    const need = N.crisis_fall[a];
    if (need !== undefined && (state.memory.top[a] || 0) < need) return false;
    return state.stats[a] <= N.crisis_at;
  }
  if (name === 'min') return state.stats[a] >= b;
  if (name === 'max') return state.stats[a] <= b;
  if (name === 'age_min') return S.age >= a;
  if (name === 'age_max') return S.age <= a;
  if (name === 'rung_min') return S.rung >= a;
  if (name === 'flag') return state.memory.flags.includes(a);
  if (name === 'moved_any') return S.moved || S.loan_back;
  if (name === 'stayed') return !(S.moved || S.loan_back);
  if (name === 'injured') return S.injured;
  if (name === 'healthy') return !(S.injured || S.hurt);
  if (name === 'form_low') return S.prev_delta !== null && S.prev_delta < 0;
  if (name === 'form_high') return S.prev_delta !== null && S.prev_delta >= 3;
  if (name === 'prev_club') return S.n_moves >= 1;
  if (name === 'stint_min') return S.stint >= a;
  if (name === 'not_captain') return !S.captain;               // крок В, хвиля 1: картка ховається, поки пов'язка в героя
  if (!(name in S)) throw new Error(`невідома умова картки: ${name}`);
  return Boolean(S[name]);
}

// Текст картки для героя-капітана (крок В, хвиля 1): коли пов'язка в героя, Ігор лишається поруч заступником — у картках, де він «капітан», слово стає «заступник».
// `card.cap` (лише такі картки) — ті самі поля, що в картки, і лише змінені: { title?, text?, voices?: { характер: рядок }, choices?: [{ btn?, hint?, win?, lose? } | null] }.
// Для героя без пов'язки — сама картка, нічого не копіюється. Збирає `tools/stories_game_build.py` (`deputy_texts`).
export function look(state, card) {
  const o = card.cap;
  if (!o || !wears(state)) return card;
  return { ...card, title: o.title ?? card.title, text: o.text ?? card.text, voices: o.voices ? { ...card.voices, ...o.voices } : card.voices,
    choices: card.choices.map((c, i) => (o.choices?.[i] ? { ...c, ...o.choices[i] } : c)) };
}

export function fits(state, card, S) {
  if (state.season.now.includes(card.id) || state.memory.once.includes(card.id)) return false;
  return card.cond.every((atom) => check(state, atom, S));
}

function chooseCard(state, list) {
  const seen = state.memory.cards;
  const fresh = list.filter((c) => !(c.id in seen));
  if (fresh.length) return fresh[int(state, fresh.length)];
  return list.reduce((best, c) => (seen[c.id] < seen[best.id] ? c : best), list[0]);
}

const pool = (state, slot, kind, S) => (BY_SLOT[slot][kind] || []).filter((c) => fits(state, c, S));

// Крок В, хвиля 2 (Q9, Богдан 14.12): видача нової пов'язки — гарантована сцена. Картка з цією умовою йде ПЕРШОЮ в стартовому слоті, над новим клубом, ролями й передсезонкою (дзеркало `episodes.GUARANTEED`).
// З 14.12 (П8) так само гарантовані втрата (19.2) і перехід (19.3); картка шукається в усіх видах слота (19.3 — «клуб»). Факти життя пов'язки взаємовиключні, тож претендент на слот лише один.
export const GUARANTEED = ['captain_new', 'captain_lost', 'captain_moved'];

export function dealStart(state, S) {
  for (const fact of GUARANTEED) {
    if (!S[fact]) continue;
    const first = Object.keys(BY_SLOT.start).flatMap((kind) => pool(state, 'start', kind, S)).filter((c) => c.cond.some(([name]) => name === fact));
    if (first.length) return chooseCard(state, first);
  }
  const order = [];
  if (S.moved || S.loan_back || S.coach) order.push('club');
  if (S.starter || S.bench || S.captain_new || S.captain_back || S.captain_lost || S.injury_back) order.push('role');
  if (S.bought) order.push('rival');
  order.push('pre');
  for (const kind of order) {
    const list = pool(state, 'start', kind, S);
    if (list.length) return chooseCard(state, list);
  }
  return null;
}

// Криза (не більш як одна за сезон) → небачені слід, нагода, буденна → найдавніше бачена (№811).
export function dealMid(state, S) {
  if (state.season.crises < N.crisis_per_season) {
    const crisis = pool(state, 'mid', 'crisis', S);
    if (crisis.length) {
      state.season.crises += 1;
      return chooseCard(state, crisis);
    }
  }
  const pools = ['trace', 'chance', 'day'].map((kind) => pool(state, 'mid', kind, S));
  for (const list of pools) {
    const fresh = list.filter((c) => !(c.id in state.memory.cards));
    if (fresh.length) return chooseCard(state, fresh);
  }
  const rest = pools.flat();
  return rest.length ? chooseCard(state, rest) : null;
}

// Матч пропущено через травму (№859): замість картки епізоду — лише з тих, що самі про травму.
export function dealInjury(state, S) {
  const list = pool(state, 'mid', 'crisis', S).filter((c) => c.cond.some(([name]) => name === 'injured'));
  return list.length ? chooseCard(state, list) : null;
}

// Кульмінація сезону (Богдан 11.12): картки про вже зіграний сезон показуються після останнього матчу, перед підсумком;
// картки «посеред вирішального матчу» поки не роздаються.
export const FINAL_AFTER = ['6.3', '6.6', '6.12', '13.4', '13.5', '15.2', '15.3', '15.9'];
export const FINAL_MID = ['10.8', '10.9', '13.3', '15.10'];
export function dealFinal(state, S) {
  for (const kind of ['nat', 'cup', 'title', 'own']) {
    const list = pool(state, 'final', kind, S).filter((c) => !FINAL_MID.includes(c.id));
    if (list.length) return chooseCard(state, list);
  }
  return null;
}

// Картку показано: облік повторів, «раз на кар'єру», слід спрацював.
export function show(state, card) {
  const m = state.memory;
  m.count += 1;
  m.cards[card.id] = m.count;
  if (!state.season.now.includes(card.id)) state.season.now.push(card.id);
  if (card.once === 'career') m.once.push(card.id);
  for (const [name, flag] of card.cond) if (name === 'flag') m.flags = m.flags.filter((f) => f !== flag);
}

// Зміна показника від картки: не більш як ±cap за сезон; Форму, Ментальність і Дисципліну в кінці сезону знімаємо (№827).
export function give(state, k, v) {
  const was = state.season.net[k] || 0;
  const net = clamp(was + v, -state.career.cap, state.career.cap);
  const d = net - was;
  if (!d) return 0;
  state.season.net[k] = net;
  const before = state.stats[k];
  state.stats[k] = clamp(before + d, 0, 100);
  const real = state.stats[k] - before;
  if (N.temp.includes(k)) state.season.temp[k] = (state.season.temp[k] || 0) + real;
  return real;
}

export function dropTemp(state) {
  for (const [k, d] of Object.entries(state.season.temp)) if (d) state.stats[k] = clamp(state.stats[k] - d, 0, 100);
  state.season.temp = {};
}

const applied = (state, effects) => {
  const changes = {};
  for (const [k, v] of Object.entries(effects)) {
    const real = give(state, k, v);
    if (real) changes[k] = real;
  }
  return changes;
};

export function play(state, card, i) {
  const choice = look(state, card).choices[i];
  const risk = choice.bad !== null;
  const won = !risk || next(state) < clamp(state.career.risk, 0.05, 0.95);
  const changes = applied(state, won ? choice.ok : choice.bad);
  for (const [key, flag] of Object.entries(card.sets)) {
    if (key === String(i + 1) || (key === `${i + 1}:ok` && risk && won)) {
      if (!state.memory.flags.includes(flag)) state.memory.flags.push(flag);
    }
  }
  return { risk, won, text: won ? choice.win : choice.lose, changes };
}

// Не встиг на «гарячій» картці (№467, №482): вибору нема, мала шкода.
export function miss(state) {
  return { missed: true, changes: applied(state, N.miss) };
}
