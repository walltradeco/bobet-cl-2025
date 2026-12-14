// Капітанство (Choice, крок В, хвиля 1 «Пов'язка існує», 13.12): дзеркало `privileges.captain` і `privileges.init` симулятора (набір `final_ep`, №615, №735, №736, №739).
// Стан — `state.career.armband`: `null` або `{ club, on }` (пов'язка прив'язана до клубу; `on` на «Нормально» завжди `true`, поле лишене для інших складностей).
// Оцінка — раз на кінець сезону, ПІСЛЯ оновлення Довіри й ДО переходів (`bridge.close`), як у симуляторі (`status_awards.coach_and_trust` → `privileges.season_end`).
// Нова пов'язка: Довіра ≥ 90, статус «Ключовий» чи «Лідер», вік від 23 (у кожної кар'єри свій, 21–25), герой не в молодіжці, не у другій команді й не в оренді.
// Перехід у інший клуб (чи оренда) знімає її; «Нормально»: Довіра впала до 80 і нижче — теж. Що дає пов'язка: сцени й слово «заступник» біля Ігоря; захист Довіри від події-удару
// (№615) у грі не потрібен — події-удару по Довірі в пробі нема (є лише в симуляторі). Сцени життєвого циклу — хвиля 2 (`cycle`), «в дії» — хвиля 3.
// Нічого тут не кидає випадкових чисел із головного потоку: свої числа кар'єри — окремий потік зі зерна (`fork`), як `injury.variance`, `bridge.variance`.
import { NUMBERS } from './data-numbers.js';
import { fork } from './rng.js';
import { CLUBS } from './cast.js';

const K = NUMBERS.captain;

// Вік, з якого кар'єра взагалі може дати пов'язку: 23 ± 2 (u2 симулятора, `privileges.init`). Чиста функція зерна — у збереженні нічого зайвого.
export const fromAge = (seed) => K.age + Math.floor(fork(seed, 'captain')() * (2 * K.age_pm + 1)) - K.age_pm;

// Носить зараз: пов'язка діє й саме в цьому клубі (після літнього переходу в новому клубі її ще нема, №736). Це умова `captain` карток (дзеркало `episodes.situation`).
export const wears = (state) => {
  const q = state.career.armband;
  return !!(q && q.on && q.club === state.hero.club);
};

// Життя пов'язки на старті сезону (крок В, хвиля 2): що з нею сталося за літо — дзеркало `episodes.situation` симулятора. Усе рахується від «носить зараз» і від рядків історії
// (`armband` — носив у тому сезоні; `club` — де), а не від запису `armband` у стані: після літнього переходу він ще тримає старий клуб. Умови карток:
//   captain_new — носить зараз, а минулого сезону не носив і в цьому клубі ще не носив · captain_back — те саме, але в цьому клубі вже носив раніше ·
//   captain_lost — носив минулого сезону, зараз не носить, клуб той самий · captain_moved — носив минулого сезону й перейшов (в оренду теж).
// `moved` — той самий, що й у `facts` (минулий клуб інший, і це не повернення з оренди).
export function cycle(state, moved) {
  const c = state.career;
  const last = c.history[c.history.length - 1];
  const now = wears(state);
  const wore = !!last?.armband;
  const back = now && !wore && c.history.some((r) => r.armband && r.club === state.hero.club);
  return { captain_new: now && !wore && !back, captain_back: back, captain_lost: wore && !now && !moved, captain_moved: wore && moved };
}

// Оцінка наприкінці сезону. `rung` — статус сезону (0–5), довіра — теперішня (`state.stats.trust`, уже оновлена мостом), вік — вік сезону, що закривається.
export function season(state, rung) {
  const c = state.career;
  const club = state.hero.club;
  let q = c.armband ?? null;
  if (q && q.club !== club) q = null;                                               // перехід знімає пов'язку назавжди (№736); оренда теж — клуб на ній інший
  const trust = state.stats.trust;
  if (q) {
    if (trust >= K.at) q.on = true;
    else if (trust <= K.at - K.drop) q = null;                                      // «Нормально»: Довіра впала до 80 і нижче — пов'язку забрали (№121, №739)
  } else if (trust >= K.at && rung >= K.rung && c.age >= fromAge(c.seed) && c.team === 'adult' && !c.loan) {
    q = { club, on: true };
  }
  c.armband = q;
}

// «Капітан · {клуб} · N сезонів»: по одному рядку на клуб, де герой носив пов'язку (Богдан 13.12: клуб у називному, без місцевого відмінка). `rows` — рядки сезонів
// (`careerView`): `club` — ключ клубу, `armband` — чи носив пов'язку в цьому сезоні (у старих збереженнях поля нема — рядка не буде).
export function lines(rows) {
  const by = new Map();
  for (const r of rows) if (r.armband) by.set(r.club, (by.get(r.club) ?? 0) + 1);
  return [...by].map(([club, seasons]) => ({ club, short: CLUBS[club]?.club[''] ?? club, seasons }));
}
