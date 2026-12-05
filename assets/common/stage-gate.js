/* BoOrbit · STAGE-замок (05.12.2026).
 *
 * НАВІЩО. Тестові сторінки (test.html, app-test.html, *-stage.html, tournament-test.html) лежать на тому самому публічному
 * сайті, що й справжні, і ходять у ТУ САМУ базу. Друг-учасник, який потрапив туди зі старого листа ЄвроСезону чи закладки,
 * бачив недороблене й міг сплутати тест із справжнім. Цей файл після входу перевіряє, чи акаунт «свій»; чужому показує
 * заслінку «це тестова версія» з кнопкою на справжній сайт.
 *
 * ⚠️ ЦЕ ЗАВІСА НА ЕКРАНІ, А НЕ ЗАХИСТ ДАНИХ. Хто вміє відкрити консоль — обійде. Дані захищає база (RLS) однаково
 * на STAGE і на PROD; цей замок лише відсіює випадкові заходи. Справжнє закриття — окремий закритий хост (до зміни домену).
 *
 * ХТО «СВІЙ»: (1) адмін платформи (profiles.is_platform_admin) АБО (2) учасник тестового турніру squad_stage
 * (його склад = акаунти Бо, Тест, Тест 2). Жодних пошт у файлі нема (репо сайту публічний).
 *
 * ГІСТЬ БЕЗ ВХОДУ (з 05.12.2026, рішення Богдана): бачить заслінку «Це тестовий сайт» з кнопкою на справжній сайт і дрібною кнопкою
 * «Вхід для тестерів» — вона знімає заслінку на ЦІЄЇ вкладки (sessionStorage), далі звичайний вхід; після входу чужий акаунт
 * блокується як і раніше. Вкладені фрейми (борда/кабінет у test.html) гостьову заслінку не показують — її малює батьківська сторінка.
 *
 * ЩО НЕ БЛОКУЄ: помилку мережі/бази (не знаємо →
 * не блокуємо, аби не замкнути Бо через збій); локальний стенд (localhost/127.0.0.1) і будь-яку сторінку, чия назва не
 * схожа на стейдж (test, *-test, *-stage). На PROD цей файл не їде: tools/promote.py знімає тег <script>, а назви
 * бойових сторінок (index, app, squad, profile…) під шаблон не підпадають.
 *
 * Не створює свого клієнта Supabase і НЕ оновлює токен (це зламало б сесію сторінки): лише читає сесію, яку веде
 * сама сторінка в localStorage, і шле два-три GET. Перевірка раз на 10 хв на вкладку (sessionStorage).
 * Документ: bobet/docs/БІЗНЕС-ЛОГІКА-Auth-учасники-доступ.md, розділ «Стейдж-замок».
 */
