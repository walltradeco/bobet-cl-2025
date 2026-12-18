// Пробний сезон: картка → матч → … → сезонний звіт. Матч — «Тактична дошка», момент під тиском — «Трансляція» (№517, №850).
// Класи сцен, матчу й звіту — з макета ChatGPT 26.11; на «Нормально» наслідки словами, без чисел показників.
import * as game from './game/season.js';
import { MATCH } from './game/data-match.js';
import { pitch, stadium } from './pitch.js';
import * as trial from './trial.js';
import * as clock from './game/clock.js';
import { esc, money, plural, shell, undoBlock, undoNote, undoSheet } from './kit.js';
import { castFor } from './game/cast.js';
import * as events from './scr-events.js';
import * as report from './scr-report.js';
import * as stageScreen from './scr-stage.js';
import { replayLabel } from './scr-replay.js';
import * as skills from './scr-skills.js';
import * as privilege from './scr-privilege.js';

const LETTERS = 'ABCD';
const SITUATIONS = new Map(MATCH.situations.map((s) => [s.id, s]));
const OUTCOME = {
  'гол': ['good', 'Гол'], 'асист': ['good', 'Гол з твого пасу'], 'порятунок': ['good', 'Порятунок'], 'добре': ['good', 'Вдалося'],
  'надійно': ['even', 'Надійно'], 'невдало': ['bad', 'Не вдалося'], 'пропустили': ['bad', 'Пропустили'],
};
const SEASON_GRADE = {
  1: ['good', 'Вдалий', 'Ти зіграв краще, ніж зазвичай виходить у цього героя. Сезон трохи додає.'],
  0: ['even', 'Звичайний', 'Ти зіграв приблизно як зазвичай у цього героя. Сезон не міняється.'],
  [-1]: ['bad', 'Провальний', 'Ти зіграв гірше, ніж зазвичай виходить у цього героя. Сезон трохи втрачає.'],
};

let ticker = 0;
let skillsOpen = false; // екран «Скіли» поверх поточного (№872); лише там, де нема таймера
let farewellOpen = false; // розмова з тренером поверх «Підсумку етапу» (№903); не зберігається
let privPick = null; // картка, яку гравець торкнувся на екрані «Привілей» (крок В); не зберігається, скидається при зміні показника
let undoOpen = false; // шторка «Повернутися до вибору?» поверх наслідку (відкат, №478); не зберігається
let undoFocus = false; // після закриття шторки фокус вертається на «Змінити вибір»

export function stop() {
  window.clearInterval(ticker);
  ticker = 0;
}

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tag = (kind, text) => `<span class="play-tag ${kind}">${text}</span>`;
const nextButton = (label) => `<button type="button" class="button play-next" data-next>${label}</button>`;
const progress = (view, what) => `<div class="scene-progress"><span>Епізод ${view.episode}/${view.episodes}</span><span>${what}</span></div>`;

// Час читання тексту до старту відліку — 🔢: ≈ 3 слова за секунду, від 3 до 12 с.
const readSeconds = (...texts) => Math.min(12, Math.max(3, Math.round(texts.join(' ').split(/\s+/).length / 3)));

const timerBox = (seconds) => (seconds && !trial.timerOff()
  ? `<div class="decision-timer" style="--left:100%"><span>Прочитай</span><b>00:${String(seconds).padStart(2, '0')}</b></div>`
  : '');

// Картка й наслідок вибору — у `scr-events.js` (три вигляди макета, №870).
const cardScreen = (view, hero, match, state) => events.card(view, state);
const cardResult = (view, hero, match, state) => events.result(view, hero, state);

// Повідомлення про травму (№859): скільки матчів без героя й що з цим у пробі. Картки далі — про відновлення, самі матчі не граються.
const INJURY = [
  ['Легке ушкодження', 'Нічого страшного. Кілька матчів без тебе, і повертаєшся.'],
  ['Травма', 'Доведеться полікуватись. Не поспішай, бо почнемо спочатку.'],
  ['Важка травма', 'Це надовго. Працюємо крок за кроком, і ти повернешся.'],
];
function injury(view, hero) {
  const [title, quote] = INJURY[view.tier];
  const mine = view.games ? `Із твоїх матчів у пробі це ${view.games}: замість них буде відновлення.` : 'Жоден із твоїх матчів у пробі на це не припав.';
  return `<article class="card dialogue-scene play-box">${progress(view, 'Травма')}<h1 class="play-title">${title}</h1><p class="play-text">Без тебе ${plural(view.matches, 'матч', 'матчі', 'матчів')} із ${view.of}. ${mine} Після повернення перші матчі гратимеш не на повну силу.</p><div class="coach-order"><span class="eyebrow">Лікарка ${esc(castFor(hero).doctor[''])}</span><p class="play-quote">«${quote}»</p></div>${nextButton('Далі')}</article>`;
}

function matchIntro(view) {
  const who = view.team === 'youth' ? 'Молодіжна команда' : view.team === 'second' ? esc(view.second) : 'Основна команда';
  return `<article class="card dialogue-scene play-box">${progress(view, 'Матч')}<h1 class="play-title">${view.big ? capital(view.big) : `Матч ${view.episode}`}</h1><p class="play-text">${view.big ? 'Останній матч сезону. Трибуни повні, і всі пам’ятатимуть, як ти його зіграв.' : `${who} виходить на поле.`}</p>${nextButton('Вийти на поле')}</article>`;
}

