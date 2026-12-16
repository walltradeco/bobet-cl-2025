// Сезонний звіт «B» з макета ChatGPT («Підсумок сезону») у пробі (№871). Таблицю ліги, Європу, кубок, титули й нагороди не показуємо: гра їх не рахує.
// Екран малюється з простого обʼєкта `summary` (див. `summaryOf`), тож багатосезонні дані пізніше можна подавати прямо в `reportView`.
import { NUMBERS } from './game/data-numbers.js';
import { castFor } from './game/cast.js';
import { skillNames } from './game/match.js';
import { captainLine, esc, money, plural, pluralWord, stepOf, STEPS, years } from './kit.js';
import { ratingOf } from './game/rating.js';
import { MATCHES } from './game/injury.js';
import { NAMES as PRIV } from './game/privileges.js';

const SKILL_STATS = ['sk1', 'sk2', 'sk3', 'fit', 'ment', 'disc'];
const NAMES = { fit: 'Форма', ment: 'Ментальність', disc: 'Дисципліна' };
const ORDINAL = ['', 'Перший', 'Другий', 'Третій', 'Четвертий', 'П’ятий', 'Шостий', 'Сьомий', 'Восьмий', 'Дев’ятий', 'Десятий'];
const TEAM = { youth: 'молодіжна команда', adult: 'основна команда', second: 'друга команда' };
const INJURY = ['легка', 'середня', 'важка'];                       // тяжкість травми (№859)
const WORDS = { matches: ['матч', 'матчі', 'матчів'], goals: ['гол', 'голи', 'голів'], assists: ['асист', 'асисти', 'асистів'], saves: ['порятунок', 'порятунки', 'порятунків'], trophies: ['трофей', 'трофеї', 'трофеїв'] };
const count = (n, key) => [n, pluralWord(n, ...WORDS[key])];
// Показники, про зрушення яких пишемо речення (набір Б коротких текстів).
const NOTE_STATS = ['trust', 'disc', 'fit', 'ment', 'rel', 'rep', 'pop'];

// Репліки тренера про наступний рік — за статусом у команді (рядки Claude 09.12, правила ТЗ коротких текстів: без чисел, на «ти»).
const COACH_QUOTE = {
  'Поза планами': 'Наступного року я поки не бачу тебе в складі. Покажи на тренуваннях, що я помиляюсь.',
  'Резерв': 'Ти близько до складу. Місце доведеться виборювати щодня, і я стежитиму.',
  'Ротація': 'Ти вже допомагаєш команді. Наступного року хочу бачити тебе в грі частіше.',
  'Основа': 'На тебе можна спертися. Наступного року чекаю від тебе більшої ролі.',
  'Ключовий гравець': 'Команда будується навколо тебе. Тримай цей рівень і не збавляй.',
  'Лідер команди': 'Хлопці йдуть за тобою без мого наказу. У твоєму віці це рідкість.',
};

// Те саме, коли довіра тренера просіла (сходинка «Тривога» чи «Криза»): статус і довіра можуть розходитись, і репліка не має їм суперечити.
const COACH_QUOTE_COOL = {
  'Поза планами': 'Наступного року без змін не обійтись. Мені потрібен гравець, на якого можна покластися.',
  'Резерв': 'Ти поруч зі складом, але я ще не певен у тобі. Дай мені привід.',
  'Ротація': 'Ти грав, і я це бачив. Та мені бракує певності, що ти зробиш те, про що ми домовились.',
  'Основа': 'У складі ти на своєму місці, але мені потрібно більше довіри між нами. Працюймо над цим.',
  'Ключовий гравець': 'Грою ти заслужив місце, а довіри між нами менше, ніж хотілось би. Це виправне.',
  'Лідер команди': 'Хлопці тебе слухають, а я чекаю, коли ти почнеш слухати мене. Нам варто поговорити.',
};

// Показники на початку сезону гра зберігає сама (`state.season.start`, №855–857): звіт показує «було → стало» від них.
// У старій збереженій пробі їх нема — тоді звіт покаже лише «зараз».
export const startOf = (state) => state.season.start || null;

