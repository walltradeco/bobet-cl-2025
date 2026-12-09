// Пробний сезон: картка → матч → … → сезонний звіт. Матч — «Тактична дошка», момент під тиском — «Трансляція» (№517, №850).
// Класи сцен, матчу й звіту — з макета ChatGPT 26.11; на «Нормально» наслідки словами, без чисел показників.
import * as game from './game/season.js';
import { skillNames } from './game/match.js';
import { MATCH } from './game/data-match.js';
import { pitch, stadium } from './pitch.js';
import * as trial from './trial.js';
import { esc, shell } from './kit.js';

const LETTERS = 'ABCD';
const SITUATIONS = new Map(MATCH.situations.map((s) => [s.id, s]));
const STAT_NAMES = { fit: 'Форма', ment: 'Ментальність', disc: 'Дисципліна', trust: 'Довіра тренера', rel: 'Стосунки в команді', pop: 'Популярність', rep: 'Репутація' };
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
let clock = { key: '' };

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

function cardScreen(view) {
  const head = view.seconds ? `<div class="hot-decision-head"><span class="hot-label">гаряче</span>${timerBox(view.seconds)}</div>` : '';
  const voice = view.voice ? `<div class="speech player play-voice"><b>Ти</b><p>${esc(view.voice)}</p></div>` : '';
  const choices = view.choices.map((c, i) => `<button type="button" class="scene-choice" data-pick="${i}"><b>${LETTERS[i]}</b><span><strong>${esc(c.text)}</strong><small>${esc(c.hint)}</small></span>${c.risk ? '<em class="play-risk">ризиковано</em>' : ''}</button>`).join('');
  return `<article class="card dialogue-scene play-box">${progress(view, 'Рішення')}<h1 class="play-title">${esc(view.title)}</h1><p class="play-text">${esc(view.text)}</p>${voice}${head}<div class="scene-choices">${choices}</div></article>`;
}

function cardResult(view, hero) {
  const names = { ...STAT_NAMES };
  skillNames(hero).forEach((name, i) => { names[`sk${i + 1}`] = name; });
  const effects = Object.entries(view.changes).map(([key, d]) => `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${esc(names[key] || key)}</span>`).join('');
  const body = view.missed
    ? '<h1 class="play-title">Не встиг</h1><p class="play-text">Поки ти думав, вирішили без тебе.</p>'
    : `${view.risk ? tag(view.won ? 'good' : 'bad', view.won ? 'Ризик вдався' : 'Ризик не вдався') : ''}<p class="play-text play-lead">${esc(view.text)}</p>`;
  return `<article class="card dialogue-scene play-box">${progress(view, 'Наслідок')}${body}${effects ? `<div class="play-effects">${effects}</div>` : ''}${nextButton('До матчу')}</article>`;
}

function matchIntro(view) {
  return `<article class="card dialogue-scene play-box">${progress(view, 'Матч')}<h1 class="play-title">${view.big ? capital(view.big) : `Матч ${view.episode}`}</h1><p class="play-text">${view.big ? 'Останній матч сезону. Трибуни повні, і всі пам’ятатимуть, як ти його зіграв.' : 'Молодіжна команда виходить на поле.'}</p>${nextButton('Вийти на поле')}</article>`;
}

const badge = (name) => esc(name.replace(/[^А-ЯІЇЄҐа-яіїєґ]/g, '').slice(0, 3).toUpperCase());

function board(view, hero, note, score = view.score) {
  return `<header class="match-score"><div><span>${badge(hero.club)}</span><strong>${esc(hero.club)} · молодь</strong></div><b>${score[0]} : ${score[1]}</b><div><span>${badge(view.opponent)}</span><strong>${esc(view.opponent)}</strong></div><em>${view.big ? `${capital(view.big)} · ` : ''}${note}</em></header>`;
}

const matchBox = (view, hero, note, inner) => `<section class="match-stage play-box play-match">${board(view, hero, note)}<div class="match-focus">${inner}</div></section>`;

// Права колонка матчу: настанова тренера й лічильник моментів (оцінка матчу — лише після свистка).
function side(view, now, total) {
  const line = Array.from({ length: total }, (_, i) => `<span class="${i + 1 === now ? 'active' : i + 1 < now ? 'done' : ''}">${i + 1}</span>`).join('');
  return `<aside class="match-side"><div class="coach-order"><span class="eyebrow">Настанова тренера</span><strong>${capital(view.plan)}</strong><p>${esc(view.instruction)}</p></div><div class="moment-line" style="--moments:${total}" role="img" aria-label="${now ? `Момент ${now} з ${total}` : `Моментів у матчі: ${total}`}">${line}</div></aside>`;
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
  const body = `${head}${text}${away}${nextButton(view.last ? 'Фінальний свисток' : 'Наступний момент')}`;
  return stage(view, hero, `Епізод ${view.episode}/${view.episodes} · після моменту`, { id, pos: m.pos, big: Boolean(SITUATIONS.get(id)?.pressure), scored, body, aside: side(view, m.i, m.n) });
}