const badge = (name) => esc(name.replace(/[^А-ЯІЇЄҐа-яіїєґ]/g, '').slice(0, 3).toUpperCase());

function board(view, hero, note, score = view.score) {
  const side = view.team === 'second' ? view.second : hero.club;      // друга команда зветься власним іменем (№559, №560)
  return `<header class="match-score"><div><span>${badge(hero.club)}</span><strong>${esc(side)}${view.team === 'youth' ? ' · молодь' : ''}</strong></div><b>${score[0]} : ${score[1]}</b><div><span>${badge(view.opponent)}</span><strong>${esc(view.opponent)}</strong></div><em>${view.big ? `${capital(view.big)} · ` : ''}${note}</em></header>`;
}

const matchBox = (view, hero, note, inner) => `<section class="match-stage play-box play-match">${board(view, hero, note)}<div class="match-focus">${inner}</div></section>`;

// Права колонка матчу: настанова тренера й лічильник моментів (оцінка матчу — лише після свистка).
function side(view, now, total) {
  const line = Array.from({ length: total }, (_, i) => `<span class="${i + 1 === now ? 'active' : i + 1 < now ? 'done' : ''}">${i + 1}</span>`).join('');
  // Перед матчем настанова вже написана над кнопкою «Почати матч» — тут її не повторюємо.
  const order = now ? `<div class="coach-order"><span class="eyebrow">Настанова тренера</span><strong>${capital(view.plan)}</strong><p>${esc(view.instruction)}</p></div>` : '';
  return `<aside class="match-side">${order}<span class="eyebrow">Твої моменти</span><div class="moment-line" style="--moments:${total}" role="img" aria-label="${now ? `Момент ${now} з ${total}` : `Моментів у матчі: ${total}`}">${line}</div></aside>`;
}

// `big` — момент під тиском: «Трансляція» замість «Тактичної дошки», порядок елементів той самий.
function stage(view, hero, note, { id, pos, big, scored, choosing, body, aside }) {
  const inside = big
    ? `<div class="broadcast-layout"><article class="match-focus">${stadium(id, pos, scored)}<div class="match-body">${body}</div></article>${aside}</div>`
    : `<div class="tactical-layout"><article class="tactical-board">${pitch(id, pos, scored)}<div class="match-body">${body}</div></article>${aside}</div>`;
  return `<section class="match-stage play-box play-match ${big ? 'broadcast-match' : 'tactical-match'}${choosing ? ' choosing' : ''}">${board(view, hero, note)}${inside}</section>`;
}

function kickoff(view, hero, m) {
  const body = `<span class="eyebrow">Перед матчем</span><h2 class="match-situation">Твоїх моментів у матчі: ${view.total}</h2><p class="play-note">На кожен є обмежений час.</p><p class="match-plan-short">Настанова: <b>${esc(view.plan)}</b>. ${esc(view.instruction)}</p>${nextButton('Почати матч')}`;
  return stage(view, hero, `Епізод ${view.episode}/${view.episodes} · перед свистком`, { pos: m.pos, body, aside: side(view, 0, view.total) });
}

const chance = (o) => (o.sure
  ? '<em class="moment-chance">Напевно</em>'
  : `<em class="moment-chance ${o.chance < 0.5 ? 'risk' : ''}"><small>шанс</small>${Math.round(o.chance * 100)}%</em>`);

function moment(view, hero, m) {
  const big = Boolean(SITUATIONS.get(view.id)?.pressure);
  const choices = view.options.map((o, i) => `<button type="button" data-move="${o.kind}" class="${o.kind.startsWith('skill') || o.kind === 'self' ? 'signature' : ''}"><b>${LETTERS[i]}</b><span><strong>${esc(o.text)}</strong><small>${esc(o.hint)}</small></span>${chance(o)}</button>`).join('');
  const locked = view.locked ? `<button type="button" class="locked" disabled><b>⌁</b><span><strong>Особливий хід</strong><small>${esc(view.locked)}</small></span><em>Закрито</em></button>` : '';
  const body = `<div class="match-head"><span class="eyebrow">${big ? 'Момент під тиском' : 'Тактичний момент'}</span><p class="match-plan-short">Настанова: <b>${esc(view.plan)}</b></p></div><p class="match-intro-line">${esc(view.intro)}</p><h2 class="match-situation">${esc(view.opening)}</h2>${timerBox(view.seconds)}<div class="match-choices">${choices}${locked}</div>`;
  const half = view.minute <= 45 ? 'Перший тайм' : 'Другий тайм';
  return stage(view, hero, `${view.big ? '' : `${half} · `}${view.minute}-а хвилина · момент ${view.number}/${view.total}`, { id: view.id, pos: m.pos, big, choosing: true, body, aside: side(view, view.number, view.total) });
}