// Цифри на «Нормально» (10.12, №888): показники цілими; загальний рейтинг рахує гра (`game/rating.js`: середнє з вагами ролі, понад 90 — зі стелею).
export const num0 = (value) => Math.round(value);
export { ratingOf };

// Лишилось порожнім, щоб не чіпати виклик у `scr-play.js` (його веде підчат «довжини»): виклик `report.remember(...)` можна прибрати.
export const remember = () => {};

// Речення про зрушення показника: нова сходинка вгору (Добре й вище), падіння до Тривоги чи Кризи, злет із Еліти (№118, №286).
function note(key, from, to, state) {
  const pool = NOTES[key];
  const a = stepOf(from);
  const b = stepOf(to);
  if (a === b) return null;
  // Репутація щороку трохи спадає сама: про падіння кажемо лише від 5 пунктів (Богдан 11.12).
  if (key === 'rep' && to < from && num0(from) - num0(to) < 5) return null;
  let kind = null;
  if (b > a && b >= 3) kind = STEPS[b];
  else if (b < a && b <= 1) kind = STEPS[b];
  else if (a === 5 && b < a) kind = 'Злетів із вершини';
  const list = kind && pool[kind];
  if (!list) return null;
  return { weight: Math.abs(b - a), text: list[(a + b + key.charCodeAt(0) + state.memory.count) % list.length] };
}

// Що здобув клуб цього сезону (лише в основній команді; інакше `null`).
function trophyLine(t) {
  const won = t ? [t.title && 'став чемпіоном ліги', t.cup && 'узяв кубок'].filter(Boolean) : [];
  return won.length ? `Клуб ${won.join(' і ')}.` : null;
}

