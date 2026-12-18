// «Скіли» героя: екран «Матриця скілів» з макета ChatGPT («Нормально») у пробі (№872).
// Радар із пунктиром «норма клубу», скіли цифрами (10.12, №888), загальний рейтинг, статус у команді й репліка тренера.
// Довіра тренера — лише статусом і словами (№450). Багатосезонні дані пізніше можна подавати в `skillsView`.
import { NUMBERS } from './game/data-numbers.js';
import { castFor } from './game/cast.js';
import { info } from './game/season.js';
import { skillNames } from './game/match.js';
import * as trial from './trial.js';
import { esc, letters, stepName, stepOf, statusOf } from './kit.js';
import { num0, ratingOf, startOf } from './scr-report.js';
import { NAMES as PRIV, TEXTS as PRIV_TEXT } from './game/privileges.js';
import { shield } from './scr-privilege.js';
import { markHtml, moveOf } from './shift.js';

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
    const to = num0(state.stats[key]);
    const perk = state.career.privs?.[key];                       // привілей цього показника (крок В): `on` — діє, інакше загублений
    // Зрушення від початку сезону (макет №4, частина A): `move` — null, якщо нема з чим порівнювати чи число не змінилось (`shift.js`)
    return { key, name, perk: perk && perk.on ? PRIV[perk.key] : null, value: to, word: stepName(state.stats[key]), move: start ? moveOf(start[key], state.stats[key]) : null };
  };
  const axes = [...slots.map((slot) => axis(slot, names[Number(slot.slice(2)) - 1])), axis('fit', 'Форма'), axis('ment', 'Ментальність')];
  const status = statusOf(state);
  const cool = stepOf(state.stats.trust) <= 1;
  // Після 4-ї картки рейтинг сезону вже зафіксований грою (той самий, що у звіті й підсумку кар'єри), раніше — рахуємо наживо.
  const rating = state.season.base ? state.season.base.rating : ratingOf(hero.role, state.stats, state.career.seed);
  const ratingWas = start ? ratingOf(hero.role, start, state.career.seed) : null;
  return {
    emblem: letters(hero.name), name: hero.name,
    where: `${form.subposition} · ${hero.club} · ${where.team === 'adult' ? 'основна команда' : where.team === 'second' ? `друга команда «${where.second}»` : 'молодіжна команда'}`,
    names: axes.map((a) => a.name),
    privs: [...axes].map((a) => ({ stat: a.name, ...(state.career.privs?.[a.key] || {}) })).filter((p) => p.key).map((p) => ({ name: PRIV[p.key], text: PRIV_TEXT[p.key], stat: p.stat, on: p.on })),
    axes, discipline: axis('disc', 'Дисципліна'), rating, ratingMove: ratingWas === null ? null : moveOf(ratingWas, rating),
    norm: where.norm, normName: { adult: 'Тобі треба для основи', second: 'Тобі треба в другій команді', youth: 'Тобі треба в молодіжці' }[where.team],
    facts: [['Підпозиція', form.subposition], ['Фізичний акцент', hero.accent], ['Статус у команді', status || 'ще не визначено'],
      ...(where.team === 'youth' ? [] : [
        ...(where.team === 'second' || where.full > where.need ? [['Рівень основи', String(Math.round(where.full))]] : []),
        ['Тобі треба для основи', String(Math.round(where.need))],
      ]),
      ...(where.team === 'second' ? [['Тобі треба в другій команді', String(Math.round(where.norm))]] : [])],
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
  const dots = s.axes.map((a, i) => { const [x, y] = point(i, a.value); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`; }).join('');
  const labels = s.axes.map((a, i) => {
    const [x, y] = point(i, 100, (R + 18) / 100);
    const dy = i === 0 ? -2 : i === 1 || i === 4 ? 4 : 14;
    return `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${ANCHOR[i]}">${esc(a.name)}</text>`;
  }).join('');
  const says = s.axes.map((a) => `${a.name} — ${a.value}`).join('; ');
  return `<svg class="skill-radar compact ev-radar" viewBox="-74 0 488 290" role="img" aria-label="Радар скілів: ${esc(says)}. Пунктир — ${esc(s.normName.toLowerCase())}.">
    <g class="radar-grid"><polygon points="${ring(100)}"/><polygon points="${ring(75)}"/><polygon points="${ring(50)}"/>${spokes}</g>
    <polygon class="radar-norm" points="${ring(s.norm)}"/>
    <polygon class="radar-player" points="${shape(s.axes.map((a) => a.value))}"/>
    <g class="radar-dots">${dots}</g><g class="radar-labels">${labels}</g>
  </svg>
  <div class="radar-legend"><span><i class="player"></i>Твої скіли</span><span><i class="norm"></i>${esc(s.normName)}</span></div>`;
}

