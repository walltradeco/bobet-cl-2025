// Екран «Привілей» (крок В, хвиля 1, 14.12): показник дійшов до 90 — гравець бере привілей. Макет ChatGPT 14.12 (`bobet/design/legacy-mode-chatgpt-25.11/privilege-captain/`),
// слова — як у макеті (питання А, 14.12), тексти привілеїв — `bobet/docs/STORIES-привілеї-тексти-13.12.md`. Три види: пара (Форма), 3/2/1 картка (навичка зі спільного набору), одна картка з
// «Прийняти» (Ментальність). Вибір — два кроки (картка, потім «Далі»), крім єдиної картки: там одразу «Прийняти». Вибір, що ще не зроблено, живе лише на екрані (`picked`, його веде `scr-play.js`).
import { NUMBERS } from './game/data-numbers.js';
import { esc, pluralWord } from './kit.js';

// «дійшов / дійшла / дійшло» за назвою показника (таблиця Claude 14.12: назви навичок — по ролях і акцентах, `demo.js`).
const REACHED = {
  'Удар': 'дійшов', 'Дриблінг': 'дійшов', 'Відбір': 'дійшов', 'Пас': 'дійшов',
  'Бачення': 'дійшло', 'Позиціювання': 'дійшло',
};
export const reached = (name) => REACHED[name] || 'дійшла';          // решта: Хладнокровність, Швидкість, Сила, Спритність, Витривалість, Гра головою, Форма, Ментальність

const STAT_NAME = { fit: 'Форма', ment: 'Ментальність' };
export const statName = (view) => STAT_NAME[view.stat] || view.skill;

const SHIELD = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 33 10v15L20 37 7 25V10Z"/><path d="m13 20 5 5 10-11"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
export const shield = SHIELD;

export function render(view, picked) {
  const name = statName(view);
  const single = view.options.length === 1;
  const card = (o) => {
    const on = picked === o.key;
    return `<button type="button" class="priv-option${on ? ' is-selected' : ''}${picked && !on ? ' is-faded' : ''}" data-priv-pick="${esc(o.key)}" aria-pressed="${on}">
      <span class="priv-option__icon">${on ? CHECK : SHIELD}</span><strong>${esc(o.name)}</strong><small>${esc(o.text)}</small></button>`;
  };
  const singleCard = (o) => `<div class="priv-option is-single"><span class="priv-option__icon">${SHIELD}</span><strong>${esc(o.name)}</strong><small>${esc(o.text)}</small></div>`;
  const more = view.left > 1 ? `<p class="priv-more">Після цього — ще ${view.left - 1} ${pluralWord(view.left - 1, 'вибір', 'вибори', 'виборів')}</p>` : '';
  return `<article class="card dialogue-scene play-box priv-screen">
    <div class="priv-mark">${SHIELD}</div>
    <span class="eyebrow">Привілей</span>
    <h1 class="play-title">${esc(name)} ${reached(name)} до ${NUMBERS.priv.at}</h1>
    <div class="priv-options count-${view.options.length}">${single ? singleCard(view.options[0]) : view.options.map(card).join('')}</div>
    ${single ? `<button type="button" class="button play-next" data-priv-go="${esc(view.options[0].key)}">Прийняти</button>`
      : picked ? `<button type="button" class="button play-next" data-priv-go="${esc(picked)}">Далі</button>` : ''}
    ${more}
  </article>`;
}