function momentResult(view, hero, m) {
  let head;
  let text = '';
  if (view.missed && view.res) { // момент без «напевно»: пропуск таймера — це провал (№852)
    head = tag('bad', view.res === 'пропустили' ? 'Не встиг · пропустили' : 'Не встиг · нагода минула');
    text = `<p class="play-text play-lead">${esc(view.text)}</p><p class="play-reaction">${esc(view.reaction)}</p>`;
  } else if (view.missed) {
    head = tag('bad', 'Момент згас');
    text = '<p class="play-text play-lead">Ти не встиг вирішити, і нагода минула.</p>';
  } else {
    const [kind, label] = view.penalty ? (view.scored ? ['good', 'Гол партнера'] : ['bad', 'Пенальті не забито']) : OUTCOME[view.res];
    head = tag(kind, label);
    text = `<p class="play-text play-lead">${esc(view.text)}</p><p class="play-reaction">${esc(view.reaction)}</p>`;
  }
  const id = m.sits[m.i - 1]; // щойно зіграний момент: лічильник уже перейшов далі
  const scored = view.res === 'гол' || view.res === 'асист' || view.scored ? 'us' : view.res === 'пропустили' ? 'them' : '';
  const away = view.away ? `<div class="play-away">${tag(view.away.ours ? 'good' : 'bad', 'Гол без тебе')}<p>${esc(view.away.text)}</p></div>` : '';
  const body = `${head}${text}${away}${nextButton(view.last ? 'Фінальний свисток' : 'Наступний момент')}${undoBlock(trial.undoInfo())}`;
  return stage(view, hero, `Епізод ${view.episode}/${view.episodes} · після моменту`, { id, pos: m.pos, big: Boolean(SITUATIONS.get(id)?.pressure), scored, body, aside: side(view, m.i, m.n) });
}

function whistle(view, hero) {
  const [kind, label, why] = SEASON_GRADE[view.season];
  const own = [view.goals && `голи: ${view.goals}`, view.assists && `асисти: ${view.assists}`, view.saves && `порятунки: ${view.saves}`, view.missed && `згаяні моменти: ${view.missed}`].filter(Boolean).join(' · ');
  return matchBox(view, hero, `Фінальний свисток · ${view.result}`,
    `<p class="play-text play-lead">${esc(view.whistle)}</p><div class="coach-order"><span class="eyebrow">Тренер після матчу</span><p class="play-quote">${esc(view.verdict)}</p>${view.coach ? `<div class="play-effects"><span class="${view.coach > 0 ? 'up' : 'down'}">${view.coach > 0 ? '▲' : '▼'} Довіра тренера</span></div>` : ''}</div><p class="play-note">${own ? `Твоє в матчі — ${own}.` : 'Без голів, асистів і порятунків.'}</p><div class="play-grade">${tag(kind, `Для сезону: ${label}`)}<p>${why}</p></div>${nextButton(view.episode === view.episodes && !view.more ? 'Підсумок сезону' : 'Далі')}`);
}

// Трансферне вікно між сезонами (кроки 3а й 3б): пропозиції клубів, оренда, друга команда, прохання піти, продаж без згоди з 22 (№905). Рішення приймає гравець. Показуємо лише те, що є
// в правилах (№888, №890): норму основи клубу, норму другої команди й твій рейтинг цифрами; «обіцяної ролі», зарплати й терміну контракту нема.
const CLUB_LEVEL = { 5: 'Топ-клуб', 4: 'Сильний клуб', 3: 'Міцний клуб', 2: 'Скромний клуб' };
const OFFER_NOTE = {
  toptop: 'Великий клуб кличе саме тебе.',
  buyloan: 'Купить і віддасть в оренду на сезон.',
  part: 'Твій клуб готовий тебе відпустити.',
  contract: 'Покликав, бо твій контракт закінчується.',
  value: 'Помітив, скільки ти тепер коштуєш.',
  release: 'Твій клуб погодився тебе відпустити.',
  plus: 'Відгукнувся, коли ти попросив трансфер.',
};

// Монограма замість емблеми (їх нема): «Манчестер Юнайтед» → «МЮ», «Мілан» → «МІЛ».
const monogram = (name) => (name.includes(' ') ? esc(name.split(' ').map((w) => w[0]).join('').slice(0, 3).toUpperCase()) : badge(name));

// Два числа (№892): «рівень основи» — гравці стартового складу, «тобі треба» — планка для героя (молодому нижча). Однакові — одне.
const bars = (o) => (o.full > o.norm ? `Рівень основи ${o.full} · тобі треба ${o.norm}` : `Рівень основи ${o.norm}`);

function clubPick(o, attr, i, cta) {
  const note = OFFER_NOTE[o.kind];
  return `<button type="button" class="pick" data-${attr}="${i}"><b class="avatar">${monogram(o.club)}</b><strong>${esc(o.club)}</strong><span>${o.land} · ${CLUB_LEVEL[o.level]}</span><span>${bars(o)}</span>${note ? `<span>${note}</span>` : ''}<em>${cta}</em></button>`;
}

// Друга команда (№560–564): пояснення простими словами, її планка й кнопка. Планка нижча за основу, бо суперники з нижчого дивізіону.
const secondBlock = (view, cta) => `<div class="coach-order"><span class="eyebrow">Друга команда</span><strong>${esc(view.team)}</strong><p>Той самий клуб, суперники з нижчого дивізіону. Там тобі треба ${view.teamNorm}, тож і статус, і ігрового часу буде більше. Тренер основи бачить тебе щотижня й покличе, коли підростеш.</p></div><button type="button" class="button secondary play-next" data-second>${cta}</button>`;

