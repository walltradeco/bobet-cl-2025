// Спільні шматки екранів Legacy Mode (розмітка з макета ChatGPT 26.11_v5).
import { NUMBERS } from './game/data-numbers.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const fullName = (hero) => [hero.firstName, hero.lastName].map((s) => (s || '').trim()).filter(Boolean).join(' ');
export const initials = (hero) => [hero.firstName, hero.lastName].map((s) => (s || '').trim().charAt(0)).join('').toUpperCase() || '17';

export function shell(content) {
  return `<div class="legacy-shell">
    <header class="legacy-topbar"><div class="legacy-topbar__inner">
      <button type="button" class="wordmark-link" data-go="#home" aria-label="Головна Football Legacy"><span class="legacy-wordmark"><b>Choice</b></span></button><span class="stage-badge">STAGE</span>
      <a class="topbar-link" href="#catalog">Усі світи</a>
    </div></header>${content}
  </div>`;
}

// Формулювання залежить від перемикача «Реальні імена» (№265).
export function disclaimerText(realNames) {
  return realNames
    ? 'Вигадана історія: події й репліки вигадані, збіги випадкові. Клуби реальні; реальні люди з’являються лише в нейтральних і добрих сценах.'
    : 'Вигадана історія: герої й події вигадані, збіги випадкові. Клуби — реальні, люди — ні.';
}

export function disclaimer(realNames) {
  return `<p class="disclaimer">${disclaimerText(realNames)}</p>`;
}

export function medal(icon = '★', level = 'gold', extra = '') {
  const colors = { bronze: ['#7f5d42', '#b98155'], silver: ['#758181', '#bec9c7'], gold: ['#8f6a18', '#F4C430'], legend: ['#66548d', '#A98FDB'] };
  const c = colors[level] || colors.gold;
  const id = `g-${icon.codePointAt(0)}-${level}`;
  return `<div class="medal ${extra}"><svg viewBox="0 0 80 92" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient></defs><path d="M21 5h38l-6 24H27z" fill="${c[0]}" opacity=".9"/><path d="M40 20 68 35v32L40 85 12 67V35z" fill="url(#${id})" stroke="rgba(255,255,255,.35)" stroke-width="2"/><path d="M40 28 60 39v23L40 76 20 62V39z" fill="rgba(10,15,12,.28)"/><text x="40" y="59" text-anchor="middle" font-size="24" font-family="Onest" fill="#fff">${icon}</text></svg></div>`;
}

export const heroSvg = () => `<svg viewBox="0 0 120 170" aria-hidden="true"><circle cx="60" cy="36" r="25" fill="var(--accent)"/><path d="M27 76q33-25 66 0l13 80H14z" fill="var(--accent)" opacity=".8"/><path d="M31 83 8 128l18 8 21-44M89 83l23 45-18 8-21-44" fill="var(--accent)" opacity=".65"/><text x="60" y="125" text-anchor="middle" font-family="IBM Plex Mono" font-size="28" font-weight="700" fill="var(--accent-ink)">17</text></svg>`;

export const soonCard = (icon, title, text) => `<article class="card mode-card soon"><span class="badge">Скоро</span><div class="mode-icon">${icon}</div><h3>${title}</h3><p>${text}</p></article>`;
export const achievementMini = ([icon, title, status, level, extra]) => `<div class="achievement-mini">${medal(icon, level, extra)}<strong>${title}</strong><small>${status}</small></div>`;
export const rule = (n, title, text) => `<div class="rule-row"><span class="rule-num">${n}</span><div><strong>${title}</strong><p>${text}</p></div></div>`;

export const difficultyClass = (name) => ({ 'Легко': 'easy', 'Нормально': 'normal', 'Складно': 'hard' }[name] || 'normal');

// Стани «завантаження» й «помилка». Повертає null, якщо екран звичайний.
export function statePanel(view) {
  if (view === 'loading') return shell(`<div class="content"><div class="state-panel"><span class="eyebrow">Завантажуємо</span><div class="skeleton" style="width:45%;margin:auto"></div><div class="skeleton-grid">${'<div class="skeleton-card"><div class="skeleton"></div><div class="skeleton" style="width:70%"></div></div>'.repeat(3)}</div></div></div>`);
  if (view === 'error') return shell(`<div class="content"><article class="card state-panel"><span class="eyebrow danger-text">Не вдалося завантажити</span><h2>Щось пішло не так</h2><p>Перевір з’єднання й спробуй ще раз. Твій прогрес збережено.</p><button type="button" class="button" data-retry>Спробувати ще</button></article></div>`);
  return null;
}

