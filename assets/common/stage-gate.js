/* BoOrbit · STAGE-замок (05.12.2026).
 *
 * НАВІЩО. Тестові сторінки (test.html, app-test.html, *-stage.html, tournament-test.html) лежать на тому самому публічному
 * сайті, що й справжні, і ходять у ТУ САМУ базу. Друг-учасник, який потрапив туди зі старого листа ЄвроСезону чи закладки,
 * бачив недороблене й міг сплутати тест із справжнім. Цей файл не відкриває сторінку без входу, а після входу перевіряє, чи
 * акаунт «свій»; чужому показує заслінку «це тестова версія» з кнопкою на справжній сайт.
 *
 * ⚠️ ЦЕ ЗАВІСА НА ЕКРАНІ, А НЕ ЗАХИСТ ДАНИХ. Хто вміє відкрити консоль — обійде. Дані захищає база (RLS) однаково
 * на STAGE і на PROD; цей замок лише відсіює випадкові заходи. Справжнє закриття — окремий закритий хост (до зміни домену).
 *
 * ХТО «СВІЙ»: (1) адмін платформи (profiles.is_platform_admin) АБО (2) учасник тестового турніру squad_stage
 * (його склад = акаунти Бо, Тест, Тест 2). Жодних пошт у файлі нема (репо сайту публічний).
 *
 * ГІСТЬ БЕЗ ВХОДУ (з 05.12.2026, рішення Богдана): бачить заслінку «Це тестовий сайт» з кнопкою на справжній сайт і кнопкою
 * «Вхід для тестерів». Остання НЕ знімає заслінку: вона відкриває в ній вхід по пошті (пошта → код з листа, той самий шлях,
 * що assets/common/auth.js: /auth/v1/otp → /auth/v1/verify). Сторінка лишається закритою, доки не підтверджено вхід
 * СВОГО акаунта; чужий акаунт після входу блокується заслінкою «тестова версія». Пошта, якої нема в allowed_emails, коду не
 * отримає (база відмовляє — «Немає доступу»). Вкладені фрейми (борда/кабінет у test.html) гостьову заслінку не показують —
 * її малює батьківська сторінка.
 *
 * ЩО НЕ БЛОКУЄ: помилку мережі/бази (не знаємо →
 * не блокуємо, аби не замкнути Бо через збій); локальний стенд (localhost/127.0.0.1) і будь-яку сторінку, чия назва не
 * схожа на стейдж (test, *-test, *-stage). На PROD цей файл не їде: tools/promote.py знімає тег <script>, а назви
 * бойових сторінок (index, app, squad, profile…) під шаблон не підпадають.
 *
 * Не створює клієнта supabase-js і НЕ оновлює токен (два клієнти з одним ключем зламали б сесію сторінки). Перевірка
 * «свій/чужий» — лише читання сесії сторінки з localStorage і два-три GET. Єдиний запис — вхід через форму заслінки:
 * сесію кладемо в той самий ключ localStorage, що й supabase-js (sb-<ref>-auth-token), викликаємо bind_me (як auth.js) і
 * перезавантажуємо сторінку, щоб вона стартувала вже із сесією. Перевірка «свій» — раз на 10 хв на вкладку (sessionStorage).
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
  var REF = 'wsdamzcezumjmgxmvakw';                            // публічний ідентифікатор проєкту (є в кожній сторінці)
  var STORE = 'sb-' + REF + '-auth-token';                      // ключ сесії supabase-js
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

  // ───────── вхід по пошті (гостьова заслінка) ─────────
  // POST на /auth/v1/<шлях>; помилка несе status і повідомлення бази
  function authApi(path, body) {
    return fetch('https://' + REF + '.supabase.co/auth/v1/' + path, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (j) { return j || {}; }, function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j.msg || j.message || j.error_description || ('HTTP ' + r.status));
          e.status = r.status;
          throw e;
        }
        return j;
      });
    });
  }

  // як auth.js: тип коду залежить від того, новий це акаунт чи ні, — перебираємо
  function verifyCode(email, token) {
    var types = ['email', 'signup', 'magiclink'];
    function next(i, last) {
      if (i >= types.length) return Promise.reject(last);
      return authApi('verify', { type: types[i], email: email, token: token }).catch(function (e) {
        if (!e.status || (e.status !== 400 && e.status !== 403 && e.status !== 422)) throw e;   // мережа чи ліміт — далі не пробуємо
        return next(i + 1, e);
      });
    }
    return next(0, null);
  }

  function saveSession(j) {
    if (!j || !j.access_token || !j.user) throw new Error('порожня відповідь входу');
    var ttl = j.expires_in || 3600;
    localStorage.setItem(STORE, JSON.stringify({
      access_token: j.access_token, token_type: j.token_type || 'bearer', expires_in: ttl,
      expires_at: j.expires_at || (Math.floor(Date.now() / 1000) + ttl), refresh_token: j.refresh_token, user: j.user
    }));
  }

  function bindMe(token) {   // самолікування прив'язки профілю, як на інших сторінках; помилки ковтаємо
    return fetch('https://' + REF + '.supabase.co/rest/v1/rpc/bind_me', {
      method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}'
    }).then(function () {}, function () {});
  }

  function otpMsg(e) {
    var m = e && e.message || '';
    if (e && e.status === 429 || /rate limit|only request this once/i.test(m)) return 'Забагато спроб. Зачекай хвилину й спробуй ще раз.';
    if (/Database error|not allowed|доступ/i.test(m)) return 'Немає доступу — цієї пошти немає в списку учасників.';
    if (!e || !e.status) return 'Немає звʼязку із сервером. Спробуй ще раз.';
    return 'Не вийшло надіслати код. Спробуй пізніше.';
  }
  function verifyMsg(e) {
    if (e && e.status === 429) return 'Забагато спроб. Зачекай хвилину й спробуй ще раз.';
    if (e && (e.status === 400 || e.status === 403 || e.status === 422)) return 'Код невірний або вже прострочений. Запроси новий.';
    if (!e || !e.status) return 'Немає звʼязку із сервером. Спробуй ще раз.';
    return 'Не вийшло увійти. Спробуй пізніше.';
  }

  var inFrame = window.top !== window;
  var madeInert = false;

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

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }

  var BTN = 'min-height:44px;padding:0 22px;border-radius:10px;font-size:16px;font-family:inherit;cursor:pointer;';
  var BTN1 = BTN + 'background:#f2b84b;color:#111;font-weight:700;border:0;';
  var BTN2 = BTN + 'background:transparent;color:#c9d2de;border:1px solid #55627a;';
  var INP = 'box-sizing:border-box;width:100%;min-height:44px;padding:0 14px;margin:0 0 12px;border-radius:10px;' +
    'border:1px solid #55627a;background:#121923;color:#eef2f7;font-size:16px;font-family:inherit;';

  // кроки гостьової заслінки: choice → email → code
  var guestStep = 'choice';
  var guestEmail = '';

  function head(box, title, text) {
    box.appendChild(el('div', 'font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#f2b84b;margin-bottom:10px', 'Тестова сторінка'));
    var h = el('h1', 'font-size:24px;margin:0 0 12px;font-weight:700;color:#eef2f7', title);
    h.id = 'stage-gate-t';
    box.appendChild(h);
    box.appendChild(el('p', 'font-size:16px;margin:0 0 20px;color:#c9d2de', text));
  }

  function renderGuest(box) {
    box.textContent = '';
    var row = el('div', 'display:flex;flex-wrap:wrap;gap:12px;align-items:center');

    if (guestStep === 'choice') {
      head(box, 'Це тестовий сайт', 'Тут ми перевіряємо нове, воно може не працювати. Справжній сайт — за кнопкою.');
      var a = el('a', BTN1 + 'display:inline-block;line-height:44px;text-decoration:none;', 'Відкрити справжній сайт');
      a.id = 'stage-gate-a'; a.href = HOME; if (inFrame) a.target = '_top';
      var t = el('button', BTN2, 'Вхід для тестерів');
      t.type = 'button'; t.id = 'stage-gate-tester';
      t.onclick = function () { guestStep = 'email'; renderGuest(box); };
      row.appendChild(a); row.appendChild(t); box.appendChild(row);
      if (a.focus) a.focus();
      return;
    }

    var codeStep = guestStep === 'code';
    head(box, codeStep ? 'Введи код з листа' : 'Вхід для тестерів',
      codeStep ? 'Код надіслано на ' + guestEmail + '.' : 'Лише для команди тесту. Введи пошту — надішлемо код для входу.');
    var inp = el('input', INP);
    inp.id = codeStep ? 'stage-gate-code' : 'stage-gate-email';
    inp.type = codeStep ? 'text' : 'email';
    inp.setAttribute('inputmode', codeStep ? 'numeric' : 'email');
    inp.setAttribute('autocomplete', codeStep ? 'one-time-code' : 'email');
    inp.setAttribute('aria-label', codeStep ? 'Код з листа' : 'Пошта');
    inp.placeholder = codeStep ? '123456' : 'you@example.com';
    if (!codeStep && guestEmail) inp.value = guestEmail;
    box.appendChild(inp);
    var msg = el('div', 'min-height:22px;margin:0 0 12px;font-size:15px;color:#ffb4a8');
    msg.setAttribute('role', 'status');
    box.appendChild(msg);

    var go = el('button', BTN1, codeStep ? 'Увійти' : 'Надіслати код');
    go.type = 'button'; go.id = 'stage-gate-go';
    var back = el('button', BTN2, codeStep ? 'Змінити пошту' : 'Назад');
    back.type = 'button';
    back.onclick = function () { guestStep = codeStep ? 'email' : 'choice'; renderGuest(box); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });

    go.onclick = function () {
      var label = go.textContent;
      msg.textContent = '';
      if (!codeStep) {
        var email = inp.value.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+$/.test(email)) { msg.textContent = 'Вкажи пошту повністю.'; return; }
        go.disabled = true; go.textContent = 'Надсилаю…';
        authApi('otp', { email: email, create_user: true }).then(function () {
          guestEmail = email; guestStep = 'code'; renderGuest(box);
        }, function (e) {
          go.disabled = false; go.textContent = label; msg.textContent = otpMsg(e);
        });
        return;
      }
      var token = inp.value.replace(/\s+/g, '');
      if (token.length < 4) { msg.textContent = 'Код закороткий.'; return; }
      go.disabled = true; go.textContent = 'Входимо…';
      verifyCode(guestEmail, token).then(function (j) {
        saveSession(j);
        return bindMe(j.access_token).then(function () { location.reload(); });
      }).then(null, function (e) {
        go.disabled = false; go.textContent = label; msg.textContent = verifyMsg(e);
      });
    };

    row.appendChild(go); row.appendChild(back); box.appendChild(row);
    if (inp.focus) inp.focus();
  }

  function renderBlocked(box) {
    box.textContent = '';
    head(box, 'Ти потрапив на тестову версію',
      'Тут ми перевіряємо нове, воно може не працювати. Дані й дії тут ті самі, що на справжньому сайті, тому легко наплутати. Твій справжній сайт — за кнопкою.');
    var a = el('a', BTN1 + 'display:inline-block;line-height:44px;text-decoration:none;', 'Відкрити справжній сайт');
    a.id = 'stage-gate-a'; a.href = HOME; if (inFrame) a.target = '_top';
    box.appendChild(a);
    if (a.focus) a.focus();
  }

  // mode: 'blocked' — чужий акаунт після входу; 'guest' — без входу
  function mount(mode) {
    if (overlayMode() === mode) return;
    hide();
    var d = el('div', 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;display:flex;align-items:center;' +
      'justify-content:center;padding:24px;background:#0b0f14;color:#eef2f7;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:auto');
    d.id = 'stage-gate';
    d.setAttribute('data-mode', mode);
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.setAttribute('aria-labelledby', 'stage-gate-t');
    var box = el('div', 'max-width:460px;width:100%;line-height:1.5');
    d.appendChild(box);
    document.documentElement.appendChild(d);
    document.documentElement.style.overflow = 'hidden';
    if (document.body && !document.body.inert) { document.body.inert = true; madeInert = true; }
    if (mode === 'guest') { guestStep = 'choice'; renderGuest(box); } else { renderBlocked(box); }
  }

  var decided = null;  // uid, для якого рішення вже є
  var busy = false;
  var failures = 0;
  var nextTry = 0;

  function tick(force) {
    var s = readSession();
    if (!s) {
      decided = null;
      // гість: заслінка (у вкладеному фреймі її малює батько)
      if (inFrame) hide(); else mount('guest');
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
