// Позначка зрушення на скілі й на «Рейтингу» (макет №4, частина A, прийнято 15.12; у грі цифри лишаються — рішення №888).
// «Було» — показник на початку сезону (`state.season.start`), «зараз» — поточний. Нового поля в стані нема.
// Правило: позначки нема, якщо нема з чим порівнювати або ціле число не змінилось; інакше стрілка за напрямом (↑ / ↓),
// подвійна — якщо змінилась і сходинка (кроки 2 і більше; більше двох не множимо), поруч «було: 58», а коли змінилась СХОДИНКА, дописується її слово («було: 58 · Рівно»).
// Чиста логіка без DOM (перевіряється в `tools/stories_game_check.py`, розділ 28).
import { STEPS, stepOf } from './kit.js';

// `from`, `to` — показники як у стані (можуть бути дробові): напрям і «було» — за округленим числом, що бачить гравець, сходинки — за тим самим словом, що біля числа (`stepName`).
export function moveOf(from, to) {
  if (from === null || from === undefined || to === null || to === undefined) return null;
  const was = Math.round(from);
  const now = Math.round(to);
  if (was === now) return null;
  const crossed = stepOf(to) - stepOf(from);
  return { dir: now > was ? 1 : -1, steps: Math.min(2, Math.abs(crossed)), was, word: crossed ? STEPS[stepOf(from)] : null };
}

// Слова лише для екранних читачів (візуально прихований префікс): колір і стрілка не єдині носії змісту.
export const SAID = {
  up: ['виріс', 'піднявся на сходинку', 'піднявся на дві сходинки'],
  down: ['просів', 'опустився на сходинку', 'опустився на дві сходинки'],
};

const ARROW = '<path d="M13 15V5m0 0-4 4m4-4 4 4"/>';
const ARROW_SECOND = '<path d="M6 12V5m0 0L3 8m3-3 3 3"/>';

export function markHtml(move) {
  if (!move) return '';
  const name = move.dir > 0 ? 'up' : 'down';
  const svg = `<svg viewBox="0 0 20 20" aria-hidden="true"${move.dir < 0 ? ' class="shift-flip"' : ''}>${ARROW}${move.steps === 2 ? ARROW_SECOND : ''}</svg>`;
  return `<span class="skill-delta skill-delta--${name}">${svg}<span class="sr-say">${SAID[name][move.steps]}, </span><span class="skill-delta__was">було: ${move.was}${move.word ? ` · ${move.word}` : ''}</span></span>`;
}
