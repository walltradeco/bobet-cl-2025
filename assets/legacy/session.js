// Сесія Choice (крок 4 плану збереження в базі, 18.12): єдине місце, де гра знає про Supabase. Тут: клієнт, виклики бази (`rpc`) з одним оновленням входу й межею часу, вхід за кодом з пошти
// (той самий шлях, що в `assets/common/auth.js` і замка STAGE: signInWithOtp → verifyOtp по типах → bind_me) і стеження за сесією. Решта гри (`trial.js`, `store-db.js`) отримує лише `rpc`.
// При імпорті нічого не робить: клієнт (і сам supabase-js з CDN) з'являється в `connect()`.
import { bindMe, getSession } from '../common/auth.js';
import { AuthLost } from './saver.js';

export const API = {
  url: 'https://wsdamzcezumjmgxmvakw.supabase.co',
  key: 'sb_publishable_bkXuSYswtmg4xCtecLb9cw_No0oCuSo',                            // публічний ключ (як на всіх сторінках сайту)
  cdn: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
};
export const TIMEOUT_MS = 15000;                                                    // 🔢 база не відповіла за цей час = обрив (черга повторить: пакет має `op`)
const CODE_TYPES = ['email', 'signup', 'magiclink'];                                // які типи коду пробуємо (як `auth.js`)

// Лише на власному комп'ютері розробника (localhost) можна підмінити адреси (мок із `tools/choice_mock.py`); у справжній мережі підміна не діє.
function api() {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname);
  return local && globalThis.__CHOICE_API ? { ...API, ...globalThis.__CHOICE_API } : API;
}

const unauthorized = (res) => res?.status === 401 || ['PT401', 'PGRST301', 'PGRST303'].includes(res?.error?.code);

// Виклик бази у формі `{ data, error, status }`. Обрив і таймаут → `status: 0` (склад зробить з цього Offline). 401 → один раз оновити сесію й повторити.
// Оновлення входу теж має межу часу (18.12, знайдено в моку: оновлення, що зависло, вішало «Відкриваю…» назавжди). Лише ЯВНА відмова сервера (4xx) = «сесія
// закінчилась» (віддаємо 401 → `AuthLost` → вхід знову); обрив, таймаут, 5xx, виняток клієнта = «нема зв'язку» (`status: 0`), щоб збій мережі не викидав на вхід.
// `sb` — клієнт supabase-js; `timers` підставляють тести.
const TIMED_OUT = Symbol('timeout');
const transient = (error) => !error ? false : (error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 500);
export function createRpc({ sb, timeoutMs = TIMEOUT_MS, timers = globalThis }) {
  const offline = (message) => ({ data: null, error: { message }, status: 0 });
  async function once(name, args) {
    const controller = new timers.AbortController();
    const timer = timers.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const query = sb.rpc(name, args);
      return await (typeof query.abortSignal === 'function' ? query.abortSignal(controller.signal) : query);
    } catch (error) {
      return offline(String(error?.message ?? error));
    } finally { timers.clearTimeout(timer); }
  }
  async function refresh() {
    let timer;
    const cut = new Promise((resolve) => { timer = timers.setTimeout(() => resolve(TIMED_OUT), timeoutMs); });
    try { return await Promise.race([sb.auth.refreshSession(), cut]); }
    catch (error) { return { data: { session: null }, error: { message: String(error?.message ?? error), status: 0 } }; }
    finally { timers.clearTimeout(timer); }
  }
  return async function rpc(name, args) {
    let res = await once(name, args);
    if (unauthorized(res)) {
      const fresh = await refresh();
      if (fresh === TIMED_OUT) return offline('Timeout: оновлення входу');
      if (fresh?.data?.session) res = await once(name, args);
      else if (transient(fresh?.error)) return offline(String(fresh.error.message ?? 'оновлення входу не вдалось'));
    }
    return res;
  };
}

// Клієнт і поточна сесія (або `null`: тоді гра показує вхід). Кидає, якщо supabase-js не завантажився (нема мережі): гра покаже «Немає зв'язку».
export async function connect() {
  const cfg = api();
  const lib = await import(cfg.cdn);
  const sb = lib.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  const session = await getSession(sb);
  return { sb, session, rpc: createRpc({ sb }), uid: session?.user?.id ?? null };
}

// ===== Вхід за кодом =====
// Тексти — як у замку STAGE (`stage-gate.js`), щоб тестер бачив ті самі слова.
export const MESSAGES = {
  email: 'Вкажи пошту повністю.',
  code: 'Код закороткий.',
  limit: 'Забагато спроб. Зачекай хвилину й спробуй ще раз.',
  noAccess: 'Немає доступу — цієї пошти немає в списку учасників.',
  offline: 'Немає звʼязку із сервером. Спробуй ще раз.',
  badCode: 'Код невірний або вже прострочений. Запроси новий.',
  logout: 'Не вдалося вийти. Спробуй ще раз.',
};

export function sendError(error) {
  const text = String(error?.message ?? '');
  if (error?.status === 429 || /rate limit|only request this once/i.test(text)) return MESSAGES.limit;
  if (/Database error|not allowed|доступ/i.test(text)) return MESSAGES.noAccess;
  if (!error?.status) return MESSAGES.offline;
  return text || MESSAGES.offline;
}