// Усе, що малює звіт, у вигляді простого обʼєкта. `state` — гра, `view` — результат `game.summary(state)`, `form` — форма створення героя.
export function summaryOf(view, state, form) {
  const hero = state.hero;
  const start = startOf(state);
  const names = skillNames(hero);
  const label = (key) => NAMES[key] || names[Number(key.slice(2)) - 1];
  const row = (name, to, from) => ({ name, to, from, dir: from === null ? 0 : Math.sign(to - from) });
  const rows = [
    row('Рейтинг', view.rating, start ? ratingOf(hero.role, start, state.career.seed) : null),
    ...SKILL_STATS.map((key) => row(label(key), num0(state.stats[key]), start ? num0(start[key]) : null)),
  ];
  const notes = start
    ? NOTE_STATS.map((key) => note(key, start[key], state.stats[key], state)).filter(Boolean).sort((x, y) => y.weight - x.weight).slice(0, 3).map((n) => n.text)
    : [];
  return {
    title: ORDINAL[view.season] ? `${ORDINAL[view.season]} сезон` : `Сезон ${view.season}`,
    who: `${hero.name} · ${hero.club}${view.loan ? ' (оренда)' : ''}, ${view.team === 'second' ? `${TEAM.second} «${view.second}»` : TEAM[view.team]} · ${form.subposition} · ${years(view.age)}`,
    mark: view.mark,
    numbers: [count(view.matches, 'matches'), count(view.goals, 'goals'), count(view.assists, 'assists'), count(view.saves, 'saves')],
    trophies: trophyLine(view.trophies),
    // Збірна (крок Г, §6.14; тексти затверджено Богданом 14.12): одне речення лише в рік турніру, коли героя викликали чи травма не пустила; решту років `null`.
    nat: view.natLine ?? null,
    team: [['Перемоги', view.results.win], ['Нічиї', view.results.draw], ['Поразки', view.results.loss], ...(view.missed ? [['Згаяні моменти', view.missed]] : [])],
    year: [['Вдалі матчі', view.grades.good], ['Звичайні', view.grades.even], ['Провальні', view.grades.bad],
      ['Матчі дали оцінці', Math.abs(view.fromMatches) < 0.05 ? 'без змін' : `${view.fromMatches > 0 ? '+' : '−'}${Math.abs(view.fromMatches).toFixed(1).replace('.', ',')}`],
      ...(view.injury === null ? [] : [['Травма', `${INJURY[view.injury]} · без тебе ${plural(view.out, 'матч', 'матчі', 'матчів')}`]])],
    ladder: NUMBERS.season.statuses, status: view.status,
    // Гроші сезону (№670, №890): вартість і заробіток (зарплата + реклама). У молодіжці й другій команді — лише частка дорослих грошей (№606).
    money: view.money ? { ...view.money, junior: view.team !== 'adult' } : null,
    rows, hasFrom: Boolean(start), notes,
    // Жодного матчу через травму — короткий підсумок без оцінки (Богдан 11.12). 34 — матчів у сезоні (`game/injury.js`).
    skipped: view.matches === 0 ? `Сезон пропущено через травму: без тебе ${plural(view.out, 'матч', 'матчі', 'матчів')} із ${MATCHES}. Оцінки за такий сезон нема.` : null,
    breakthrough: (view.breakthrough || []).map(({ key, from, to }) => ({ name: label(key), from: num0(from), to: num0(to) })).filter((r) => r.from !== r.to),
    // Привілеї (крок В): що загубилось чи повернулось за сезон — рядок «Привілеї: …» під «Проривом».
    privileges: (view.priv || []).map(({ stat, kind, key }) => `«${PRIV[key]}» ${kind === 'lost' ? `більше не діє: показник «${label(stat)}» просів` : `знову діє: показник «${label(stat)}» знову 90+`}`),
    coach: { name: castFor(hero).coach[''], quote: (stepOf(state.stats.trust) <= 1 ? COACH_QUOTE_COOL : COACH_QUOTE)[view.status] },
    stop: Boolean(view.stop),
    last: Boolean(view.last),
    // Зупинки (№631, №856, №858): у 21 — короткий шлях і вибір «Завершити» чи «Грати далі»; у 26 проба поки закінчується.
    footer: view.stop
      ? { title: `Шлях 17–${view.age} пройдено`, text: `${NUMBERS.season.statuses[view.history[0].status] === view.status ? `${SEASONS[view.history.length + 1] || 'Сезони'} позаду, зараз ти «${view.status}».`
        : `Починав у молодіжці як «${NUMBERS.season.statuses[view.history[0].status]}», тепер ти «${view.status}».`}${view.last ? '' : ' Можна завершити тут або грати далі.'}` }
      : { title: view.matches === 0 ? 'Сезон позаду' : 'Сезон пройдено', text: `У наступному сезоні тобі ${view.age + 1}.` },
  };
}

const SEASONS = { 5: 'П’ять сезонів', 10: 'Десять сезонів' };

const num = (value) => String(value).replace('.', ',');
const change = (m) => (Math.abs(m) < 0.0005 ? 'без змін' : `${m > 0 ? '+' : '−'}${money(Math.abs(m))}`);
const moneyLine = (label, value) => `<div class="season-change"><span>${label}</span><strong>${value}</strong></div>`;

function moneyBlock(m) {
  if (!m) return '';
  return `<div class="season-dashboard-grid ev-money"><div><span class="eyebrow">Трансферна вартість</span>${moneyLine('Наприкінці сезону', money(m.value))}${m.delta === null ? '' : moneyLine('За сезон', change(m.delta))}</div>
      <aside><span class="eyebrow">Заробив: зарплата й реклама</span>${moneyLine('За цей сезон', money(m.income))}${moneyLine('За кар’єру', money(m.earned))}${m.junior ? '<p class="ev-steady">У молодіжній і другій командах платять лише частку дорослих грошей.</p>' : ''}</aside></div>`;
}

