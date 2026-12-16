// «Підсумок» завершеної кар'єри чи переграшу зі списку «Попередні кар'єри» (16.12; макет №1 «career-replay» ставить кнопку в картці, у рядку переграшу й на сторінці зупинок; слово Богдана 16.12: «той самий підсумок, що в кінці гри»).
// Екран той самий, що гравець бачив наприкінці: «Кар'єру завершено» (завершив у 21, `scr-report.js`) чи «Підсумок етапу» (завершив у 26, `scr-stage.js`), лише для перегляду, без дій гри.
// Дані — «заморожений» екран у архіві (`rec.summary` / `rec.replays[<вік>].summary`, `game/replay.js`); без нього кнопки в списку нема (кар'єра, зіграна до цієї зміни).
import { fullName, shell } from './kit.js';
import * as trial from './trial.js';
import * as report from './scr-report.js';
import * as stage from './scr-stage.js';
import { summaryOf } from './game/replay.js';

const panel = (title, text) => shell(`<div class="content compact"><article class="card state-panel"><h2>${title}</h2><p>${text}</p><button type="button" class="button" data-go="#home">До кар’єр</button></article></div>`);

export function render({ route }) {
  const rec = trial.record(route.rid);
  const view = rec ? summaryOf(rec, route.from || null) : null;
  if (!view) return panel('Такого підсумку нема', 'Для цієї кар’єри він не збережений.');
  try {
    // Екрани беруть з «поточної проби» лише імʼя й клуб героя та форму створення (амплуа): збираємо їх із запису.
    const current = { game: { hero: { name: fullName(rec.form), club: view.club } }, form: rec.form };
    const body = view.type === 'stage' ? stage.render(view, current, { archive: true }) : report.careerReport(view, current, { archive: true });
    return shell(`<div class="content compact rp-sum"><a class="breadcrumb" href="#home">Мої історії</a>${body}</div>`);
  } catch (error) {
    console.error(error);
    return panel('Підсумок не відкрився', 'Збережений підсумок не вдалося показати.');
  }
}