export function verifyError(error) {
  if (error?.status === 429) return MESSAGES.limit;
  if (error && [400, 403, 422].includes(error.status)) return MESSAGES.badCode;
  if (!error?.status) return MESSAGES.offline;
  return String(error.message || MESSAGES.badCode);
}

// → null (код надіслано) або текст помилки для гравця.
export async function sendCode(sb, rawEmail) {
  const email = String(rawEmail ?? '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) return MESSAGES.email;
  try {
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    return error ? sendError(error) : null;
  } catch { return MESSAGES.offline; }
}

// → `{ uid }` (увійшов) або `{ error: текст }`. Тип коду підбираємо перебором (так робить `auth.js`); тоді `bind_me`.
export async function verifyCode(sb, rawEmail, rawToken) {
  const email = String(rawEmail ?? '').trim().toLowerCase();
  const token = String(rawToken ?? '').trim();
  if (token.length < 4) return { error: MESSAGES.code };
  let last = null;
  for (const type of CODE_TYPES) {
    try {
      const res = await sb.auth.verifyOtp({ email, token, type });
      if (!res.error) {
        await bindMe(sb);
        return { uid: res.data?.session?.user?.id ?? res.data?.user?.id ?? null };
      }
      last = res.error;
    } catch { last = { status: 0 }; break; }
  }
  return { error: verifyError(last) };
}

// ===== Стеження за сесією =====
// Подія supabase-js → що робити. Гру перезавантажуємо лише тоді, коли вона вже не та: вийшли (SIGNED_OUT, і з іншої вкладки теж) або ввійшов ІНШИЙ акаунт. `SIGNED_IN` того самого
// акаунта supabase-js шле щоразу, коли вкладка знову стає активною, — перезавантаження вбило б хід, що йде (пастка 16.11).
export function sessionChange(event, session, uid) {
  if (event === 'SIGNED_OUT') return 'reload';
  if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') {
    const other = session?.user?.id;
    return other && uid && other !== uid ? 'reload' : 'ignore';
  }
  return 'ignore';                                                                  // INITIAL_SESSION, PASSWORD_RECOVERY тощо
}

export function watch(sb, uid, reload = () => globalThis.location.reload()) {
  const { data } = sb.auth.onAuthStateChange((event, session) => { if (sessionChange(event, session, uid) === 'reload') reload(); });
  return () => data?.subscription?.unsubscribe?.();
}

// Відкриття гри: вхід (поки нема профілю) → склад → читання збереженого. Якщо на читанні сесія виявилась мертвою (сервер відмовив оновити вхід: AuthLost),
// виходимо локально й вертаємось на вхід, а не показуємо «Немає зв'язку» (знайдено в моку 18.12: «Спробувати ще» тоді була б глухим кутом). Інші збої (нема зв'язку,
// пошкоджене, інша версія) — далі кидаємо: їх показує `openSave`. `link` — `{ sb, uid }`; решту підставляє `app.js` (і тести).
export async function enter({ link, login, configure, ready, watchFor }) {
  for (;;) {
    while (!link.uid) link.uid = await login();
    configure();
    link.stop?.();
    link.stop = watchFor(link.uid);
    try { return await ready(); }
    catch (error) {
      if (!(error instanceof AuthLost)) throw error;
      link.stop?.(); link.stop = null;
      try { await link.sb.auth.signOut({ scope: 'local' }); } catch { /* вихід не вдався — усе одно вимагаємо новий вхід */ }
      link.uid = null;
    }
  }
}

// «Вийти» з меню «Тест» (лише STAGE, 18.12): локальний вихід (інші пристрої й вкладки сайту лишаються як є; ключі самої гри в браузері не чіпаємо — їх у гри нема), далі
// перезавантаження: у пам'яті порожньо, склад скинуто, сесії нема → екран входу. `lock` спрацьовує ДО виклику бази: від цієї миті гра нічого не слухає й не пише.
// Помилка `signOut` ще не означає, що ми лишились у сесії: поточний supabase-js (auth-js 2.120, перевірено в браузері на моку 18.12) знімає локальну сесію ДО запиту на сервер, тож
// при збої сервера вона вже зникла (і SIGNED_OUT перезавантажить сторінку сам), а старі версії при обриві лишали її. Тому вирішує лише те, чи сесія справді зникла: зникла — виходимо,
// лишилась (чи не знаємо) — знімаємо замок: гра така, як була. Меню «Тест» зникає на звичайному сайті, і ця функція разом із ним не потрібна.
export async function leave({ link, lock, unlock, reload }) {
  lock();
  let error = null;
  try { ({ error } = (await link.sb.auth.signOut({ scope: 'local' })) ?? {}); } catch (caught) { error = caught ?? new Error('signOut'); }
  if (error) {
    let stays = true;
    try { stays = Boolean((await link.sb.auth.getSession())?.data?.session); } catch { /* не знаємо — вважаємо, що лишились */ }
    if (stays) { unlock(); return { error: MESSAGES.logout }; }
  }
  link.stop?.(); link.stop = null; link.uid = null;
  reload();
  return {};
}
