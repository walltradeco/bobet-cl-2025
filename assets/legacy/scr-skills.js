// «Скіли» героя: екран «Матриця скілів» з макета ChatGPT («Нормально») у пробі (№872).
// Радар із пунктиром «норма клубу», скіли словами-сходинками, статус у команді й репліка тренера.
// Числа показників не показуємо; довіра тренера — лише статусом і словами (№450). Багатосезонні дані пізніше можна подавати в `skillsView`.
import { NUMBERS } from './game/data-numbers.js';
import { castFor } from './game/cast.js';
import { info } from './game/season.js';
import { skillNames } from './game/match.js';
import * as trial from './trial.js';
import { esc, letters, stepName, stepOf, statusOf } from './kit.js';
import { startOf } from './scr-report.js';

// Радар показує сходинку, а не точне значення: точка стоїть посередині сходинки, тож картинка не точніша за слова.
const AT = [15, 37, 52, 67, 82, 95];
const CX = 170;
const CY = 150;
const R = 108;
const ANCHOR = ['middle', 'start', 'start', 'end', 'end'];

// Репліки тренера про те, як справи зараз (рядки Claude 09.12, правила ТЗ коротких текстів: без чисел, на «ти»).
// Перша — коли тренер ще не визначився зі статусом; далі — за статусом, окремо для тих, чия довіра просіла.
const COACH_WAIT = 'Подивимось, як ти почнеш. Перші епізоди скажуть про тебе більше за розмови.';
const COACH_NOW = {
  'Поза планами': 'Поки що ти не в моїх планах на матч. Це можна змінити на тренуваннях.',
  'Резерв': 'Ти в запасі, але я тебе бачу. Будь готовий, коли знадобишся.',
  'Ротація': 'Ти граєш у ротації. Покажи, що можеш бути й у старті.',
  'Основа': 'Ти починаєш матч. Покажи, що на тебе можна спертися.',
  'Ключовий гравець': 'Ми будуємо гру навколо тебе. Не підведи у важливих матчах.',
  'Лідер команди': 'Хлопці дивляться на тебе, а не на мене. Тримай команду.',
};
const COACH_NOW_COOL = {
  'Поза планами': 'Я не певен у тобі. Мені потрібен привід повернути тебе в гру.',
  'Резерв': 'Ти поруч зі складом, але довіри мало. Дай мені привід.',
  'Ротація': 'Ти граєш, та я ще не певен, що можу на тебе розраховувати.',
  'Основа': 'Ти в старті, але між нами бракує довіри. Працюймо над цим.',
  'Ключовий гравець': 'Ти в центрі гри, а довіра ще не повна. Це виправне.',
  'Лідер команди': 'Хлопці йдуть за тобою. Хочу, щоб і я міг тобі так довіряти.',
};

// Кнопка «Скіли» зʼявляється лише там, де нема таймера: вихід із екрана з відліком зламав би годинник.
export const canOpen = (view) => !view.seconds || trial.timerOff();

// Усе, що малює екран, у вигляді простого обʼєкта. `state` — гра, `form` — форма створення героя.
export function summaryOf(state, form) {
  const hero = state.hero;
  const types = NUMBERS.roles[hero.role].t;
  const names = skillNames(hero);
  const start = startOf(state);
  const where = info(state); // сезон, вік, команда й норма цього сезону (у дорослій команді норма вища)
  // Порядок вершин — як на радарі створення героя: техніка, інтелект, фізичний акцент, Форма, Ментальність.
  const slots = ['tech', 'int', 'phys'].map((type) => ['sk1', 'sk2', 'sk3'].find((slot) => types[slot] === type));
  const axis = (key, name) => {
    const to = stepOf(state.stats[key]);
    const from = start ? stepOf(start[key]) : null;
    return { name, step: to, word: stepName(state.stats[key]), was: from !== null && from !== to ? stepName(start[key]) : null, dir: from === null ? 0 : Math.sign(to - from) };
  };
  const axes = [...slots.map((slot) => axis(slot, names[Number(slot.slice(2)) - 1])), axis('fit', 'Форма'), axis('ment', 'Ментальність')];
  const status = statusOf(state);
  const cool = stepOf(state.stats.trust) <= 1;
  return {
    emblem: letters(hero.name), name: hero.name,
    where: `${form.subposition} · ${hero.club} · ${where.team === 'adult' ? 'основна команда' : 'молодіжна команда'}`,
    names: axes.map((a) => a.name),
    axes, discipline: axis('disc', 'Дисципліна'),
    norm: where.norm, normName: where.team === 'adult' ? 'Норма основи' : 'Норма клубу', normAcc: where.team === 'adult' ? 'норму основи' : 'норму клубу',
    facts: [['Підпозиція', form.subposition], ['Фізичний акцент', hero.accent], ['Статус у команді', status || 'ще не визначено']],
    ladder: NUMBERS.season.statuses, status,
    coach: { name: castFor(hero).coach[''], quote: status ? (cool ? COACH_NOW_COOL : COACH_NOW)[status] : COACH_WAIT },
  };
}

