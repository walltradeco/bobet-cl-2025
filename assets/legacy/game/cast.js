// Імена й відмінки для позначок у текстах ({coach.gen}, {club.loc}).
// Люди тут вигадані на час пробної версії: справжні імена (тренери, партнери клубів) з'являться з базою світу.
const person = (n, gen, dat, acc, ins, voc) => ({ '': n, gen, dat, acc, ins, voc });
const place = (n, gen, dat, acc, ins, loc) => ({ '': n, gen, dat, acc, ins, loc });
const same = (n) => place(n, n, n, n, n, n);

const PEOPLE = {
  mate: person('Назар', 'Назара', 'Назарові', 'Назара', 'Назаром', 'Назаре'),
  captain: person('Ігор', 'Ігоря', 'Ігореві', 'Ігоря', 'Ігорем', 'Ігорю'),
  coach: person('Савчук', 'Савчука', 'Савчукові', 'Савчука', 'Савчуком', 'Савчуку'),
  doctor: person('Левченко', 'Левченка', 'Левченкові', 'Левченка', 'Левченком', 'Левченку'),
  rival: person('Бойко', 'Бойка', 'Бойкові', 'Бойка', 'Бойком', 'Бойку'),
  newcomer: person('Остап', 'Остапа', 'Остапові', 'Остапа', 'Остапом', 'Остапе'),
  agent: person('Руденко', 'Руденка', 'Руденкові', 'Руденка', 'Руденком', 'Руденку'),
};

const MADRID = place('Мадрид', 'Мадрида', 'Мадриду', 'Мадрид', 'Мадридом', 'Мадриді');
const MANCHESTER = place('Манчестер', 'Манчестера', 'Манчестеру', 'Манчестер', 'Манчестером', 'Манчестері');
const LONDON = place('Лондон', 'Лондона', 'Лондону', 'Лондон', 'Лондоном', 'Лондоні');
const BARCELONA = place('Барселона', 'Барселони', 'Барселоні', 'Барселону', 'Барселоною', 'Барселоні');
const DORTMUND = place('Дортмунд', 'Дортмунда', 'Дортмунду', 'Дортмунд', 'Дортмундом', 'Дортмунді');
const MILAN = place('Мілан', 'Мілана', 'Мілану', 'Мілан', 'Міланом', 'Мілані');
const KYIV = place('Київ', 'Києва', 'Києву', 'Київ', 'Києвом', 'Києві');

export const CLUBS = {
  'Реал Мадрид': { club: place('Реал', 'Реала', 'Реалу', 'Реал', 'Реалом', 'Реалі'), city: MADRID },
  'Манчестер Сіті': { club: same('Сіті'), city: MANCHESTER },
  'Арсенал': { club: place('Арсенал', 'Арсенала', 'Арсеналу', 'Арсенал', 'Арсеналом', 'Арсеналі'), city: LONDON },
  'Барселона': { club: BARCELONA, city: BARCELONA },
  'Челсі': { club: same('Челсі'), city: LONDON },
  'Дортмунд': { club: DORTMUND, city: DORTMUND },
  'Мілан': { club: MILAN, city: MILAN },
  'Динамо Київ': { club: same('Динамо'), city: KYIV },
};

// Суперники молодіжки — вигадані.
export const OPPONENTS = ['Вітрило', 'Явір', 'Північна Брама', 'Маяк', 'Граніт', 'Метеор'];

export function castFor(hero) {
  const name = hero.name;
  return { ...PEOPLE, ...CLUBS[hero.club], hero: person(name, name, name, name, name, name) };
}

export function fill(text, cast) {
  return text.replace(/\{([a-z_]+)(?:\.([a-z]+))?\}/g, (whole, who, form) => {
    const forms = cast[who];
    const got = forms && forms[form || ''];
    if (got === undefined) throw new Error(`невідома позначка ${whole}`);
    return got;
  });
}