export function reportView(s) {
  const stat = ([value, label]) => `<div><strong>${num(value)}</strong><span>${label}</span></div>`;
  const line = ([label, value]) => `<div class="season-change"><span>${label}</span><strong>${value}</strong></div>`;
  const ladder = s.ladder.map((name) => `<i class="${name === s.status ? 'active' : ''}"${name === s.status ? ' aria-current="true"' : ''}>${esc(name)}</i>`).join('');
  const changed = s.rows.filter((r) => r.from !== null && r.from !== r.to);
  const same = s.rows.filter((r) => r.from === null || r.from === r.to);
  const stepRow = (r) => `<div class="season-change ev-step ${r.dir > 0 ? 'up' : 'down'}"><span>${esc(r.name)}</span><strong>${r.from} → ${r.to}</strong></div>`;
  const rows = s.hasFrom
    ? `${changed.map(stepRow).join('')}${same.length ? `<p class="ev-steady">${changed.length ? 'Без змін' : 'За сезон цифри не змінились'}: ${same.map((r) => `${esc(r.name)} — ${r.to}`).join(', ')}.</p>` : ''}`
    : same.map((r) => line([esc(r.name), r.to])).join('');   // стара проба без знімка старту: лише «зараз»
  const breakLine = s.breakthrough.length
    ? `<p class="ev-break"><strong>Прорив:</strong> ${s.breakthrough.map((r) => `${esc(r.name)} ${r.from} → ${r.to}`).join(', ')}</p>`
    : '';
  const privLine = s.privileges.length ? `<p class="ev-break"><strong>Привілеї:</strong> ${s.privileges.map(esc).join('; ')}.</p>` : '';
  const notes = s.notes.length
    ? `<span class="eyebrow ev-sub">Про тебе кажуть</span><ul class="ev-notes">${s.notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
    : '';
  const grade = s.skipped ? '' : `<div class="season-grade"><strong>${num(s.mark.toFixed(1))}</strong><span>оцінка сезону</span></div>`;
  const games = s.skipped
    ? `<p class="ev-trophy">${esc(s.skipped)}</p>${s.trophies ? `<p class="ev-trophy">${esc(s.trophies)}</p>` : ''}${s.nat ? `<p class="ev-trophy">${esc(s.nat)}</p>` : ''}`
    : `<div class="season-stat-row">${s.numbers.map(stat).join('')}</div>
    ${s.trophies ? `<p class="ev-trophy">${esc(s.trophies)}</p>` : ''}${s.nat ? `<p class="ev-trophy">${esc(s.nat)}</p>` : ''}
    <div class="season-dashboard-grid"><div><span class="eyebrow">Твої матчі</span>${s.team.map(line).join('')}</div>
      <aside><span class="eyebrow">Твій рік</span>${s.year.map(line).join('')}</aside></div>`;
  // У пропущеному сезоні статусу й репліки тренера не показуємо: герой не грав.
  const verdict = s.skipped
    ? `<div class="season-dashboard-grid ev-changes ev-one"><div><span class="eyebrow">Що змінилося</span>${rows}${breakLine}${privLine}</div></div>`
    : `<div class="season-dashboard-grid ev-changes"><div><span class="eyebrow">Статус у команді</span><div class="team-status-ladder ev-ladder" role="img" aria-label="Статус у команді: ${esc(s.status)}">${ladder}</div>${notes}</div>
      <aside><span class="eyebrow">Що змінилося</span>${rows}${breakLine}${privLine}<blockquote class="ev-coach"><p>«${esc(s.coach.quote)}»</p><cite>${esc(s.coach.name)}, тренер</cite></blockquote></aside></div>`;
  return `<section class="season-stage dashboard-season play-box ev-report">
    <header><div><span class="eyebrow">Підсумок сезону</span><h2>${esc(s.title)}</h2><p>${esc(s.who)}</p></div>${grade}</header>
    ${games}
    ${moneyBlock(s.money)}
    ${verdict}
    <footer><div><strong>${esc(s.footer.title)}</strong><span>${esc(s.footer.text)}</span></div><div class="ev-actions"><button type="button" class="button ghost" data-skills>Скіли героя</button>${s.stop ? (s.last ? '<button type="button" class="button" data-to-stage>Підсумок етапу</button>' : '<button type="button" class="button ghost" data-finish>Завершити</button><button type="button" class="button" data-continue>Грати далі</button>') : '<button type="button" class="button" data-continue>Грати далі</button>'}</div></footer>
  </section>`;
}

// Підсумок кар'єри після «Завершити» (№858): шлях по роках із клубом (і орендою, крок 3а), найкращий сезон, титули й кубки клубу, голи й передачі у зіграних матчах. Слова-вердикту нема.
// `archive` — «Підсумок» у списку кар'єр (16.12): той самий екран, лише для перегляду; замість «Скіли героя» й «Нова проба» — «До кар'єр».
export function careerReport(view, current, { archive = false } = {}) {
  const hero = current.game.hero;
  const stat = ([value, label]) => `<div><strong>${num(value)}</strong><span>${label}</span></div>`;
  const row = (r) => `<tr><th scope="row">${r.age}<small>${{ youth: 'молодіжка · ', second: 'друга команда · ' }[r.team] || ''}${esc(r.club)}${r.loan ? ' · оренда' : ''}${r.injury === null ? '' : ' · травма'}</small></th><td>${esc(r.status)}</td><td>${r.matches ? num(r.mark.toFixed(1)) : '—'}</td><td>${r.rating}</td></tr>`;
  const prizes = [view.titles && ['Чемпіонства', view.titles], view.cups && ['Кубки', view.cups]].filter(Boolean);
  const cabinet = prizes.length
    ? prizes.map(([label, value]) => `<div class="season-change"><span>${label}</span><strong>${value}</strong></div>`).join('')
    : `<p class="ev-steady">Трофеїв із клубом за ці роки не було.</p>`;
  const best = view.best;
  const last = view.rows[view.rows.length - 1];
  return `<section class="season-stage dashboard-season play-box ev-report ev-career">
    <header><div><span class="eyebrow">Кар’єру завершено</span><h2>Шлях 17–${last.age}</h2><p>${esc(`${hero.name} · ${hero.club} · ${current.form.subposition}`)}</p></div><div class="season-grade"><strong>${last.rating}</strong><span>рейтинг у ${last.age}</span></div></header>
    <div class="season-stat-row">${[count(view.matches, 'matches'), count(view.goals, 'goals'), count(view.assists, 'assists'), count(view.titles + view.cups, 'trophies')].map(stat).join('')}</div>
    <div class="ev-path"><span class="eyebrow">Шлях по роках</span><table><thead><tr><th scope="col">Вік</th><th scope="col">Статус</th><th scope="col">Оцінка</th><th scope="col">Рейтинг</th></tr></thead><tbody>${view.rows.map(row).join('')}</tbody></table>${(view.captain || []).map((l) => `<p class="ev-steady">${esc(captainLine(l))}</p>`).join('')}</div>
    <div class="season-dashboard-grid ev-changes"><div><span class="eyebrow">Найкращий сезон</span><div class="season-change"><span>${years(best.age)} · ${esc(best.status)}</span><strong>${num(best.mark.toFixed(1))}</strong></div></div>
      <aside><span class="eyebrow">Трофеї клубу</span>${cabinet}</aside></div>
    <div class="season-dashboard-grid ev-money"><div><span class="eyebrow">Заробив: зарплата й реклама</span>${moneyLine('За кар’єру', money(view.earned))}</div>
      <aside><span class="eyebrow">Трансферна вартість</span>${moneyLine('Наприкінці', money(view.value))}</aside></div>
    <footer>${archive
    ? '<div><strong>Збережений підсумок</strong><span>Так ця кар’єра закінчилась.</span></div><div class="ev-actions"><button type="button" class="button" data-go="#home">До кар’єр</button></div>'
    : '<div><strong>Дякуємо за гру</strong><span>Наступна проба покаже інші рішення.</span></div><div class="ev-actions"><button type="button" class="button ghost" data-skills>Скіли героя</button><button type="button" class="button" data-again>Нова проба</button></div>'}</footer>
  </section>`;
}

// «Грати далі» після 26: чесна межа проби — далі ще не збудовано (№858).
export function limitReport(view, current) {
  return `<section class="season-stage dashboard-season play-box ev-report">
    <header><div><span class="eyebrow">Далі — з ${view.age + 1} років</span><h2>Це поки межа проби</h2><p>${esc(`${current.game.hero.name} · ${view.club}`)}</p></div></header>
    <footer><div><strong>Сезони після ${view.age} ще будуються</strong><span>Свій шлях 17–${view.age} можна переглянути в підсумку.</span></div><div class="ev-actions">${current.replay ? '<button type="button" class="button ghost" data-drop>Кинути переграш</button>' : '<button type="button" class="button ghost" data-again>Нова проба</button>'}<button type="button" class="button" data-to-stage>Підсумок етапу</button></div></footer>
  </section>`;
}

// Адаптер для пробного сезону: `view` — результат `game.summary`, `current` — збережена проба (`trial.get()`).
export const render = (view, current) => reportView(summaryOf(view, current.game, current.form));

// Речення про зрушення показників: «Набір Б» з `bobet/docs/STORIES-короткі-тексти-v2-07.12.md` (77 текстів, перевірені 07.12).
// Збирає `bobet/scratchpad/stories_screens_09.12/make_notes_data.py`; руками не правити.
const NOTES = {"trust":{"Добре":["На тактичній нараді тренер питає, що думаєш саме ти.","Тренер доручає тобі стандарти, які виконував досвідченіший партнер."],"Відмінно":["Перед складними матчами тренер окремо обговорює з тобою свій задум.","Коли команді бракує зібраності, тренер просить саме тебе допомогти партнерам."],"Еліта":["Тренер дозволяє тобі самостійно вирішувати на полі те, що іншим пояснює біля дошки.","Тренер змінює задум на матч, вислухавши твої заперечення."],"Тривога":["Тренер дедалі частіше просить помічника перевіряти, як ти виконуєш завдання.","На нараді тренер перепитує кожну твою пропозицію."],"Криза":["Навіть звичні доручення тренер тепер супроводжує докладними вказівками.","Після тренувань тебе регулярно викликають до кабінету для розбору помилок."],"Злетів із вершини":["Тренер більше не запрошує тебе на розмови, які раніше проводив лише з тобою."]},"disc":{"Добре":["Ти приходиш на базу завчасно й готуєшся без поспіху.","Вечірні процедури поступово стають звичною частиною твого дня."],"Відмінно":["Лікарці більше не потрібно нагадувати тобі про заплановане відновлення.","Навіть у вільні дні ти знаходиш час для всього, що передбачає твій режим."],"Еліта":["Молоді гравці запитують, як ти організовуєш день, і переймають твої звички.","Тренер ставить твій розпорядок за приклад усій команді."],"Тривога":["Нагадування про процедури знову накопичуються у твоєму телефоні.","Сумку на тренування ти збираєш в останню хвилину."],"Криза":["Лікарка складає для тебе окремий графік через пропущені процедури.","Помічник тренера телефонує зранку, щоб ти не проспав тренування."],"Злетів із вершини":["Твій розпорядок, який раніше ставили за приклад, тепер обговорюють на окремій нараді."]},"fit":{"Добре":["Після тренування в тебе ще вистачає сил на кілька додаткових вправ.","Уранці після матчу ти встаєш із ліжка без звичної важкості в ногах."],"Відмінно":["Наприкінці виснажливих матчів ти ще здатен прискорюватися.","Між матчами тіло встигає відновитися навіть за щільного календаря."],"Еліта":["Поки партнери переводять подих, ти готовий повторити найважчу вправу.","Фахівець із фізпідготовки використовує твої результати як орієнтир для команди."],"Тривога":["Після звичних ривків тобі потрібно більше часу, щоб відновити дихання.","М'язи нагадують про попередній матч навіть після дня відпочинку."],"Криза":["Лікарка скорочує твої навантаження через втому, що не минає.","Навіть звичайна розминка тепер потребує від тебе помітних зусиль."],"Злетів із вершини":["Партнери, яких ти легко випереджав, тепер фінішують перед тобою."]},"ment":{"Добре":["Після невдалого епізоду ти швидко повертаєш увагу до гри.","Зауваження тренера більше не псують тобі настрій на весь день."],"Відмінно":["Навіть під гучний свист трибун ти продовжуєш вимагати м'яч.","Напередодні важливого матчу ти засинаєш без нескінченних думок про результат."],"Еліта":["У найнапруженіші хвилини партнери шукають твого погляду, щоб зібратися.","Коли стадіон тисне на команду, ти говориш із партнерами так само спокійно, як на базі."],"Тривога":["Після помилки ти починаєш обирати простіші рішення, навіть коли бачиш кращі.","Увечері перед матчем ти дедалі довше прокручуєш у голові можливі невдачі."],"Криза":["Після невдалих матчів ти подовгу сидиш у роздягальні, не знаходячи спокою.","Перед виходом на поле партнер довго вмовляє тебе не думати про помилки."],"Злетів із вершини":["У напружені хвилини ти тепер сам шукаєш підтримки, яку раніше давав іншим."]},"rel":{"Добре":["Партнери притримують для тебе місце за обіднім столом.","Після тренування тебе кличуть провести вечір разом."],"Відмінно":["Хлопці діляться з тобою переживаннями, про які не говорять у роздягальні.","Під час командних суперечок партнери звертаються до тебе по допомогу."],"Еліта":["Навіть новачки знають, що з будь-яким питанням можуть прийти саме до тебе.","Коли команда збирається без тренера, хлопці чекають на тебе, перш ніж почати розмову."],"Тривога":["Про спільні плани партнерів ти дізнаєшся випадково.","Розмови з хлопцями поступово зводяться до футбольних завдань."],"Криза":["Після тренування партнери розходяться, не запрошуючи тебе до своєї компанії.","Старожили команди пропонують поговорити про напругу навколо тебе."],"Злетів із вершини":["Командні зустрічі, які раніше починалися з твоїх жартів, тепер проходять без тебе."]},"rep":{"Добре":["Тренери інших клубів починають згадувати тебе під час розбору суперників.","Після матчу досвідчений суперник сам підходить потиснути тобі руку."],"Відмінно":["Експерти називають тебе серед тих, хто вирішує великі матчі.","Суперники зізнаються, що окремо готуються до зустрічі з тобою."],"Еліта":["Колишні видатні футболісти запрошують тебе до розмов про майбутнє гри.","Твої виступи розбирають на тренерських курсах як зразок майстерності."],"Тривога":["У футбольних оглядах твої сильні виступи дедалі частіше називають винятком.","Фахівці, які раніше хвалили твою гру, тепер обережніше висловлюються про тебе."],"Криза":["Говорячи про твою кар'єру, фахівці починають із невдач.","Навіть після хорошого матчу журналісти просять експертів оцінити твої давні помилки."],"Злетів із вершини":["Твоє ім'я більше не звучить у розмовах фахівців про найкращих футболістів."]},"pop":{"Добре":["Дорогою з бази тебе зупиняють, щоб зробити спільне фото.","На трибунах з'являються саморобні плакати з твоїм іменем."],"Відмінно":["У місті ти регулярно зустрічаєш дітей у футболках зі своїм іменем.","Журналісти чекають біля виходу зі стадіону саме на твої коментарі."],"Еліта":["Навіть на виїзних матчах знаходяться люди, які приїхали побачити саме тебе.","Твою появу на клубних заходах зустрічають співом, а діти наслідують твої жести."],"Тривога":["Біля автобуса вболівальники дедалі рідше простягають тобі футболки для підпису.","Після матчів журналісти частіше проходять повз тебе до інших гравців."],"Криза":["На клубних заходах люди фотографуються з партнерами, майже не звертаючись до тебе.","Під час оголошення твого імені стадіон зустрічає тебе поодинокими оплесками."],"Злетів із вершини":["Сектор, який колись співав твоє ім'я, тепер присвячує свої пісні іншим футболістам."]}};
