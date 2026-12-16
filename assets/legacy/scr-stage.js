// «Підсумок етапу» на зупинці в 26 (крок Б, №903) за макетом ChatGPT, прийнятим 13.12 (`bobet/design/legacy-mode-chatgpt-25.11/stage-summary-26/`).
// Три приховані блоки (ачівки й нагороди, шлях вчинків, найкращі напарник і тренер) не показуємо взагалі (№913). Усі тексти — затверджені (№914), див. `game/verdict.js`.
// Дані дає `game.stopView(state)`; тут лише розмітка. Розмова з тренером — накладка поверх екрана, вона не зберігається (після перезавантаження повертається звичайний екран).
import { captainLine, esc, money, years, letters } from './kit.js';
import * as V from './game/verdict.js';

const steps = (n) => Array.from({ length: 6 }, (_, i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('');

// Рейтинг по роках: графік із підписами віку; найкращий сезон — золота точка.
function chart(points, best) {
  const W = 620, H = 240;
  const pad = { l: 30, r: 15, t: 18, b: 30 };
  const values = points.map((p) => p.rating);
  const lo = Math.min(45, Math.floor((Math.min(...values) - 3) / 5) * 5);
  const hi = Math.max(95, Math.ceil((Math.max(...values) + 3) / 5) * 5);
  const x = (i) => pad.l + i * ((W - pad.l - pad.r) / Math.max(1, points.length - 1));
  const y = (v) => pad.t + (hi - v) * ((H - pad.t - pad.b) / (hi - lo));
  const line = points.map((p, i) => `${x(i)},${y(p.rating)}`).join(' ');
  const area = `${x(0)},${H - pad.b} ${line} ${x(points.length - 1)},${H - pad.b}`;
  const grid = [];
  for (let v = Math.ceil((lo + 1) / 10) * 10; v < hi; v += 10) grid.push(`<line class="grid" x1="${pad.l}" y1="${y(v)}" x2="${W - pad.r}" y2="${y(v)}"/><text x="1" y="${y(v) + 4}">${v}</text>`);
  const dots = points.map((p, i) => `<circle class="dot${p.age === best.age ? ' best' : ''}" cx="${x(i)}" cy="${y(p.rating)}" r="4"/>`).join('');
  const labels = points.map((p, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${p.age}</text>`).join('');
  return `<svg class="rating-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#66785f" stop-opacity=".24"/><stop offset="1" stop-color="#66785f" stop-opacity="0"/></linearGradient></defs>${grid.join('')}<polygon class="area" points="${area}"/><polyline class="line" points="${line}"/>${dots}${labels}</svg>`;
}

const titles = (list) => (list.length
  ? `<div class="title-list">${list.map((t) => `<div class="title-row"><span>${t.age} р.</span><div><strong>${esc(t.name)}</strong><small>${esc(t.club)}</small></div></div>`).join('')}</div>`
  : '<div class="no-titles"><span>◇</span><strong>Трофеїв із клубом за ці роки не було</strong></div>');

const stint = (p) => (p.from === p.to ? years(p.from) : `${p.from}–${p.to} років`);

// Розмова з тренером: клуб просить ще рік або відпускає (правило — `verdict.clubAsks`).
function farewell(view) {
  const F = view.farewell;
  const say = F.asks ? V.FAREWELL.ask : V.FAREWELL.release;
  const actions = F.asks
    ? `<button class="primary" type="button" data-year>${V.FAREWELL.ask.stay}</button><button class="secondary" type="button" data-retire>${V.FAREWELL.ask.final}</button>`
    : `<button class="primary" type="button" data-retire>${V.FAREWELL.release.final}</button>`;
  return `<div class="coach-modal" role="dialog" aria-modal="true" aria-labelledby="coachTitle" data-farewell-close-bg>
    <div class="coach-dialog"><div class="coach-scene">
      <button class="dialog-close" type="button" data-farewell-close aria-label="Закрити">×</button>
      <div class="coach-scene__visual"><span>Роздягальня · після сезону</span><div class="coach-mark">${esc(letters(F.coach))}</div></div>
      <div class="coach-scene__copy"><span class="kicker">Розмова з тренером</span><h2 id="coachTitle">Останнє слово за тобою.</h2><p class="coach-name">${esc(F.coach)}, тренер</p>
        <blockquote>«${esc(say.quote)}»</blockquote><div class="coach-actions">${actions}</div></div>
    </div></div></div>`;
}

// `archive` — «Підсумок» у списку кар'єр (16.12): той самий екран, лише для перегляду; без розмови з тренером й дій «Нова проба» / «Грати далі», замість них — «До кар'єр».
export function render(view, current, { open = false, archive = false } = {}) {
  const { hero } = current.game;
  const ended = view.ended;
  const verdict = view.verdict;
  const cover = ended
    ? `<span class="kicker">Вердикт світу</span><h1 id="verdictTitle">${esc(view.ending.title)}</h1><p>${esc(view.ending.text)}</p>`
    : `<span class="kicker">Вердикт світу</span><h1 id="verdictTitle">${esc(verdict.title)}</h1><p>${esc(verdict.text)}</p><blockquote><span>«${esc(verdict.quote)}»</span><cite>— ${esc(verdict.source)}</cite></blockquote>`;
  const actions = archive
    ? '<button class="primary" type="button" data-go="#home">До кар’єр</button>'
    : ended
    ? '<button class="primary" type="button" data-again>Нова проба</button><button class="quiet" type="button" data-skills>Скіли героя</button>'
    : '<button class="primary" type="button" data-on>Грати далі</button><button class="secondary" type="button" data-farewell>Завершити кар\'єру</button><button class="quiet" type="button" data-skills>Скіли героя</button>';
  return `<div class="stage-sum">
    <main class="summary-shell">
      <section class="cover tone-${verdict.n}${ended ? ' retired' : ''}" aria-labelledby="verdictTitle">
        <div class="cover__top"><span class="stage-label">${ended ? V.ENDED_MARK : `Підсумок етапу · ${years(view.age)}`}</span></div>
        <div class="cover__content">
          <article class="verdict-copy">${cover}</article>
          <article class="hero-card">
            <div class="shirt"><span>${esc(view.role || '')}</span></div>
            <div class="hero-card__identity"><span>Картка героя</span><strong>${esc(hero.name)}</strong><p>${esc(current.form.position)} · ${esc(view.short)}</p></div>
            <div class="hero-card__rating"><strong>${view.rating}</strong><span>рейтинг</span></div>
          </article>
        </div>
      </section>
      <section class="report-grid" aria-label="Підсумок кар'єрного етапу">
        <article class="report-card status-card">
          <header><span class="card-index">01</span><h2>Статус і ціна зараз</h2></header>
          <div class="status-grid">
            <div><span>У команді</span><strong>${esc(view.team.name)}</strong><div class="steps" aria-hidden="true">${steps(view.team.step)}</div></div>
            <div><span>У світі</span><strong>${esc(view.world.name)}</strong><div class="steps blue" aria-hidden="true">${steps(view.world.step)}</div></div>
          </div>
          <div class="money-grid"><div><span>Трансферна вартість</span><strong>${money(view.value)}</strong></div><div><span>Заробив за кар'єру</span><strong>${money(view.earned)}</strong></div></div>
          <blockquote class="scout-note">«${esc(view.scout)}»</blockquote>
        </article>
        <article class="report-card titles-card">
          <header><span class="card-index">02</span><h2>Книга титулів</h2></header>
          ${titles(view.titles)}
          <dl class="peak-list"><div><dt>Піковий рейтинг</dt><dd>${view.peak.rating}</dd></div><div><dt>Найвищий статус у світі</dt><dd>${esc(view.peak.world)}</dd></div></dl>
        </article>
        <article class="report-card chart-card">
          <header><span class="card-index">03</span><h2>Рейтинг по роках</h2></header>
          <div class="chart-meta"><div><span>Вік</span><strong>${view.chart[0].age}–${view.age}</strong></div><div><span>Найкращий сезон</span><strong>${years(view.best.age)} · ${view.best.rating}</strong></div></div>
          <div class="chart-wrap" role="img" aria-label="Графік рейтингу героя від ${view.chart[0].age} до ${view.age} років">${chart(view.chart, view.best)}</div>
        </article>
        <article class="report-card numbers-card">
          <header><span class="card-index">04</span><h2>Кар'єра цифрами</h2></header>
          <div class="career-path">${view.path.map((p) => `<div class="career-season"><span>${stint(p)}</span><strong>${esc(p.short)}</strong>${p.loan ? '<em>оренда</em>' : '<span></span>'}</div>`).join('')}${(view.captain || []).map((l) => `<div class="career-season cap-line"><strong>${esc(captainLine(l))}</strong></div>`).join('')}</div>
          <div class="stat-row"><div><strong>${view.matches}</strong><span>Твої матчі</span></div><div><strong>${view.goals}</strong><span>голи</span></div><div><strong>${view.assists}</strong><span>асисти</span></div></div>
        </article>
      </section>
      <section class="next-card" aria-labelledby="nextTitle">
        ${archive ? '<div><span class="kicker">Збережений підсумок</span><h2 id="nextTitle">Так ця кар’єра закінчилась</h2></div>' : `<div><span class="kicker">Наступний крок</span><h2 id="nextTitle">${V.NEXT.title}</h2><p>${V.NEXT.text}</p></div>`}
        <div class="next-actions">${actions}</div>
      </section>
    </main>${open && !ended && !archive ? farewell(view) : ''}
  </div>`;
}
