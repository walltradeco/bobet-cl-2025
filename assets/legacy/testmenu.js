// Меню «Тест»: лише для тестової сторінки. Перед перенесенням на звичайний сайт прибрати цей файл і виклик в app.js.
import { DEMO_RUN, REAL_PLAYER_EXAMPLE } from './demo.js';
import * as trial from './trial.js';
import * as faults from './savefaults.js';

const DIFFICULTY_NAMES = ['Легко', 'Нормально', 'Складно'];
const SCREEN_LINKS = [['#catalog', 'Каталог'], ['#home', 'Головна'], ['#career', 'Кар’єра'], ['#play', 'Проба']];
const VIEWS = [['ready', 'Звичайний'], ['loading', 'Завантаження'], ['error', 'Помилка']];
const LINKS = [['ok', 'Нормально'], ['slow', 'Повільно'], ['offline', 'Нема зв’язку'], ['broken', 'Відмова']];
const SAVE_FAULTS = [['other', 'Зіграв інший пристрій'], ['slow-open', 'Оновити повільно'], ['offline-open', 'Оновити без зв’язку'], ['damage', 'Пошкодити'], ['repair', 'Полагодити назад']];

export function mountTestMenu(box, { state, activeRun, go, rerender, reset, steps }) {
  box.innerHTML = '<button type="button" class="test-toggle" aria-expanded="false" aria-controls="testPanel">Тест</button><div class="test-panel" id="testPanel" hidden></div>';
  const toggle = box.querySelector('.test-toggle');
  const panel = box.querySelector('.test-panel');

  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Закрити' : 'Тест';
  };

  const button = (action, value, label, pressed) => `<button type="button" data-test="${action}" data-value="${value}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;

  function refresh() {
    const difficulty = activeRun()?.difficulty ?? state.hero.difficulty;
    const here = location.hash || '#catalog';
    panel.innerHTML = `
      <h4>Проба: сильніший герой</h4><div>${button('boost', 'main', 'В основі', trial.get()?.boost === 'main')}${button('boost', 'star', 'Зірка', trial.get()?.boost === 'star')}</div>
      <h4>Проба: таймер</h4><div>${button('timer', '', trial.timerOff() ? 'Вимкнений' : 'Увімкнений', !trial.timerOff())}</div>
      <h4>Проба: відкати за сезон</h4><div>${DIFFICULTY_NAMES.map((name, i) => button('undo', name, `${name} · ${2 - i}`, trial.undoLevel() === name)).join('')}</div>
      <h4>Проба: збереження (екрани)</h4><div>${LINKS.map(([id, label]) => button('link', id, label, faults.getLink() === id)).join('')}</div><div>${SAVE_FAULTS.map(([id, label]) => button('fault', id, label)).join('')}</div>
      <p>Стан зв’язку видно після наступного ходу. «Зіграв інший пристрій» — теж зроби хід. Після «Пошкодити» натисни «Почати нову кар’єру», тоді «Полагодити назад».</p>
      <h4>Екрани</h4><div>${SCREEN_LINKS.map(([hash, label]) => button('go', hash, label, here === hash)).join('')}</div>
      <h4>Кроки створення</h4><div>${Array.from({ length: steps }, (_, i) => button('go', `#create/${i + 1}`, i + 1, here === `#create/${i + 1}`)).join('')}</div>
      <h4>Складність</h4><div>${DIFFICULTY_NAMES.map((name) => button('difficulty', name, name, difficulty === name)).join('')}</div>
      <h4>Гравець</h4><div>${button('player', 'run', 'Є кар’єра', Boolean(activeRun()))}${button('player', 'new', 'Новий гравець', state.newcomer)}</div>
      <h4>Стан (головна й кар’єра)</h4><div>${VIEWS.map(([id, label]) => button('view', id, label, state.view === id)).join('')}</div>
      <h4>Крок «Ім’я»</h4><div>${button('collision', '', 'Збіг із реальним')}${button('uncertain', '', 'Невпевнені форми', state.nameUncertain)}</div>
      <h4>Усе</h4><div>${button('reset', '', 'Стерти пробу й архів кар’єр')}</div>
      <p>Меню лише для тестової сторінки. Дані вигадані; проба зберігається лише в цьому браузері.</p>`;
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));

  panel.addEventListener('click', (event) => {
    const target = event.target.closest('[data-test]');
    if (!target) return;
    // Власні кнопки меню не мають долітати до загальних обробників сторінки.
    event.stopPropagation();
    const { test, value } = target.dataset;
    if (test === 'go') { setOpen(false); go(value); return; }
    if (test === 'reset') { setOpen(false); reset(); return; }
    if (test === 'collision') {
      const [firstName, lastName] = REAL_PLAYER_EXAMPLE.split(' ');
      Object.assign(state.hero, { firstName, lastName, realNames: true });
      state.nameUncertain = false;
      state.nameError = false;
      setOpen(false);
      go('#create/1');
      return;
    }
    if (test === 'boost') {
      if (!trial.get()) return;
      trial.boost(value);
    }
    if (test === 'link') faults.setLink(value);
    if (test === 'fault') {
      setOpen(false);
      if (value === 'other') faults.otherDevice();
      else if (value === 'damage') faults.damage();
      else if (value === 'repair') faults.repair();
      else faults.reloadWith(value === 'slow-open' ? 'slow' : 'offline');
      return;
    }
    if (test === 'timer') trial.toggleTimer();
    if (test === 'undo') trial.setUndoLevel(value);
    if (test === 'difficulty') {
      state.hero.difficulty = value;
      if (state.run) state.run.difficulty = value;
    }
    if (test === 'player') {
      state.newcomer = value === 'new';
      if (value === 'run' && !state.run) state.run = { ...DEMO_RUN, realNames: true };
    }
    if (test === 'view') state.view = value;
    if (test === 'uncertain') state.nameUncertain = !state.nameUncertain;
    rerender();
    panel.querySelector(`[data-test="${test}"][data-value="${CSS.escape(value)}"]`)?.focus();
  });

  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden) setOpen(false); });

  return { refresh };
}