(function () {
  'use strict';
  var FILE = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if (!/^(test|[a-z0-9]+(-[a-z0-9]+)*-(test|stage))$/.test(FILE)) return;
  var H = location.hostname;
  if (location.protocol === 'file:' || H === 'localhost' || H === '127.0.0.1' || H === '[::1]' || /\.localhost$/.test(H)) return;
  if (window.__stageGate) return;   // другий підключений екземпляр на тій самій сторінці — не потрібен
  window.__stageGate = 1;           // ставимо ЛИШЕ після guard-ів: якщо прапорця нема — замок на цій сторінці не активний

  var KEY = 'sb_publishable_bkXuSYswtmg4xCtecLb9cw_No0oCuSo'; // публічний ключ — той самий, що вже стоїть у кожній сторінці
  var PROD = {
    'test': 'index.html', 'app-test': 'app.html', 'squad-stage': 'squad.html', 'squad-cabinet-stage': 'squad-cabinet.html',
    'profile-stage': 'profile.html', 'community-stage': 'community.html', 'shop-stage': 'shop.html'
  };
  var HOME = PROD[FILE] || 'index.html';
  var TTL = 10 * 60 * 1000;

  function readSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!/^sb-[a-z0-9]+-auth-token$/.test(k)) continue;
        var s = JSON.parse(localStorage.getItem(k));
        if (s && s.currentSession) s = s.currentSession;
        if (s && s.access_token && s.user && s.user.id) {
          return { ref: k.split('-')[1], token: s.access_token, uid: s.user.id, exp: s.expires_at || 0 };
        }
      }
    } catch (e) { /* не вдалось прочитати — вважаємо, що сесії нема */ }
    return null;
  }

  function api(sess, path) {
    return fetch('https://' + sess.ref + '.supabase.co/rest/v1/' + path, {
      headers: { apikey: KEY, Authorization: 'Bearer ' + sess.token }
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  // true — свій; false — чужий; null — не знаємо (тестового турніру нема) → не блокуємо
  function isOwn(sess) {
    return api(sess, 'profiles?select=is_platform_admin&id=eq.' + sess.uid + '&limit=1').then(function (p) {
      if (p.length && p[0].is_platform_admin === true) return true;
      return api(sess, 'tournaments?select=id&key=eq.squad_stage&limit=1').then(function (t) {
        if (!t.length) return null;
        return api(sess, 'participants?select=id&tournament_id=eq.' + t[0].id + '&profile_id=eq.' + sess.uid + '&limit=1')
          .then(function (m) { return m.length > 0; });
      });
    });
  }

  function cacheGet(uid) {
    try {
      var c = JSON.parse(sessionStorage.getItem('stagegate:' + uid));
      if (c && Date.now() - c.t < TTL) return c.v;
    } catch (e) { /* без кешу */ }
    return null;
  }
  function cacheSet(uid, v) {
    try { sessionStorage.setItem('stagegate:' + uid, JSON.stringify({ v: v, t: Date.now() })); } catch (e) { /* без кешу */ }
  }

  var inFrame = window.top !== window;
  var madeInert = false;
  var TESTER = 'stagegate:tester';
  var testerMem = false;

  function testerTab() {
    if (testerMem) return true;
    try { return sessionStorage.getItem(TESTER) === '1'; } catch (e) { return false; }
  }
  function setTester() {
    testerMem = true;
    try { sessionStorage.setItem(TESTER, '1'); } catch (e) { /* лишається в пам'яті сторінки */ }
  }

  function overlayMode() {
    var d = document.getElementById('stage-gate');
    return d ? d.getAttribute('data-mode') : null;
  }
  function hide() {
    var d = document.getElementById('stage-gate');
    if (d) d.parentNode.removeChild(d);
    if (madeInert && document.body) { document.body.inert = false; madeInert = false; }
    if (d) document.documentElement.style.overflow = '';
  }

  // mode: 'blocked' — чужий акаунт після входу; 'guest' — без входу
  function mount(mode) {
    if (overlayMode() === mode) return;
    hide();
    var guest = mode === 'guest';
    var d = document.createElement('div');
    d.id = 'stage-gate';
    d.setAttribute('data-mode', mode);
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.setAttribute('aria-labelledby', 'stage-gate-t');
    d.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;display:flex;align-items:center;' +
      'justify-content:center;padding:24px;background:#0b0f14;color:#eef2f7;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:auto';
    d.innerHTML =
      '<div style="max-width:460px;line-height:1.5">' +
      '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#f2b84b;margin-bottom:10px">Тестова сторінка</div>' +
      '<h1 id="stage-gate-t" style="font-size:24px;margin:0 0 12px;font-weight:700;color:#eef2f7">' +
      (guest ? 'Це тестовий сайт' : 'Ти потрапив на тестову версію') + '</h1>' +
      '<p style="font-size:16px;margin:0 0 20px;color:#c9d2de">' +
      (guest
        ? 'Тут ми перевіряємо нове, воно може не працювати. Справжній сайт — за кнопкою.'
        : 'Тут ми перевіряємо нове, воно може не працювати. Дані й дії тут ті самі, що на справжньому сайті, тому легко наплутати. Твій справжній сайт — за кнопкою.') +
      '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center">' +
      '<a id="stage-gate-a" href="' + HOME + '"' + (inFrame ? ' target="_top"' : '') +
      ' style="display:inline-block;min-height:44px;line-height:44px;padding:0 22px;border-radius:10px;background:#f2b84b;' +
      'color:#111;font-weight:700;font-size:16px;text-decoration:none">Відкрити справжній сайт</a>' +
      (guest
        ? '<button id="stage-gate-tester" type="button" style="min-height:44px;padding:0 18px;border-radius:10px;' +
          'background:transparent;color:#c9d2de;border:1px solid #55627a;font-size:15px;font-family:inherit;cursor:pointer">Вхід для тестерів</button>'
        : '') +
      '</div></div>';
    document.documentElement.appendChild(d);
    document.documentElement.style.overflow = 'hidden';
    if (document.body && !document.body.inert) { document.body.inert = true; madeInert = true; }
    var tb = document.getElementById('stage-gate-tester');
    if (tb) tb.onclick = function () { setTester(); hide(); };
    var a = document.getElementById('stage-gate-a');
    if (a && a.focus) a.focus();
  }

  var decided = null;  // uid, для якого рішення вже є
  var busy = false;
  var failures = 0;
  var nextTry = 0;

  function tick(force) {
    var s = readSession();
    if (!s) {
      decided = null;
      // гість: заслінка, якщо це не вкладка «для тестерів» і не вкладений фрейм (там її малює батько)
      if (testerTab() || inFrame) hide(); else mount('guest');
      return;
    }
    if (overlayMode() === 'guest') hide();   // з'явилась сесія (напр., вхід в іншій вкладці) — гостьова заслінка більше не потрібна
    if (!force && decided === s.uid) return;
    if (busy || Date.now() < nextTry) return;
    if (s.exp && Date.now() / 1000 > s.exp - 20) return;   // токен старий — чекаємо, поки сторінка сама його оновить
    var c = force ? null : cacheGet(s.uid);
    if (c) { decided = s.uid; if (c === 'no') mount('blocked'); else hide(); return; }
    busy = true;
    isOwn(s).then(function (ok) {
      busy = false; failures = 0;
      if (ok === null) return;
      decided = s.uid;
      cacheSet(s.uid, ok ? 'ok' : 'no');
      if (ok) hide(); else mount('blocked');
    }, function (e) {
      busy = false; failures++;
      nextTry = Date.now() + Math.min(60000, 2000 * Math.pow(2, failures));
      if (window.console) console.warn('stage-gate: перевірку не виконано (' + e.message + '), не блокуємо');
    });
  }

  window.addEventListener('stagegate:recheck', function () { decided = null; tick(true); });
  setInterval(tick, 2000);
  tick();
})();