function whistle(view, hero) {
  const [kind, label, why] = SEASON_GRADE[view.season];
  const own = [view.goals && `голи: ${view.goals}`, view.assists && `асисти: ${view.assists}`, view.saves && `порятунки: ${view.saves}`, view.missed && `згаяні моменти: ${view.missed}`].filter(Boolean).join(' · ');
  return matchBox(view, hero, `Фінальний свисток · ${view.result}`,
    `<p class="play-text play-lead">${esc(view.whistle)}</p><div class="coach-order"><span class="eyebrow">Тренер після матчу</span><p class="play-quote">${esc(view.verdict)}</p>${view.coach ? `<div class="play-effects"><span class="${view.coach > 0 ? 'up' : 'down'}">${view.coach > 0 ? '▲' : '▼'} Довіра тренера</span></div>` : ''}</div><p class="play-note">${own ? `Твоє в матчі — ${own}.` : 'Без голів, асистів і порятунків.'}</p><div class="play-grade">${tag(kind, `Для сезону: ${label}`)}<p>${why}</p></div>${nextButton(view.episode === view.episodes ? 'Підсумок сезону' : 'Далі')}`);
}

function summary(view, current) {
  const { game: state, form } = current;
  const stat = (value, label) => `<div><strong>${value}</strong><span>${label}</span></div>`;
  const line = (label, value) => `<div class="season-change"><span>${label}</span><strong>${value}</strong></div>`;
  const swing = Math.abs(view.fromMatches) < 0.05 ? 'без змін' : `${view.fromMatches > 0 ? '+' : '−'}${Math.abs(view.fromMatches).toFixed(1).replace('.', ',')}`;
  return `<section class="season-stage dashboard-season play-box">
    <header><div><span class="eyebrow">Підсумок сезону</span><h2>Перший сезон</h2><p>${esc(state.hero.name)} · ${esc(state.hero.club)}, молодіжна команда · ${esc(form.subposition)} · 17 років</p></div><div class="season-grade"><strong>${view.mark.toFixed(1).replace('.', ',')}</strong><span>оцінка сезону</span></div></header>
    <div class="season-stat-row">${stat(view.matches, 'матчі')}${stat(view.goals, 'голи')}${stat(view.assists, 'асисти')}${stat(view.saves, 'порятунки')}</div>
    <div class="season-dashboard-grid"><div><span class="eyebrow">Матчі команди</span>${line('Перемоги', view.results.win)}${line('Нічиї', view.results.draw)}${line('Поразки', view.results.loss)}${view.missed ? line('Згаяні моменти', view.missed) : ''}</div>
      <aside><span class="eyebrow">Твій рік</span>${line('Статус у команді', view.status)}${line('Вдалі матчі', view.grades.good)}${line('Звичайні', view.grades.even)}${line('Провальні', view.grades.bad)}${line('Матчі дали оцінці', swing)}</aside></div>
    <footer><div><strong>Пробний сезон пройдено</strong><span>Наступна проба покаже інші рішення.</span></div><button type="button" class="button" data-again>Нова проба</button></footer>
  </section>`;
}

const SCREENS = { card: cardScreen, 'card-result': cardResult, 'match-intro': matchIntro, kickoff, moment, 'moment-result': momentResult, whistle };

function inner(current) {
  const view = game.screen(current.game);
  if (view.type === 'summary') return summary(view, current);
  return SCREENS[view.type](view, current.game.hero, current.game.match);
}

const empty = (title, text) => shell(`<div class="content compact"><article class="card state-panel"><h2>${title}</h2><p>${text}</p><button type="button" class="button" data-go="#create/1">Створити героя</button></article></div>`);

export function render() {
  const current = trial.get();
  if (!current) return empty('Проби ще нема', 'Створи героя, і пробний сезон почнеться.');
  try {
    const boost = current.boost ? `<span class="play-boost">Тест: сильніший герой</span>` : '';
    const done = current.game.season.phase === 'summary';
    return shell(`<div class="content compact play-root">${boost}${inner(current)}${done ? '' : '<div class="play-foot"><button type="button" class="button ghost" data-drop>Кинути пробу</button></div>'}</div>`);
  } catch (error) {
    console.error(error);
    return empty('Проба зламалась', 'Збережений сезон не відкрився. Почни новий — і напиши, на якому кроці це сталось.');
  }
}

function startTimer(root, view, rerender) {
  const box = root.querySelector('.decision-timer');
  if (!box) return;
  const key = `${trial.get().game.rng}:${view.type}:${view.id}:${view.number ?? ''}`;
  if (clock.key !== key) {
    const read = view.type === 'card' ? readSeconds(view.title, view.text) : readSeconds(view.intro, view.opening);
    const from = Date.now() + read * 1000;
    clock = { key, from, to: from + view.seconds * 1000, total: view.seconds * 1000 };
  }
  const label = box.querySelector('span');
  const digits = box.querySelector('b');
  const paint = () => {
    const now = Date.now();
    const left = Math.max(0, clock.to - Math.max(now, clock.from));
    label.textContent = now < clock.from ? 'Прочитай' : 'Час пішов';
    digits.textContent = `00:${String(Math.ceil(left / 1000)).padStart(2, '0')}`;
    box.style.setProperty('--left', `${Math.round((100 * left) / clock.total)}%`);
    return left;
  };
  paint();
  ticker = window.setInterval(() => {
    if (paint() > 0) return;
    stop();
    trial.step(view.type === 'card' ? game.missCard : game.missMoment);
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
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-pick],[data-move],[data-next],[data-again]');
    if (!target) return;
    const data = target.dataset;
    if (data.pick !== undefined) move((state) => game.chooseCard(state, Number(data.pick)));
    else if (data.move !== undefined) move((state) => game.chooseMoment(state, data.move));
    else if (data.next !== undefined) move(game.proceed);
    else go('#create/1');
  });
  const view = game.screen(trial.get().game);
  if (view.type === 'card' || view.type === 'moment') startTimer(root, view, rerender);
}
