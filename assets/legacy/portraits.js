// Портрети постійних людей «Силуети» (макет №4, прийнято 15.12, виправлено нами): постать без обличчя + круглий значок із символом ролі.
// Портрет належить РОЛІ, а не імені: імена в грі згодом змінюватимуться («Свої люди»), символ лишається. Капітан і заступник — один портрет (Ігор).
// Сім різних за КОНТУРОМ символів (не лише за кольором): свисток, два кільця, зірка, хрест, блискавка, паросток, портфель.
// Чиста функція без DOM; лише інлайн-SVG (нових шрифтів і картинок немає). Ключі — ті самі, що в `kit.js → PERSON_ROLE` (партнер = `mate`).
import { esc } from './kit.js';

// Символ малюється в квадраті ±6 навколо центра значка (0,0): світлий по темному диску.
export const GLYPHS = {
  coach: '<circle class="ra-fill" cx="-1.6" cy="1.6" r="4.2"/><path class="ra-fill" d="M1.6-3.4H6.4a1 1 0 0 1 1 1v2.2a1 1 0 0 1-1 1H2.2z"/><circle class="ra-cut" cx="-1.6" cy="1.6" r="1.5"/>',
  mate: '<circle class="ra-line" cx="-2.5" cy="0" r="3.7"/><circle class="ra-line" cx="2.5" cy="0" r="3.7"/>',
  captain: '<path class="ra-fill" d="m0-6.6 1.8 3.9 4.3.5-3.2 2.9.9 4.2L0 2.7-3.8 4.9l.9-4.2-3.2-2.9 4.3-.5z"/>',
  doctor: '<path class="ra-fill" d="M-1.9-6.2h3.8v4.3h4.3v3.8H1.9v4.3h-3.8V1.9h-4.3v-3.8h4.3z"/>',
  rival: '<path class="ra-fill" d="M2.2-6.6-4.4.8h3.6L-2 6.6 4.6-1.4H1z"/>',
  newcomer: '<path class="ra-line" d="M0 6.2V-.4"/><path class="ra-fill" d="M0-.4C0-3.9 2.2-5.8 6-5.8 6-2.2 4-.4 0-.4Z"/><path class="ra-fill" d="M0 2.8C0 .1-1.8-1.5-5-1.5-5 1.2-3.4 2.8 0 2.8Z"/>',
  agent: '<path class="ra-line ra-thin" d="M-2.4-2.6v-1.7a1 1 0 0 1 1-1h2.8a1 1 0 0 1 1 1v1.7"/><rect class="ra-fill" x="-6.2" y="-2.6" width="12.4" height="9" rx="1.6"/><path class="ra-cutline" d="M-6.2 1.2h12.4"/>',
};

export const ROLE_KEYS = Object.keys(GLYPHS);

// `key` — роль (`coach`, `mate`, `captain`, `doctor`, `rival`, `newcomer`, `agent`); `label` — підпис для екранного читача («тренер», «заступник» …).
export function avatar(key, label) {
  const glyph = GLYPHS[key];
  if (!glyph) return '';
  return `<span class="role-avatar role-${key}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 36 36" aria-hidden="true">`
    + '<g class="ra-fig"><circle cx="18" cy="8" r="5.2"/><path d="M4.5 36c0-8 5.2-12.5 13.5-12.5S31.5 28 31.5 36z"/></g>'
    + `<circle class="ra-disc" cx="18" cy="23.8" r="11.5"/><g transform="translate(18 23.8) scale(1.22)">${glyph}</g></svg></span>`;
}
