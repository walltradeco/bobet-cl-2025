// Екрани збереження (крок 2б плану збереження в базі під профілем, 17.12): що бачить гравець, коли гра зберігає, не може зберегти чи не може відкрити
// збереження. Тексти («прямі») і вигляд Богдан обрав 17.12 за макетом. Правила збереження — у `saver.js` / `trial.js`; тут лише показ і замок на кнопки
// гри, доки хід не підтверджено (рішення Р5: гра чекає на зв'язок). При імпорті нічого не чіпає.
import * as trial from './trial.js';
import { shell } from './kit.js';

export const PILL_AFTER = 400; // мс: швидкий запис значка «Зберігаю…» не показує

export const TEXT = {
  loading: 'Відкриваю твою кар’єру',
  saving: 'Зберігаю…',
  retry: 'Спробувати ще',
  offline: { title: 'Немає зв’язку', text: 'Цей хід ще не збережено. Гра чекає.' },
  broken: { title: 'Не вдалося зберегти', text: 'Цей хід ще не збережено. Спробуй ще раз. Якщо не виходить, онови сторінку: гра вернеться до останнього збереженого ходу.' },
  conflict: 'Гру оновлено з іншого пристрою. Твій останній вибір не зараховано.',
  damaged: { eyebrow: 'Збереження', title: 'Кар’єра не відкривається', text: 'Нічого не стерто. Якщо почнеш нову, пошкоджене відкладемо вбік.', fresh: 'Почати нову кар’єру' },
  unreachable: { eyebrow: 'Збереження', title: 'Немає зв’язку', text: 'Не вдалося відкрити гру. Спробуй ще раз.' },
};

// Стан черги (`trial.sync().status`) → що показати. `shown` — банер, який уже на екрані: поки йде повтор, він лишається (а не блимає значком).
// → { blocked: кнопки гри не тиснуться, pill: значок «Зберігаю…», banner: null | 'offline' | 'broken', busy: повтор іде }
export function viewOf(status, shown = null) {
  if (status === 'offline' || status === 'broken') return { blocked: true, pill: false, banner: status, busy: false };
  if (status === 'saving') return shown ? { blocked: true, pill: false, banner: shown, busy: true } : { blocked: true, pill: true, banner: null, busy: false };
  return { blocked: status !== 'idle', pill: false, banner: null, busy: false };      // 'conflict' вирішується одразу: до того нічого не тиснеться
}

// Значок, банер і замок. Елементи — поза `#app`, тож перемальовування екранів їх не чіпає.
export function mountSaveUi({ app, delay = PILL_AFTER }) {
  const pill = document.createElement('div');
  pill.className = 'save-pill';
  pill.setAttribute('role', 'status');
  pill.hidden = true;
  pill.innerHTML = `<i aria-hidden="true"></i>${TEXT.saving}`;
  const banner = document.createElement('div');
  banner.className = 'save-bar';
  banner.setAttribute('role', 'alert');
  banner.hidden = true;
  document.body.append(pill, banner);

  let blocked = false;
  let shown = null;
  let timer = 0;

  // Перехоплення до обробників екранів (вони висять на елементах усередині `#app`); клавіші Enter і пробіл теж дають `click`.
  document.addEventListener('click', (event) => {
    if (!blocked || !app.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  banner.addEventListener('click', (event) => { if (event.target.closest('[data-save-retry]')) trial.retry(); });

  function show(status) {
    const view = viewOf(status, shown);
    blocked = view.blocked;
    app.classList.toggle('save-blocked', Boolean(view.banner));

    if (!view.pill) {
      window.clearTimeout(timer);
      timer = 0;
      pill.hidden = true;
    } else if (!timer && pill.hidden) {
      timer = window.setTimeout(() => { timer = 0; pill.hidden = false; }, delay);
    }

    if (!view.banner) {
      banner.hidden = true;
      banner.innerHTML = '';
    } else {
      const fresh = view.banner !== shown || banner.hidden;
      if (fresh) banner.innerHTML = `<div><strong>${TEXT[view.banner].title}</strong><p>${TEXT[view.banner].text}</p></div><button type="button" class="button" data-save-retry>${TEXT.retry}</button>`;
      banner.hidden = false;
      const button = banner.querySelector('button');
      button.disabled = view.busy;
      button.textContent = view.busy ? TEXT.saving : TEXT.retry;
      if (!view.busy) button.focus({ preventScroll: true });
    }
    shown = view.banner;
  }

  trial.onSync((event) => { if (event.type === 'status') show(event.status); });
  show(trial.sync().status);
}

// ===== Екрани старту =====
export const loadingScreen = () => shell(`<div class="content"><div class="state-panel"><span class="eyebrow">${TEXT.loading}</span><div class="skeleton" style="width:45%;margin:auto"></div><div class="skeleton-grid">${'<div class="skeleton-card"><div class="skeleton"></div><div class="skeleton" style="width:70%"></div></div>'.repeat(3)}</div></div></div>`);

const stateCard = ({ eyebrow, title, text }, actions) => shell(`<div class="content"><article class="card state-panel save-state"><span class="eyebrow danger-text">${eyebrow}</span><h2>${title}</h2><p>${text}</p><div class="save-actions">${actions}</div></article></div>`);
export const damagedScreen = () => stateCard(TEXT.damaged, `<button type="button" class="button" data-save-again>${TEXT.retry}</button><button type="button" class="button secondary" data-save-fresh>${TEXT.damaged.fresh}</button>`);
export const unreachableScreen = () => stateCard(TEXT.unreachable, `<button type="button" class="button" data-save-again>${TEXT.retry}</button>`);

// Яку кнопку натиснуто: 'again' | 'fresh'.
const choose = (app) => new Promise((resolve) => {
  const on = (event) => {
    const button = event.target.closest('[data-save-again],[data-save-fresh]');
    if (!button) return;
    app.removeEventListener('click', on);
    resolve(button.hasAttribute('data-save-fresh') ? 'fresh' : 'again');
  };
  app.addEventListener('click', on);
});

// Старт сторінки: «Відкриваю…», тоді гра; пошкоджене чи нема зв'язку — чекаємо на вибір гравця й пробуємо знову. `actions` підставляють тести.
export async function openSave(app, actions = trial) {
  let action = actions.ready;
  for (;;) {
    app.innerHTML = loadingScreen();
    let result = null;
    try { result = await action(); } catch (error) { console.error(error); }
    if (result && !result.damaged) return result;
    app.innerHTML = result ? damagedScreen() : unreachableScreen();
    action = (await choose(app)) === 'fresh' ? actions.discardDamaged : actions.ready;
  }
}