// ---------------- розмова про контракт (№667, №704, №890): зарплата за рік, 3 сезони, три вимоги; шанс відмови — відсотком
const button = (attr, value, text, secondary = false) => `<button type="button" class="button${secondary ? ' secondary' : ''} play-next" data-${attr}="${value}">${text}</button>`;
const talkBox = (eyebrow, title, body) => `<article class="card dialogue-scene play-box"><span class="eyebrow">${eyebrow}</span><h1 class="play-title">${title}</h1>${body}</article>`;
const perYear = (sal) => `${money(sal)} на рік`;
// «Лишитись» після відмови (№664, №688): перший контракт — умови клубу без надбавки, далі — стара зарплата.
const stayText = (view) => (view.need === 'first' ? `Прийняти умови клубу — ${perYear(view.stay)}` : `Лишитись на старій зарплаті — ${perYear(view.stay)}`);

function dealScreen(view) {
  const d = view.deal;
  const own = esc(view.own);
  const club = esc(d.club);
  const risk = Math.round(d.risk * 100);
  const lead = d.type === 'own'
    ? (d.first ? `«${club}» пропонує тобі перший дорослий контракт.` : `Твій контракт скінчився, і «${club}» пропонує новий.`)
    : d.type === 'free' ? `Твій клуб контракт не подовжує. «${club}» готовий тебе взяти.`
      : d.type === 'force' ? `«${own}» тебе продає, а «${club}» готовий взяти.` : `Перш ніж перейти в «${club}», треба домовитись про зарплату.`;
  const refuse = d.type === 'own'
    ? 'Якщо клуб відмовить, ти обереш, що далі: лишитись, попросити трансфер чи прийняти запрошення.'
    : d.type === 'free' || d.type === 'force' ? 'Якщо клуб відмовить у надбавці, ти все одно перейдеш — на його умовах.'
      : d.after ? `Якщо «${club}» відмовить, ти лишишся в «${own}».` : `Якщо «${club}» відмовить, його пропозиція зникне, а ти лишишся там, де є.`;
  const ask = [
    ['Не просити', 'Відмови не буде.'],
    ['Попросити помірно', 'Відмови не буде. ▼ Довіра тренера'],
    ['Попросити високо', `${risk ? `Клуб може відмовити: ${risk}%.` : 'Відмови не буде.'} ▼▼ Довіра тренера`],
  ];
  const choices = ask.map(([name, note], k) => `<button type="button" data-demand="${k}"><b>${k + 1}</b><span><strong>${name} — ${perYear(d.sals[k])}</strong><small>${note}</small></span></button>`).join('');
  return talkBox(d.type === 'own' ? 'Контракт зі своїм клубом' : 'Контракт у новому клубі', d.type === 'own' && d.first ? 'Перший дорослий контракт' : 'Скільки ти просиш?',
    `<p class="play-text">${lead}</p><p class="play-note">${CLUB_LEVEL[d.level]} · ${d.land}. Контракт на 3 сезони: сума не зміниться, поки не підпишеш новий.</p><div class="match-choices">${choices}</div><p class="play-note">${refuse}</p>${d.canBack ? button('back', '', 'Назад', true) : ''}`);
}

function refusedScreen(view) {
  const own = esc(view.own);
  const invites = view.invites.length ? `<span class="eyebrow" style="margin-top:18px">Тебе кличуть</span><div class="pick-grid">${view.invites.map((o) => clubPick(o, 'invite', o.i, 'Домовитись →')).join('')}</div>` : '';
  return talkBox('Контракт зі своїм клубом', 'Клуб відмовив',
    `<p class="play-text">«${own}» таку суму платити не буде. Тренер це запам’ятає.</p>${button('old', '', stayText(view))}<p class="play-note">Контракт — на 3 сезони.</p>${invites}<p class="play-note">Або попроси трансфер: клуб може тебе відпустити чи хтось інший покличе — а може, й ніхто. ▼ Довіра тренера</p>${button('ask-transfer', '', 'Просити трансфер', true)}`);
}

function askedScreen(view) {
  const own = esc(view.own);
  const o = view.asked;
  const lead = !o ? 'Жоден клуб не покликав. Доведеться лишитись.'
    : o.kind === 'release' ? `«${own}» погодився тебе відпустити: тебе чекає «${esc(o.club)}».` : `Тебе покликав «${esc(o.club)}».`;
  return talkBox('Трансфер', 'Ти попросив трансфер',
    `<p class="play-text">${lead}</p>${o ? `<div class="pick-grid">${clubPick(o, 'take', 0, 'Домовитись →')}</div>` : ''}${button('old', '', stayText(view), Boolean(o))}`);
}