const point = (i, value, scale = R / 100) => {
  const angle = (Math.PI * 2 * i) / 5;
  return [CX + scale * value * Math.sin(angle), CY - scale * value * Math.cos(angle)];
};
const ring = (value) => Array.from({ length: 5 }, (_, i) => point(i, value).map((n) => n.toFixed(1)).join(',')).join(' ');
const shape = (values) => values.map((value, i) => point(i, value).map((n) => n.toFixed(1)).join(',')).join(' ');

function radar(s) {
  const spokes = s.axes.map((_, i) => { const [x, y] = point(i, 100); return `<line x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('');
  const dots = s.axes.map((a, i) => { const [x, y] = point(i, AT[a.step]); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`; }).join('');
  const labels = s.axes.map((a, i) => {
    const [x, y] = point(i, 100, (R + 18) / 100);
    const dy = i === 0 ? -2 : i === 1 || i === 4 ? 4 : 14;
    return `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${ANCHOR[i]}">${esc(a.name)}</text>`;
  }).join('');
  const says = s.axes.map((a) => `${a.name} — ${a.word}`).join('; ');
  return `<svg class="skill-radar compact ev-radar" viewBox="-74 0 488 290" role="img" aria-label="Радар скілів: ${esc(says)}. Пунктир — ${esc(s.normName.toLowerCase())}.">
    <g class="radar-grid"><polygon points="${ring(100)}"/><polygon points="${ring(75)}"/><polygon points="${ring(50)}"/>${spokes}</g>
    <polygon class="radar-norm" points="${ring(s.norm)}"/>
    <polygon class="radar-player" points="${shape(s.axes.map((a) => AT[a.step]))}"/>
    <g class="radar-dots">${dots}</g><g class="radar-labels">${labels}</g>
  </svg>
  <div class="radar-legend"><span><i class="player"></i>Твої скіли</span><span><i class="norm"></i>${esc(s.normName)}</span></div>`;
}

export function skillsView(s) {
  const row = (a, hint) => `<div><span>${esc(a.name)}</span><strong>${a.word}</strong>${a.was ? `<small class="ev-moved ${a.dir > 0 ? 'up' : 'down'}">${a.dir > 0 ? '▲' : '▼'} було: ${a.was}</small>` : hint ? `<small>${hint}</small>` : ''}</div>`;
  const ladder = s.ladder.map((name) => `<i class="${name === s.status ? 'active' : ''}"${name === s.status ? ' aria-current="true"' : ''}>${esc(name)}</i>`).join('');
  const facts = s.facts.map(([label, value]) => `<div><span>${label}</span><strong>${esc(value)}</strong></div>`).join('');
  return `<section class="play-box ev-skills">
    <button type="button" class="breadcrumb ev-back" data-skills-back>← Назад до гри</button>
    <div class="skills-title"><div><span class="eyebrow">Профіль героя</span><h1 class="display">Скіли</h1><p class="lede">Радар показує, де ти сильніший за ${s.normAcc}, а де ні. На «Нормально» скіли видно словами, без чисел.</p></div><span class="difficulty-badge normal">Нормально</span></div>
    <article class="card hybrid-overview"><div class="player-summary"><div class="player-emblem pastel">${esc(s.emblem)}</div><div><span class="eyebrow">${esc(s.where)}</span><h2>${esc(s.name)}</h2><p>${s.names.map(esc).join(' · ')}</p></div></div>
      <div class="hybrid-radar"><div>${radar(s)}</div><div class="status-notes">${facts}</div></div></article>
    <div class="ev-skillgrid">
      <article class="skill-visibility-card normal"><header><span class="difficulty-badge normal">Скіли</span><small>слова-сходинки</small></header>
        <div class="visible-skill-list">${s.axes.map((a) => row(a)).join('')}<div class="discipline-row"><span>Дисципліна</span><strong>${s.discipline.word}</strong>${s.discipline.was ? `<small class="ev-moved ${s.discipline.dir > 0 ? 'up' : 'down'}">${s.discipline.dir > 0 ? '▲' : '▼'} було: ${s.discipline.was}</small>` : '<small>Твоя власна якість: словом, без числа.</small>'}</div></div></article>
      <article class="skill-visibility-card normal"><header><span class="difficulty-badge normal">Команда</span><small>чужа думка</small></header>
        <div class="coach-trust-card"><span>Статус у команді</span><strong>${esc(s.status || 'Ще не визначено')}</strong>
          <div class="team-status-ladder ev-ladder" role="img" aria-label="Статус у команді: ${esc(s.status || 'ще не визначено')}">${ladder}</div>
          <blockquote class="ev-coach"><p>«${esc(s.coach.quote)}»</p><cite>${esc(s.coach.name)}, тренер</cite></blockquote></div></article>
    </div>
    <article class="card trust-rule"><strong>Довіра тренера — чужа думка, не твій показник.</strong><p>Її видно лише як статус у команді й слова тренера. Ні числа, ні шкали, ні прогрес-бару.</p></article>
  </section>`;
}

// Адаптер для пробного сезону: `current` — збережена проба (`trial.get()`).
export const render = (current) => skillsView(summaryOf(current.game, current.form));
