// Черга збереження (крок 2а плану збереження в базі під профілем, 17.12; §4.4 і §6.1 плану). Лише логіка: ні сховища, ні мережі, ні таймерів.
// Що вміє: ОДИН запис у польоті; усе, що змінилось за час запису, склеюється в один наступний (береться найновіший стан); до трьох автоповторів
// при обриві зв'язку; конфлікт номера кроку (хтось уже зберіг на іншому пристрої) і відмова складу зупиняють чергу й нічого не повторюють.
// Паузи, відправку й побудову пакета подає викликач (у грі це `trial.js`, у тестах — штучні), тому час і мережу можна підміняти.

export class Offline extends Error { constructor(message = 'немає зв\'язку') { super(message); this.name = 'Offline'; } }
export class Conflict extends Error { constructor(message = 'збережено з іншого пристрою') { super(message); this.name = 'Conflict'; } }
export class Rejected extends Error { constructor(message = 'склад не прийняв запис') { super(message); this.name = 'Rejected'; } }
// Сесія закінчилась (база не впізнала користувача): повторювати марно, потрібен новий вхід (крок 4).
export class AuthLost extends Error { constructor(message = 'сесія закінчилась') { super(message); this.name = 'AuthLost'; } }

// `build()` → пакет або `null` (нічого зберігати); `send(пакет)` → проміс із відповіддю або одна з помилок вище; `pause(мс)` → проміс;
// `onSaved(відповідь, пакет)` — після кожного підтвердженого запису; `onChange({ status, error })` — на кожну зміну стану черги.
// Статуси: `idle` · `saving` · `offline` (автоповтори вичерпано, чекає `retry()` чи наступної зміни) · `conflict` (чекає `reset()` після підтягування чужого)
// · `broken` (склад відмовив або пакет не зібрався; чекає `retry()`) · `auth` (сесія закінчилась: нічого не шлемо й не повторюємо, потрібен новий вхід).
// Той самий пакет при автоповторі йде ПОВТОРНО, тож відправка мусить бути ідемпотентною (у пакеті є `op`; склад впізнає повтор).
export function createSaver({ build, send, pause, waits = [300, 1000, 3000], onSaved = () => {}, onChange = () => {} }) {
  let status = 'idle';
  let error = null;
  let dirty = false;      // є зміна, якої склад ще не підтвердив
  let busy = false;       // цикл запису працює (ставиться ДО першого виклику, бо `onChange` може викликати `push` одразу)
  let running = null;

  const set = (next, err = null) => {
    status = next;
    error = err;
    onChange({ status, error });
  };
  // Цикл закінчується завжди тут: спершу знімаємо `busy`, потім сповіщаємо, інакше зміна, яку слухач штовхне у відповідь, загубилась би.
  const finish = (next, err = null) => {
    busy = false;
    running = null;
    set(next, err);
  };

  async function loop() {
    while (dirty) {
      dirty = false;
      let payload;
      try { payload = build(); } catch (err) { dirty = true; return finish('broken', err); }
      if (payload === null || payload === undefined) continue;
      set('saving');
      for (let attempt = 0; ; attempt++) {
        try {
          const answer = await send(payload);
          onSaved(answer, payload);
          break;
        } catch (err) {
          if (err instanceof Offline && attempt < waits.length) { await pause(waits[attempt]); continue; }
          dirty = true;                                   // непідтверджене лишається «брудним»: `retry()` надішле найновіше
          return finish(err instanceof Offline ? 'offline' : err instanceof Conflict ? 'conflict' : err instanceof AuthLost ? 'auth' : 'broken', err);
        }
      }
    }
    return finish('idle');
  }

  const start = () => {
    if (busy || !dirty) return running ?? Promise.resolve();
    busy = true;
    const done = loop();                                  // синхронна частина циклу могла вже закінчитись
    if (busy) running = done;
    return done;
  };

  return {
    status: () => status,
    error: () => error,
    // Є що зберегти (змінилось, поки йшов запис, або запис не вдався).
    pending: () => dirty || busy,
    // Позначити «змінилось». Поки черга стоїть на конфлікті, відмові чи втраченій сесії, нічого не шлемо: стан застарів, склад відмовляє або треба увійти.
    push() {
      dirty = true;
      if (status === 'conflict' || status === 'broken' || status === 'auth') return Promise.resolve();
      return start();
    },
    // Після обриву чи відмови: спробувати ще (надішле найновіший стан).
    retry() {
      if (status !== 'offline' && status !== 'broken') return Promise.resolve();
      return start();
    },
    // Після підтягування чужого стану: нашого непідтвердженого кроку більше нема.
    reset() {
      dirty = false;
      if (!busy && status !== 'idle') set('idle');
    },
    // Проміс, що здається, коли черга спорожніла або зупинилась (idle / offline / conflict / broken / auth).
    idle: () => running ?? Promise.resolve(),
  };
}