function signedScreen(view) {
  const g = view.signed;
  const club = esc(g.club);
  const why = g.refusedBy ? `«${esc(g.refusedBy)}» такої зарплати не дав, тож ти лишаєшся тут.`
    : g.plain ? `Надбавки «${club}» не дав — узяв на своїх умовах.`
      : g.kind === 'old' ? 'Без надбавки.' : '';
  return talkBox('Контракт підписано', `«${club}»`,
    `<div class="coach-order"><span class="eyebrow">Твій контракт</span><strong>${perYear(g.sal)}</strong><p>3 сезони. Ще буде реклама: вона залежить від того, наскільки ти відомий.</p></div>${why ? `<p class="play-note">${why}</p>` : ''}${button('signed', '', g.then === 'loan' ? 'Далі: де гратимеш' : 'Далі')}`);
}

// Рядок про чинний контракт у блоці «Твій клуб».
const contractLine = (view) => (view.contract
  ? view.contract.left > 0 ? ` Контракт: ${perYear(view.contract.sal)}, лишилось сезонів: ${view.contract.left}.` : ' Твій контракт скінчився.'
  : view.need === 'first' ? ' Дорослого контракту ще нема.' : '');

function windowScreen(view) {
  if (view.phase === 'deal') return dealScreen(view);
  if (view.phase === 'refused') return refusedScreen(view);
  if (view.phase === 'asked') return askedScreen(view);
  if (view.phase === 'signed') return signedScreen(view);
  const own = esc(view.own);
  const young = !view.ease ? '' : view.age <= 21 ? ' (молодим до 21 року треба менше)' : ` (тобі поки на ${view.ease} менше за рівень основи, з 24 — як усім)`;
  const you = `Твій рейтинг — ${view.rating}. «Тобі треба» — орієнтир, щоб грати в основі${young}; статус залежить ще й від довіри тренера, клубу та удачі.`;
  if (view.phase === 'loan') {
    const lead = !view.bought ? `«${own}» відпускає тебе на сезон. Обери, де грати.`
      : view.loans.length ? `«${own}» тебе купив. Обери, де грати цей сезон.` : `«${own}» тебе купив. Вирішуй, де грати цей сезон.`;
    const stay = !view.bought ? `<button type="button" class="button secondary play-next" data-stay>Передумати й лишитись${view.need ? ' (спершу контракт)' : ''}</button>`
      : view.loans.length ? '' : `<button type="button" class="button play-next" data-stay>Лишитись у клубі «${own}»</button>`;
    return `<article class="card dialogue-scene play-box"><span class="eyebrow">Трансферне вікно</span><h1 class="play-title">${view.canSecond ? 'Оренда чи друга команда?' : 'Куди в оренду?'}</h1><p class="play-text">${lead}</p><p class="play-note">${you}</p><div class="pick-grid">${view.loans.map((o, i) => clubPick(o, 'loan', i, 'Поїхати →')).join('')}</div>${view.canSecond ? secondBlock(view, 'Піти в другу команду') : ''}${stay}</article>`;
  }
  const sold = view.forced.length > 0;                // №905: клуб продає — лишитись не можна
  const lead = view.back
    ? `Оренду в клубі «${esc(view.back.from)}» завершено: ти знову гравець клубу «${esc(view.back.to)}».`
    : view.fromSecond
      ? (view.callUp ? `Сезон у другій команді позаду, і тренер основи кличе тебе в першу команду${view.rating < view.norm ? ', хоч твій рейтинг ще трохи нижчий за «тобі треба»' : ''}. Вирішуєш ти.` : `Сезон у другій команді позаду. Тренер основи поки не кличе.`)
      : sold ? `Два слабкі сезони поспіль — «${own}» вирішив тебе продати. Лишитись не вийде: обери, куди перейти.`
        : view.offers.length ? 'Є клуби, яким ти цікавий. Вирішуєш ти.' : view.free ? 'Інших пропозицій нема.' : view.canLoan || view.canSale || view.canSecond ? 'Пропозицій нема, але щось можна змінити самому.' : 'Пропозицій нема.';
  const second = view.canSecond && !view.callUp ? secondBlock(view, view.fromSecond ? 'Ще сезон у другій команді' : 'Піти в другу команду') : '';
  const buyers = sold
    ? `<span class="eyebrow" style="margin-top:18px">Куди тебе продають</span><div class="pick-grid">${view.forced.map((o, i) => clubPick(o, 'forced', i, 'Домовитись →')).join('')}</div>` : '';
  const offers = view.offers.length
    ? `<span class="eyebrow" style="margin-top:18px">${sold ? 'Є ще пропозиції' : 'Тебе кличуть'}</span><div class="pick-grid">${view.offers.map((o, i) => clubPick(o, 'offer', i, 'Домовитись →')).join('')}</div>` : '';
  const ask = [
    view.canLoan && '<p class="play-note">В основі поки гратимеш мало. Можна попроситися в оренду.</p><button type="button" class="button secondary play-next" data-ask-loan>Попроситися в оренду</button>',
    view.refused.loan && '<p class="play-note">В оренду клуб не відпускає: ти потрібен тут.</p>',
    view.sale && `<p class="play-note">Можна попроситися на трансфер: є «${esc(view.sale.club)}» (${view.sale.land}). ${bars(view.sale)}.</p><button type="button" class="button secondary play-next" data-ask-sale>Попроситися туди</button>`,
    view.refused.sale && '<p class="play-note">Клуб тебе не відпускає.</p>',
  ].filter(Boolean).join('');
  // Кличе в основу (№563): рішення за гравцем — піти чи лишитись у другій команді. Клуб не подовжив контракт (№753) — «лишитись» нема.
  const talk = view.need === 'first' ? ' і підписати контракт' : view.need === 'renew' ? ' і домовитись про контракт' : '';
  const stay = sold ? ''
    : view.free
      ? `<span class="eyebrow" style="margin-top:18px">Куди беруть</span><div class="pick-grid">${clubPick(view.free, 'free', 0, 'Домовитись →')}</div>`
      : view.callUp
        ? `<button type="button" class="button play-next" data-stay>Піти в основу «${own}»</button><button type="button" class="button secondary play-next" data-second>Лишитись у другій команді</button>`
        : `<button type="button" class="button play-next" data-stay>${view.fromSecond ? `Повернутись в основу «${own}»` : view.canSecond ? 'Лишитись в основній команді' : `Лишитись у клубі «${own}»`}${talk}</button>`;
  const note = view.note ? `<p class="play-note"><strong>«${esc(view.note.club)}» такої зарплати не дав — його пропозиція зникла.</strong></p>` : '';
  const kept = view.free ? ' Клуб контракт не подовжує.' : sold ? ' Клуб тебе продає.' : '';
  return `<article class="card dialogue-scene play-box"><span class="eyebrow">Трансферне вікно</span><h1 class="play-title">Тобі ${view.age}. ${sold ? 'Клуб тебе продає' : 'Де гратимеш?'}</h1><p class="play-text">${lead}</p>${note}<div class="coach-order"><span class="eyebrow">Твій клуб</span><strong>${own}</strong><p>${CLUB_LEVEL[view.level]} · ${bars(view).toLowerCase()}.${view.last ? ` Твій статус тут минулого сезону — «${view.last}».` : ''}${contractLine(view)}${kept}</p></div><p class="play-note">${you}</p>${second}${buyers}${offers}${ask}${stay}</article>`;
}

