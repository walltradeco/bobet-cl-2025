// Картки подій у трьох виглядах макета ChatGPT («Сцени», 26.11): «Кадр», «Діалог», «Досьє» (№870) і наслідок як «реакція людини».
// Який вигляд — за видом картки (kind у data-cards.js): так погодив Богдан 09.12. Самих карток і правил гри це не торкається.
import { cardById } from './game/cards.js';
import { castFor } from './game/cast.js';
import { skillNames } from './game/match.js';
import * as trial from './trial.js';
import { esc, letters, nextButton, PERSON_ROLE, roleOf, statusOf, tag, undoBlock } from './kit.js';
import { avatar } from './portraits.js';

const LETTERS = 'ABCD';
const STAT_NAMES = { fit: 'Форма', ment: 'Ментальність', disc: 'Дисципліна', trust: 'Довіра тренера', rel: 'Стосунки в команді', pop: 'Популярність', rep: 'Репутація' };

// Вигляд за видом картки: переломні — «Кадр», розмови й стосунки — «Діалог», події кар'єри — «Досьє».
export const LOOK = {
  nat: 'frame', cup: 'frame', title: 'frame', own: 'frame', crisis: 'frame',
  day: 'dialogue', role: 'dialogue', rival: 'dialogue',
  pre: 'file', club: 'file', chance: 'file', trace: 'file',
};

// Що це за картка: підпис над текстом і напис на «кадрі».
const KIND = {
  nat: 'Збірна', cup: 'Кубок', title: 'Боротьба за титул', own: 'Фінал сезону', crisis: 'Криза',
  day: 'Звичайний день', role: 'Роль у команді', rival: 'Конкурент',
  pre: 'Збори', club: 'Зміни в клубі', chance: 'Нагода', trace: 'Відлуння',
};

const timerBox = (seconds) => (seconds && !trial.timerOff()
  ? `<div class="decision-timer" style="--left:100%"><span>Прочитай</span><b>00:${String(seconds).padStart(2, '0')}</b></div>`
  : '');

