// Імена й відмінки для позначок у текстах ({coach.gen}, {club.loc}).
// Люди тут вигадані на час пробної версії: справжні імена (тренери, партнери клубів) з'являться з базою світу.
import { CLUB_NAMES } from './data-clubs.js';

const person = (n, gen, dat, acc, ins, voc) => ({ '': n, gen, dat, acc, ins, voc });

const PEOPLE = {
  mate: person('Назар', 'Назара', 'Назарові', 'Назара', 'Назаром', 'Назаре'),
  captain: person('Ігор', 'Ігоря', 'Ігореві', 'Ігоря', 'Ігорем', 'Ігорю'),
  coach: person('Савчук', 'Савчука', 'Савчукові', 'Савчука', 'Савчуком', 'Савчуку'),
  doctor: person('Левченко', 'Левченка', 'Левченкові', 'Левченка', 'Левченком', 'Левченку'),
  rival: person('Бойко', 'Бойка', 'Бойкові', 'Бойка', 'Бойком', 'Бойку'),
  newcomer: person('Остап', 'Остапа', 'Остапові', 'Остапа', 'Остапом', 'Остапе'),
  agent: person('Руденко', 'Руденка', 'Руденкові', 'Руденка', 'Руденком', 'Руденку'),
  agent_origin: { '': 'одесит' },                              // звідки агент — одне слово, не відмінюється
};

// Клуби світу й їхні міста (124, з країною) — згенеровано з `tools/stories_clubs_ua.py`.
export const CLUBS = CLUB_NAMES;

// Суперники молодіжки — вигадані.
export const OPPONENTS = ['Вітрило', 'Явір', 'Північна Брама', 'Маяк', 'Граніт', 'Метеор'];

export function castFor(hero) {
  const name = hero.name;
  const prev = hero.prev ? { club_prev: CLUBS[hero.prev].club } : {};
  return { ...PEOPLE, ...CLUBS[hero.club], ...prev, hero: person(name, name, name, name, name, name) };
}

export function fill(text, cast) {
  return text.replace(/\{([a-z_]+)(?:\.([a-z]+))?\}/g, (whole, who, form) => {
    const forms = cast[who];
    const got = forms && forms[form || ''];
    if (got === undefined) throw new Error(`невідома позначка ${whole}`);
    return got;
  });
}
