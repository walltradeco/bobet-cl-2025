// Випадковість гри: зерно лежить у стані. Тому збереження чи відкат (№725) повертає той самий кидок: удача не перекидається.
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const copy = (x) => JSON.parse(JSON.stringify(x));

// Окремий потік зі зерна кар'єри (не зсуває головний): свої числа КОЖНОЇ кар'єри — як у симуляторі (№568).
export function fork(seed, tag) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const ch of tag) h = Math.imul(h ^ ch.charCodeAt(0), 0x85ebca6b) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function next(state) {
  if (state.script) return state.script.shift(); // лише для звірки з симулятором: задані кидки
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const int = (state, n) => Math.floor(next(state) * n);
export const between = (state, a, b) => a + (b - a) * next(state);

export function gauss(state, mu, sd) {
  const u = Math.max(next(state), 1e-12);
  const v = next(state);
  return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Небачене — навмання; коли все бачене — те, що бачили найдавніше (№707, №708).
export function oldest(state, list, seen, key) {
  const fresh = list.filter((x) => !(key(x) in seen));
  const got = fresh.length ? fresh[int(state, fresh.length)] : list.slice().sort((a, b) => seen[key(a)] - seen[key(b)])[0];
  state.memory.tick += 1;
  seen[key(got)] = state.memory.tick;
  return got;
}