export function skillsView(s) {
  // Рядок скіла за макетом №4: ліворуч назва й позначка зрушення, праворуч число і слово сходинки; «твоя власна якість» — окремим рядком знизу.
  const row = (a, hint = '') => `<div class="skill-line"><div class="skill-name"><span>${esc(a.name)}${a.perk ? `<i class="priv-pin" title="Привілей: ${esc(a.perk)}">${shield}</i>` : ''}</span>${markHtml(a.move)}</div><div class="skill-level"><strong>${a.value}</strong><small>${a.word}</small></div>${hint ? `<small class="skill-hint">${hint}</small>` : ''}</div>`;
  const ladder = s.ladder.map((name) => `<i class="${name === s.status ? 'active' : ''}"${name === s.status ? ' aria-current="true"' : ''}>${esc(name)}</i>`).join('');
  const facts = s.facts.map(([label, value]) => `<div><span>${label}</span><strong>${esc(value)}</strong></div>`).join('');
  return `<section class="play-box ev-skills">
    <button type="button" class="breadcrumb ev-back" data-skills-back>← Назад до гри</button>
    <div class="skills-title"><div><span class="eyebrow">Профіль героя</span><h1 class="display">Скіли</h1><p class="lede">Пунктир на радарі — «тобі треба»: видно, де ти вище нього, а де нижче.</p></div><span class="difficulty-badge normal">Нормально</span></div>
    <article class="card hybrid-overview"><div class="player-summary"><div class="player-emblem pastel">${esc(s.emblem)}</div><div><span class="eyebrow">${esc(s.where)}</span><h2>${esc(s.name)}</h2><p>${s.names.map(esc).join(' · ')}</p></div><div class="overall"><span>Рейтинг</span><strong>${s.rating}</strong>${markHtml(s.ratingMove)}</div></div>
      ${s.rating >= 90 ? '<p class="play-note">Понад 90 рейтинг росте дуже повільно, навіть коли скіли ростуть: 91 — звичайна межа, вище 94 не буває.</p>' : ''}
      <div class="hybrid-radar"><div>${radar(s)}</div><div class="status-notes">${facts}</div></div></article>
    <div class="ev-skillgrid">
      <article class="skill-visibility-card normal"><header><span class="difficulty-badge normal">Скіли</span><small>цифри від 0 до 100</small></header>
        <div class="visible-skill-list">${s.axes.map((x) => row(x)).join('')}${row(s.discipline, 'твоя власна якість')}</div></article>
      <article class="skill-visibility-card normal"><header><span class="difficulty-badge normal">Команда</span><small>чужа думка</small></header>
        <div class="coach-trust-card"><span>Статус у команді</span><strong>${esc(s.status || 'Ще не визначено')}</strong>
          <div class="team-status-ladder ev-ladder" role="img" aria-label="Статус у команді: ${esc(s.status || 'ще не визначено')}">${ladder}</div>
          <blockquote class="ev-coach"><p>«${esc(s.coach.quote)}»</p><cite>${esc(s.coach.name)}, тренер</cite></blockquote></div></article>
    </div>
    ${s.privs.length ? `<article class="card ev-privileges"><span class="eyebrow">Привілеї</span><div class="priv-list">${s.privs.map((p) => `<div class="priv-row${p.on ? '' : ' is-off'}"><span class="priv-pin">${shield}</span><div><strong>${esc(p.name)}</strong><p>${esc(p.text)}</p>${p.on ? '' : `<small>Не діє: показник «${esc(p.stat)}» має знову дійти до 90.</small>`}</div></div>`).join('')}</div></article>` : ''}
    <article class="card trust-rule"><strong>Довіра тренера — чужа думка, не твій показник.</strong><p>Її видно лише як статус у команді й слова тренера. Ні числа, ні шкали, ні прогрес-бару.</p></article>
  </section>`;
}

// Адаптер для пробного сезону: `current` — збережена проба (`trial.get()`).
export const render = (current) => skillsView(summaryOf(current.game, current.form));