// Хто в сцені: людей беремо з позначок у тексті картки, у порядку появи (не більш як троє).
function people(cardId, hero, deputy) {
  const card = cardById.get(cardId);
  if (!card) return [];
  const cast = castFor(hero);
  const keys = [...new Set([...card.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].filter((k) => PERSON_ROLE[k]);
  return keys.slice(0, 3).map((key) => ({ key, name: cast[key][''], role: roleOf(key, deputy) }));
}

// Хто реагує в наслідку: перша людина, яку названо в тексті наслідку (у будь-якому відмінку); інакше — головна з картки.
function reactor(text, hero, fallback, deputy) {
  const cast = castFor(hero);
  let best = null;
  for (const key of Object.keys(PERSON_ROLE)) {
    for (const form of new Set(Object.values(cast[key]))) {
      const at = text.search(new RegExp(`(^|[^А-ЯІЇЄҐа-яіїєґ])${form}`));
      if (at >= 0 && (!best || at < best.at)) best = { at, key, name: cast[key][''], role: roleOf(key, deputy) };
    }
  }
  return best || fallback;
}

const choices = (view) => view.choices.map((c, i) => `<button type="button" class="scene-choice" data-pick="${i}"><b>${LETTERS[i]}</b><span><strong>${esc(c.text)}</strong><small>${esc(c.hint)}</small></span>${c.risk ? '<em class="play-risk">ризиковано</em>' : ''}</button>`).join('');
const hot = (view) => (view.seconds ? `<div class="hot-decision-head"><span class="hot-label">гаряче</span>${timerBox(view.seconds)}</div>` : '');
const cast = (list) => (list.length
  ? `<ul class="ev-cast" aria-label="Хто в сцені">${list.map((p) => `<li>${avatar(p.key, p.role)}<span><strong>${esc(p.name)}</strong><small>${p.role}</small></span></li>`).join('')}</ul>`
  : '');

// Картка після останнього матчу (11.12) підписана так, щоб було зрозуміло, чому вона йде за матчем.
const label = (view, kind) => (view.over && kind !== 'nat' ? 'Після останнього матчу' : KIND[kind]);
const after = (view) => (view.over ? (view.more ? 'Далі' : 'Підсумок сезону') : view.noMatch ? 'Далі' : 'До матчу');

// «Кадр»: сцена, підпис місця, справа — що навколо.
function frame(view, state, kind, list) {
  const speaker = list.length ? list.slice(0, 2).map((p) => `${p.name} · ${p.role}`).join('  /  ') : KIND[kind];
  const side = `<aside class="scene-side card"><span class="eyebrow">Що навколо</span>
    <div class="scene-fact"><span>Епізод</span><strong>${view.episode} з ${view.episodes}</strong></div>
    <div class="scene-fact"><span>Статус у команді</span><strong>${statusOf(state) || 'ще не визначено'}</strong></div>
    <div class="scene-fact"><span>Складність</span><strong>Нормально</strong></div>
    <p>Ризиковані відповіді позначені на кнопці. Чим це скінчиться, видно лише після вибору.</p></aside>`;
  return `<div class="scene-layout play-box ev-frame"><article class="card scene-main">
    <div class="scene-progress"><span>Епізод ${view.episode}/${view.episodes}</span><span>${label(view, kind)}</span></div>
    <div class="scene-dialogue"><span class="speaker">${esc(speaker.toUpperCase())}</span><h1>${esc(view.title)}</h1><p class="ev-text">${esc(view.text)}</p></div>
    ${hot(view)}<div class="scene-choices">${choices(view)}</div></article>${side}</div>`;
}

// «Діалог»: хто в сцені, текст, відповіді стопкою. Репліку героя перед вибором не показуємо (10.12, №885).
function dialogue(view, state, kind, list) {
  return `<article class="card dialogue-scene play-box ev-dialogue">
    <div class="scene-progress"><span>Епізод ${view.episode}/${view.episodes}</span><span>${label(view, kind)}</span></div>
    ${cast(list)}<h1 class="play-title">${esc(view.title)}</h1><p class="play-text">${esc(view.text)}</p>
    ${hot(view)}<div class="scene-choices stacked">${choices(view)}</div></article>`;
}

// «Досьє»: ліворуч аркуш події, праворуч — твоя відповідь.
function file(view, state, kind, list) {
  const context = [...list.map((p) => `${esc(p.name)} · ${p.role}`), ...(statusOf(state) ? [`Статус: ${statusOf(state)}`] : [])].map((t) => `<span>${t}</span>`).join('');
  return `<div class="dossier-scene play-box ev-file"><article class="card event-file">
    <span class="file-stamp">Епізод ${view.episode}/${view.episodes}</span><span class="eyebrow">${label(view, kind)}</span>
    <h1>${esc(view.title)}</h1><p class="event-lead">${esc(view.text)}</p><div class="event-context">${context}</div></article>
    <article class="card decision-file"><span class="eyebrow">Твоя відповідь</span>${hot(view)}<div class="scene-choices">${choices(view)}</div></article></div>`;
}

const LOOKS = { frame, dialogue, file };

export function card(view, state) {
  const kind = cardById.get(view.id).kind;
  return LOOKS[LOOK[kind]](view, state, kind, people(view.id, state.hero, view.deputy));
}

// Наслідок вибору: як відреагувала людина зі сцени. Зміни показників — словами зі стрілками, без чисел («Нормально»).
export function result(view, hero, state) {
  const list = people(state.season.card, hero, view.deputy);
  const who = reactor(view.text || '', hero, list[0], view.deputy);
  const statNames = { ...STAT_NAMES };
  skillNames(hero).forEach((name, i) => { statNames[`sk${i + 1}`] = name; });
  const effects = Object.entries(view.changes).map(([key, d]) => `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${esc(statNames[key] || key)}</span>`).join('');
  const head = `<div class="scene-progress"><span>Епізод ${view.episode}/${view.episodes}</span><span>Наслідок</span></div>`;
  if (view.missed) {
    return `<article class="card dialogue-scene play-box ev-result">${head}<div class="card missed-decision ev-missed"><span>не встиг</span><h3>Поки ти думав, вирішили без тебе.</h3><p>Ти лишився в тіні: обрано найпасивнішу відповідь.</p></div>${effects ? `<div class="play-effects">${effects}</div>` : ''}${nextButton(after(view))}${undoBlock(trial.undoInfo())}</article>`;
  }
  const kicker = who ? `Реакція · ${esc(who.name)}, ${who.role}` : 'Що з цього вийшло';
  const risk = view.risk ? tag(view.won ? 'good' : 'bad', view.won ? 'Ризик вдався' : 'Ризик не вдався') : '';
  return `<article class="card dialogue-scene play-box ev-result">${head}<div class="outcome-card narrative ev-outcome">${who ? avatar(who.key, who.role) : `<div class="reaction-avatar" aria-hidden="true">${esc(letters(hero.name))}</div>`}
    <div><span class="outcome-kicker">${kicker}</span>${risk}<p class="play-text play-lead">${esc(view.text)}</p>${effects ? `<div class="play-effects">${effects}</div>` : ''}</div></div>${nextButton(after(view))}${undoBlock(trial.undoInfo())}</article>`;
}