// Новий клуб чи команда — один рядок перед першою карткою сезону.
function movedNote(view, current) {
  if (view.episode !== 1 || !['card', 'injury'].includes(view.type)) return '';
  const { career: c, hero } = current.game;
  const last = c.history[c.history.length - 1];
  if (!last) return '';
  const club = `«${esc(hero.club)}»`;
  let text = '';
  if (c.loan) text = `Цей сезон ти граєш у клубі ${club} в оренді.`;
  else if (c.team === 'second') text = last.team === 'second' ? '' : `Цей сезон ти граєш у другій команді «${esc(game.info(current.game).second)}».`;
  else if (last.club !== hero.club) text = last.loan ? `Ти знову гравець клубу ${club}.` : `Тепер ти гравець клубу ${club}.`;
  else if (last.team !== 'adult' && c.team === 'adult') text = 'Тепер ти в основній команді.';
  return text ? `<p class="ev-now">${text}</p>` : '';
}

// Сезонний звіт — у `scr-report.js` (екран «B» з макета, №871).
const summary = (view, current) => report.render(view, current);

const SCREENS = { injury, card: cardScreen, 'card-result': cardResult, 'match-intro': matchIntro, kickoff, moment, 'moment-result': momentResult, whistle };

function inner(current) {
  const view = game.screen(current.game);
  if (skillsOpen && skills.canOpen(view)) return skills.render(current);
  if (view.type === 'window') return windowScreen(view);
  if (view.type === 'privilege') return privilege.render(view, privPick && privPick.stat === view.stat && view.options.some((o) => o.key === privPick.key) ? privPick.key : null);
  if (view.type === 'summary') return summary(view, current);
  if (view.type === 'career') return report.careerReport(view, current);   // «Завершити» на зупинці (№858)
  if (view.type === 'limit') return report.limitReport(view, current);     // «Грати далі» після 26: межа проби
  if (view.type === 'stage') return stageScreen.render(view, current, { open: farewellOpen });      // «Підсумок етапу» в 26 (№903)
  const again = view.type === 'card' || view.type === 'moment' ? undoNote(trial.undoInfo()) : '';      // «Відкат використано» — лише поки гравець обирає знову
  return again + movedNote(view, current) + SCREENS[view.type](view, current.game.hero, current.game.match, current.game);
}

const empty = (title, text) => shell(`<div class="content compact"><article class="card state-panel"><h2>${title}</h2><p>${text}</p><button type="button" class="button" data-go="#create/1">Створити героя</button></article></div>`);

