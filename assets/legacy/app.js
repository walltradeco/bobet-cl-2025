// Переходи між екранами, стан і спільні дії Legacy Mode (тестова сторінка). Пробний сезон — справжній, решта екранів — приклад.
import { NEW_HERO } from './demo.js';
import * as career from './scr-career.js';
import * as catalog from './scr-catalog.js';
import * as create from './scr-create.js';
import * as home from './scr-home.js';
import * as play from './scr-play.js';
import * as replayScreen from './scr-replay.js';
import * as summaryScreen from './scr-summary.js';
import * as trial from './trial.js';
import { mountTestMenu } from './testmenu.js';

// «key» — мітка для кольорів екрана (як у макеті).
const SCREENS = {
  catalog: { key: 'catalog', module: catalog },
  home: { key: 'hub', module: home },
  career: { key: 'mode', module: career },
  create: { key: 'create', module: create },
  play: { key: 'mode', module: play },
  replay: { key: 'mode', module: replayScreen },
  summary: { key: 'mode', module: summaryScreen },
};

// Спершу читаємо збереження (склад), потім малюємо: до цього гри в пам'яті ще нема.
const boot = await trial.ready();

const freshState = () => ({
  hero: { ...NEW_HERO },
  run: trial.runCard(),
  newcomer: !trial.get() && !trial.hasHistory(),
  view: 'ready', // ready | loading | error
  nameUncertain: false,
  nameError: false,
});

const state = freshState();
const app = document.getElementById('app');
const toastBox = document.getElementById('toast');
const modal = document.getElementById('modal');
let shownRoute = '';
let toastTimer = 0;
let modalReturn = null;

const activeRun = () => (state.newcomer ? null : state.run);