// ===== Спільне для екранів проби: картки подій, звіт сезону, «Скіли» (№870 і далі) =====
export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Гроші (у грі — мільйони євро) людською мовою: «49 тис. €», «1,3 млн €», «124 млн €».
export const money = (m) => (m < 0.9995 ? `${Math.round(m * 1000)} тис. €` : `${String(m >= 99.95 ? Math.round(m) : Math.round(m * 10) / 10).replace('.', ',')} млн €`);
// «1 матч», «3 матчі», «21 матч».
export const plural = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many}`;
// Лише слово при числі — для плиток, де число стоїть окремо: «1 гол», «3 голи», «5 голів».
export const pluralWord = (n, one, few, many) => plural(n, one, few, many).slice(String(n).length + 1);
// «17 років», «21 рік», «22 роки».
export const years = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'рік' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'роки' : 'років'}`;
export const tag = (kind, text) => `<span class="play-tag ${kind}">${text}</span>`;
export const nextButton = (label) => `<button type="button" class="button play-next" data-next>${label}</button>`;

// ===== Відкат вибору (№478, №540, №725; макет №2 «decision-undo», прийнято 15.12) =====
// `u` — `trial.undoInfo()`. Блок стоїть під головною кнопкою наслідку й є лише там, де відкат бодай колись можливий: на «Складно» його в розмітці нема взагалі.
const UNDO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5"/><path d="M5 12h8a6 6 0 0 1 6 6"/></svg>';
export const undoBlock = (u) => (u?.show
  ? `<div class="undo-action"><button type="button" class="undo-button" data-undo-ask aria-describedby="undoLeft"${u.can ? '' : ' aria-disabled="true"'}>${UNDO_ICON}<span>${u.missed ? 'Повернути вибір' : 'Змінити вибір'}</span></button><small id="undoLeft">Відкат: ${u.left} із ${u.limit}</small></div>`
  : '');
// Тиха позначка над повторним вибором: живе, поки гравець не зробив новий вибір.
export const undoNote = (u) => (u?.again ? `<p class="used-note" role="status">${UNDO_ICON}<span>Відкат використано</span></p>` : '');
// Підтвердження: шторка поверх екрана (на телефоні знизу).
export const undoSheet = () => `<div class="undo-scrim"><section class="undo-sheet" role="dialog" aria-modal="true" aria-labelledby="undoTitle"><span class="undo-sheet-icon">${UNDO_ICON}</span><h2 id="undoTitle">Повернутися до вибору?</h2><p>Це використає один відкат.</p><div class="undo-sheet-actions"><button type="button" class="button" data-undo-go>Повернутися</button><button type="button" class="button secondary" data-undo-close>Лишити як є</button></div></section></div>`;

// Шість сходинок показників (№118, назви — №286): на «Нормально» гравець бачить слово, а не число.
export const STEPS = ['Криза', 'Тривога', 'Рівно', 'Добре', 'Відмінно', 'Еліта'];
export const stepOf = (value) => (value >= 90 ? 5 : value >= 75 ? 4 : value >= 60 ? 3 : value >= 45 ? 2 : value >= 30 ? 1 : 0);
export const stepName = (value) => STEPS[stepOf(value)];

// Люди з тексту картки: позначка → як підписати.
export const PERSON_ROLE = { coach: 'тренер', mate: 'партнер', captain: 'капітан', doctor: 'лікарка', rival: 'конкурент', newcomer: 'новачок', agent: 'агент' };
// Підпис ролі: коли пов'язка в самого героя (крок В, хвиля 1), Ігор лишається поруч заступником (Богдан 12.12, Q2).
export const roleOf = (key, deputy) => (key === 'captain' && deputy ? 'заступник' : PERSON_ROLE[key]);
// «1 сезон», «2 сезони», «5 сезонів» — як `years`.
export const seasons = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'сезон' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'сезони' : 'сезонів'}`;
// «Капітан · Барселона · 3 сезони» — один рядок на клуб, де герой носив пов'язку (клуб у називному, Богдан 13.12). `lines` — `game.captain.lines`.
export const captainLine = (l) => `Капітан · ${l.short} · ${seasons(l.seasons)}`;
// Дві літери для портрета: «Марко Черненко» → МЧ, «Савчук» → СА.
export const letters = (name) => {
  const words = String(name).split(/\s+/).map((w) => w.replace(/[^А-ЯІЇЄҐа-яіїєґA-Za-z]/g, '')).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '').slice(0, 2)).toUpperCase();
};

// Статус у команді (шість щаблів, №450): гра фіксує його після четвертої картки; раніше — `null`.
// Довіра тренера — ніколи не число й не шкала: гравцю її замінюють статус і слова тренера.
export const statusOf = (state) => (state.season.base ? NUMBERS.season.statuses[state.season.base.rung] : null);