export function render() {
  const current = trial.get();
  if (!current) return empty('Проби ще нема', 'Створи героя, і пробна кар’єра почнеться.');
  try {
    const boost = current.boost ? `<span class="play-boost">Тест: сильніший герой</span>` : '';
    const chip = current.replay ? `<span class="play-boost rp-chip">${replayLabel(current.replay.from)} · сезон ${game.info(current.game).season}</span>` : '';
    const done = ['summary', 'stage', 'limit', 'career'].includes(current.game.season.phase);      // у вікні переходів унизу лишаються «Скіли» й «Кинути пробу»
    const canSkills = skills.canOpen(game.screen(current.game));
    if (!canSkills) skillsOpen = false;
    if (game.screen(current.game).type !== 'stage' || skillsOpen) farewellOpen = false;
    if (!trial.undoInfo()?.can) undoOpen = false;                       // шторка живе лише поки відкат можливий (інший екран чи інший рівень у меню «Тест»)
    const skillsButton = canSkills && !skillsOpen ? '<button type="button" class="button ghost" data-skills>Скіли</button>' : '';
    return shell(`<div class="content compact play-root">${boost}${chip}${inner(current)}${done ? '' : `<div class="play-foot">${skillsButton}<button type="button" class="button ghost" data-drop>${current.replay ? 'Кинути переграш' : 'Кинути пробу'}</button></div>`}${undoOpen ? undoSheet() : ''}</div>`);
  } catch (error) {
    console.error(error);
    return empty('Проба зламалась', 'Збережена проба не відкрилась. Почни нову — і напиши, на якому кроці це сталось.');
  }
}

async function startTimer(root, view, rerender) {
  const box = root.querySelector('.decision-timer');
  if (!box) return;
  // Відлік не починається, доки попередній хід не підтверджено (крок 2б): чекаємо й стартуємо на тому самому екрані, якщо його не перемалювали.
  if (trial.sync().status !== 'idle') {
    trial.confirmed().then(() => { if (box.isConnected) startTimer(root, view, rerender); });
    return;
  }
  // Годинник лежить у збереженні (`game/clock.js`): оновлення сторінки його не скидає, він іде далі від першого показу (№541); час вийшов, поки сторінки не було, — перший такт нижче одразу «згорить» вибір.
  // Після відкату стан (і зерно) те саме, що було: без лічильника відкатів у ключі годинник «продовжив» би старий, а не пішов заново (№725).
  const key = clock.keyOf(trial.get().game, view, trial.undoInfo()?.key ?? 0);
  const read = view.type === 'card' ? readSeconds(view.title, view.text) : readSeconds(view.intro, view.opening);
  const timer = await trial.clockFor(key, read, view.seconds);        // початок екрана ставить склад (база): це запит, тож екран за цей час міг змінитись
  if (!timer || !box.isConnected) return;
  stop();                                                              // другий показ того самого екрана не мусить лишити два відліки
  const label = box.querySelector('span');
  const digits = box.querySelector('b');
  const paint = () => {
    const now = clock.state(timer, Date.now());
    label.textContent = now.reading ? 'Прочитай' : 'Час пішов';
    digits.textContent = `00:${String(Math.ceil(now.left / 1000)).padStart(2, '0')}`;
    box.style.setProperty('--left', `${now.percent}%`);
    return now.left;
  };
  paint();
  ticker = window.setInterval(() => {
    if (paint() > 0) return;
    if (trial.sync().status !== 'idle') return;                          // не все збережено (нема зв'язку тощо): «згоріле» чекає
    stop();
    trial.decide(view.type === 'card' ? game.missCard : game.missMoment);      // «згоріле» теж можна повернути відкатом (№725)
    rerender({ fresh: true });
  }, 200);
}