function parseRoute() {
  const [name, arg, arg2] = location.hash.replace(/^#/, '').split('/');
  if (name === 'replay' && arg) {                                        // #replay/<кар'єра> — зупинки; #replay/<кар'єра>/<вік> — шторка старту
    const from = Number.parseInt(arg2, 10) || 0;
    return { name, rid: arg, from, id: `replay/${arg}/${from}` };
  }
  if (name === 'summary' && arg) {                                       // #summary/<кар'єра> — підсумок оригіналу; #summary/<кар'єра>/<вік> — підсумок його переграшу з цієї зупинки
    const from = Number.parseInt(arg2, 10) || 0;
    return { name, rid: arg, from, id: `summary/${arg}/${from}` };
  }
  if (name === 'create') {
    const step = Math.min(create.STEPS, Math.max(1, Number.parseInt(arg, 10) || 1));
    return { name, step, id: `create/${step}` };
  }
  const known = Object.hasOwn(SCREENS, name) ? name : 'catalog';
  return { name: known, id: known };
}

// Щоб після перемальовування клавіатурний фокус лишався на тій самій кнопці.
function focusSelector(el) {
  if (!el || !app.contains(el)) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  const { choice, value, clubMode, flag, extra, rpToggle, rpMore } = el.dataset;
  if (rpToggle) return `[data-rp-toggle="${CSS.escape(rpToggle)}"]`;
  if (rpMore !== undefined) return '[data-rp-more]';
  if (choice) return `[data-choice="${CSS.escape(choice)}"][data-value="${CSS.escape(value)}"]`;
  if (clubMode) return `[data-club-mode="${CSS.escape(clubMode)}"]`;
  if (flag) return `[data-flag="${CSS.escape(flag)}"]`;
  if (extra) return `[data-extra="${CSS.escape(extra)}"]`;
  return null;
}

// `fresh` — той самий маршрут, але вже інший екран проби: вгору й фокус на вміст.
function render({ fresh = false } = {}) {
  play.stop();
  const card = trial.runCard();
  if (card) state.run = card;
  const route = parseRoute();
  // Поки йде проба, «Кар’єра» веде в неї, а не в приклад.
  if (route.name === 'career' && state.run?.trial) { location.replace('#play'); return; }
  const screen = SCREENS[route.name];
  const sameRoute = !fresh && route.id === shownRoute;
  const keepFocus = sameRoute ? focusSelector(document.activeElement) : null;
  const keepScroll = window.scrollY;
  const context = { state, activeRun, route, step: route.step, go, rerender: render, startCareer };


  document.body.dataset.screen = screen.key;
  app.innerHTML = screen.module.render(context);
  screen.module.bind?.(app, context);

  if (sameRoute) {
    window.scrollTo(0, keepScroll);
    if (keepFocus) app.querySelector(keepFocus)?.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, 0);
    if (shownRoute) app.focus({ preventScroll: true });
    hideToast();
  }
  shownRoute = route.id;
  menu.refresh();
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function hideToast() {
  window.clearTimeout(toastTimer);
  toastBox.classList.remove('show');
}

// Довший текст висить довше, щоб встигнути прочитати.
function toast(text) {
  hideToast();
  toastBox.textContent = text;
  toastBox.classList.add('show');
  toastTimer = window.setTimeout(hideToast, Math.max(3500, text.length * 70));
}

function startCareer() {
  trial.start(state.hero);
  state.newcomer = false;
  go('#play');
}

function openDropDialog(trigger) {
  modalReturn = trigger;
  const what = state.run?.replay ? 'Переграш зітреться. Спроба з цієї зупинки згорить і не повернеться. Стара кар’єра лишиться поруч.' : state.run?.trial ? 'Пробна кар’єра зітреться разом з усіма сезонами. Нова проба покаже інші рішення.' : 'Активне проходження завершиться без фінальної кінцівки. Вже отримані ачівки лишаться у профілі.';
  modal.innerHTML = '<section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><button type="button" class="icon-button modal-close" data-close-modal aria-label="Закрити">×</button><span class="eyebrow danger-text">Незворотна дія</span><h2 id="modalTitle">' + (state.run?.replay ? 'Точно кинути переграш?' : 'Точно кинути кар’єру?') + '</h2><p>' + what + '</p><div class="modal-actions"><button type="button" class="button danger" data-confirm-drop>Так, кинути</button><button type="button" class="button secondary" data-close-modal>Скасувати</button></div></section>';
  modal.hidden = false;
  app.inert = true;
  modal.querySelector('.modal-actions [data-close-modal]').focus();
}

function closeDialog() {
  if (modal.hidden) return;
  modal.hidden = true;
  modal.innerHTML = '';
  app.inert = false;
  if (modalReturn?.isConnected) modalReturn.focus();
  modalReturn = null;
}

document.addEventListener('click', (event) => {
  if (event.target === modal) { closeDialog(); return; }
  const target = event.target.closest('[data-go],[data-toast],[data-scroll],[data-retry],[data-drop],[data-close-modal],[data-confirm-drop]');
  if (!target) return;
  const data = target.dataset;
  if (data.go !== undefined) go(data.go);
  else if (data.toast !== undefined) toast(data.toast);
  else if (data.scroll !== undefined) {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(data.scroll)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  } else if (data.retry !== undefined) { state.view = 'ready'; render(); }
  else if (data.drop !== undefined) openDropDialog(target);
  else if (data.closeModal !== undefined) closeDialog();
  else if (data.confirmDrop !== undefined) {
    const wasReplay = Boolean(state.run?.replay);
    closeDialog();
    trial.drop();
    state.run = null;
    state.newcomer = !trial.hasHistory();                      // завершені кар’єри лишаються: головна показує їхній список, а не «перший вхід»
    state.hero = { ...NEW_HERO };
    go('#home');
    window.setTimeout(() => toast(wasReplay ? 'Переграш кинуто. Спробу з цієї зупинки витрачено.' : 'Кар’єру кинуто. Тепер можна почати нову.'), 60);
  }
});

document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeDialog(); });
toastBox.addEventListener('click', hideToast);
// Звичайний перехід за «#app» зламав би маршрути, тому лише переносимо фокус.
document.querySelector('.skip-link').addEventListener('click', (event) => { event.preventDefault(); app.focus(); });

const menu = mountTestMenu(document.getElementById('testMenu'), {
  state,
  activeRun,
  go,
  rerender: render,
  steps: create.STEPS,
  reset() { trial.wipe(); Object.assign(state, freshState()); closeDialog(); go('#catalog'); },
});

window.addEventListener('hashchange', () => { closeDialog(); render(); });
render();

// Збереження в тлі (крок 2а): чуже підтягнуто після конфлікту — перемалювати; не вдалося записати — сказати, що хід лишився лише на сторінці. Повні екрани для цього — крок 2б.
trial.onSync((event) => {
  if (event.type === 'reloaded') {
    state.run = trial.runCard();
    state.newcomer = !trial.get() && !trial.hasHistory();
    closeDialog();
    render({ fresh: true });
    toast('Гру оновлено з іншого пристрою.');
  } else if (event.type === 'status' && (event.status === 'offline' || event.status === 'broken')) {
    toast('Не вдалося зберегти. Хід лишився в пам’яті сторінки: не закривайте її.');
  }
});
if (boot.damaged) toast('Збереження не відкрилось і відкладене вбік. Гра почалась з чистого аркуша.');