export function bind(app, { rerender, go }) {
  const root = app.querySelector('.play-root');
  if (!root) return;
  const move = (fn) => {
    stop();
    trial.step(fn);
    rerender({ fresh: true });
  };
  const decide = (fn) => {                                              // вибір картки чи моменту: стан до нього лишається для відкату
    stop();
    trial.decide(fn);
    rerender({ fresh: true });
  };
  root.addEventListener('click', (event) => {
    if (event.target.classList?.contains('coach-modal')) {            // клік повз вікно тренера закриває його
      farewellOpen = false;
      rerender({ fresh: true });
      return;
    }
    if (event.target.classList?.contains('undo-scrim')) {             // клік повз шторку відкату = «Лишити як є»
      closeUndo();
      return;
    }
    const target = event.target.closest('[data-undo-ask],[data-undo-go],[data-undo-close],[data-pick],[data-move],[data-next],[data-continue],[data-offer],[data-loan],[data-stay],[data-second],[data-ask-loan],[data-ask-sale],[data-demand],[data-back],[data-old],[data-ask-transfer],[data-invite],[data-take],[data-free],[data-forced],[data-signed],[data-finish],[data-on],[data-again],[data-skills],[data-skills-back],[data-to-stage],[data-farewell],[data-farewell-close],[data-year],[data-retire],[data-priv-pick],[data-priv-go]');
    if (!target) return;
    const data = target.dataset;
    if (data.undoAsk !== undefined) {                                         // «Змінити вибір» / «Повернути вибір»: спершу підтвердження
      if (target.getAttribute('aria-disabled') === 'true') return;            // відкатів не лишилось: кнопка лише показує лічильник
      undoOpen = true;
      rerender({ fresh: true });
    } else if (data.undoClose !== undefined) closeUndo();
    else if (data.undoGo !== undefined) {                                     // «Повернутися»: стан — знімок до вибору, відкат витрачено
      undoOpen = false;
      stop();
      trial.revertChoice();
      rerender({ fresh: true });
    } else if (data.skills !== undefined || data.skillsBack !== undefined) {
      skillsOpen = data.skills !== undefined;
      rerender({ fresh: true });
    } else if (data.privPick !== undefined) {                               // екран «Привілей»: вибрати картку (ще не підтверджено)
      privPick = { stat: game.screen(trial.get().game).stat, key: data.privPick };
      rerender({ fresh: true });
    } else if (data.privGo !== undefined) {                                 // «Далі» / «Прийняти»: привілей береться
      privPick = null;
      move((state) => game.choosePrivilege(state, data.privGo));
    } else if (data.farewell !== undefined || data.farewellClose !== undefined) {
      farewellOpen = data.farewell !== undefined;
      rerender({ fresh: true });
    } else if (data.toStage !== undefined) move(game.toStage);           // зі звіту сезону в 26 (чи з межі проби) → «Підсумок етапу»
    else if (data.year !== undefined) {                                   // «Лишаюсь ще на рік»: сезонів 27+ поки нема → межа проби
      farewellOpen = false;
      move(game.playOn);
    } else if (data.retire !== undefined) {                               // «Рішення остаточне» / «Попрощатися»
      farewellOpen = false;
      move(game.retire);
    } else if (data.pick !== undefined) decide((state) => game.chooseCard(state, Number(data.pick)));
    else if (data.move !== undefined) decide((state) => game.chooseMoment(state, data.move));
    else if (data.next !== undefined) move(game.proceed);
    else if (data.continue !== undefined) move(game.nextSeason);       // «Грати далі»: міст між сезонами (№855–857)
    else if (data.offer !== undefined) move((state) => game.chooseWindow(state, { kind: 'offer', i: Number(data.offer) }));
    else if (data.loan !== undefined) move((state) => game.chooseWindow(state, { kind: 'loan', i: Number(data.loan) }));
    else if (data.stay !== undefined) move((state) => game.chooseWindow(state, { kind: 'stay' }));
    else if (data.second !== undefined) move((state) => game.chooseWindow(state, { kind: 'second' }));
    else if (data.askLoan !== undefined) move((state) => game.chooseWindow(state, { kind: 'ask_loan' }));
    else if (data.askSale !== undefined) move((state) => game.chooseWindow(state, { kind: 'ask_sale' }));
    else if (data.demand !== undefined) move((state) => game.chooseWindow(state, { kind: 'demand', level: Number(data.demand) }));
    else if (data.back !== undefined) move((state) => game.chooseWindow(state, { kind: 'back' }));
    else if (data.old !== undefined) move((state) => game.chooseWindow(state, { kind: 'old' }));
    else if (data.askTransfer !== undefined) move((state) => game.chooseWindow(state, { kind: 'ask_transfer' }));
    else if (data.invite !== undefined) move((state) => game.chooseWindow(state, { kind: 'invite', i: Number(data.invite) }));
    else if (data.take !== undefined) move((state) => game.chooseWindow(state, { kind: 'go' }));
    else if (data.free !== undefined) move((state) => game.chooseWindow(state, { kind: 'free' }));
    else if (data.forced !== undefined) move((state) => game.chooseWindow(state, { kind: 'forced', i: Number(data.forced) }));
    else if (data.signed !== undefined) move((state) => game.chooseWindow(state, { kind: 'next' }));
    else if (data.finish !== undefined) move(game.finish);             // на зупинці (21, 26): «Завершити» (№858)
    else if (data.on !== undefined) move(game.playOn);                 // у кінці проби (26): «Грати далі» → межа проби
    else go('#create/1');
  });
  const view = game.screen(trial.get().game);
  if (view.type === 'card' || view.type === 'moment') startTimer(root, view, rerender);
  closeFarewell = () => {
    farewellOpen = false;
    rerender({ fresh: true });
  };
  closeUndo = () => {
    undoOpen = false;
    undoFocus = true;
    rerender({ fresh: true });
  };
  if (farewellOpen && view.type === 'stage') window.setTimeout(() => root.querySelector('.coach-actions .primary')?.focus({ preventScroll: true }), 0);      // після того, як застосунок сам поверне фокус на вміст
  // Шторка відкату: фокус на «Повернутися»; після «Лишити як є» — назад на «Змінити вибір».
  if (undoOpen) window.setTimeout(() => root.querySelector('[data-undo-go]')?.focus({ preventScroll: true }), 0);
  else if (undoFocus) {
    undoFocus = false;
    window.setTimeout(() => root.querySelector('[data-undo-ask]')?.focus({ preventScroll: true }), 0);
  }
}

// Esc закриває розмову з тренером чи шторку відкату; слухач один на сторінку, «закрити» щоразу вказує на поточну перемальовку.
let closeFarewell = null;
let closeUndo = () => {};
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && farewellOpen && closeFarewell) closeFarewell();
  if (!undoOpen) return;
  if (event.key === 'Escape') closeUndo();
  if (event.key !== 'Tab') return;                                    // фокус не виходить зі шторки: дві кнопки по колу
  const buttons = [...document.querySelectorAll('.undo-sheet button')];
  if (!buttons.length) return;
  const at = buttons.indexOf(document.activeElement);
  const next = at === -1 ? 0 : (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
  event.preventDefault();
  buttons[next].focus();
});
