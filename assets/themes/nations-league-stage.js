// Кабінет Ліги націй («Вимпели», вибір Богдана 27.12.2026): прапори збірних і шапка. Кличе лише сторінка кабінету; немає файла — кабінет працює без прапорів.
// Правиться -stage.js; nations-league.js — бойова копія, пише tools/promote.py. Прапори — flagcdn.com, як на борді.
window.NL = (() => {
  // Дивізіони А і Б сезону 2026/27 (жеребкування УЄФА): у шапці всі однакові, нікого не виділено.
  const A = { 'Іспанія': 'es', 'Франція': 'fr', 'Португалія': 'pt', 'Німеччина': 'de', 'Італія': 'it', 'Англія': 'gb-eng', 'Нідерланди': 'nl', 'Хорватія': 'hr', 'Бельгія': 'be', 'Туреччина': 'tr',
    'Данія': 'dk', 'Сербія': 'rs', 'Норвегія': 'no', 'Греція': 'gr', 'Чехія': 'cz', 'Уельс': 'gb-wls' };
  const B = { 'Україна': 'ua', 'Польща': 'pl', 'Швейцарія': 'ch', 'Австрія': 'at', 'Шотландія': 'gb-sct', 'Румунія': 'ro', 'Швеція': 'se', 'Угорщина': 'hu', 'Грузія': 'ge', 'Словенія': 'si',
    'Ірландія': 'ie', 'Боснія': 'ba', 'Ізраїль': 'il', 'Північна Македонія': 'mk', 'Косово': 'xk', 'Північна Ірландія': 'gb-nir' };
  const C = { 'Кіпр': 'cy', 'Естонія': 'ee', 'Фарери': 'fo' };                // з дивізіону C — ті, хто грає в нашому Турнірі
  const REST = { 'Білорусь': 'by', 'Словаччина': 'sk', 'Фінляндія': 'fi', 'Ісландія': 'is', 'Албанія': 'al', 'Чорногорія': 'me', 'Болгарія': 'bg', 'Вірменія': 'am', 'Азербайджан': 'az',
    'Казахстан': 'kz', 'Молдова': 'md', 'Литва': 'lt', 'Латвія': 'lv', 'Люксембург': 'lu', 'Мальта': 'mt', 'Андорра': 'ad', 'Сан-Марино': 'sm', 'Гібралтар': 'gi', 'Ліхтенштейн': 'li' };
  const ISO = { ...A, ...B, ...C, ...REST };
  // Вузька форма: вертикальні смуги стискаємо, а не обрізаємо (інакше Ірландія — біла, Румунія — жовта), герб збоку тримаємо в кадрі (Словенія без герба — інший прапор).
  const FIT = { fr: 1, be: 1, ie: 1, ro: 1, it: 1, md: 1, ad: 1 };
  const POS = { si: 17, pt: 36, no: 30, dk: 30, fo: 30, se: 32, fi: 32, is: 32, es: 30, tr: 30, sk: 20, by: 0, gr: 0, cz: 10, mt: 0, az: 50 };
  const bg = (n, w) => { const c = ISO[n]; return `background-image:url(https://flagcdn.com/w${w}/${c}.png)` + (FIT[c] ? ';background-size:100% 100%' : '') + (c in POS ? `;background-position:${POS[c]}% center` : ''); };
  if (!document.getElementById('nl-fonts')) { const l = document.createElement('link'); l.id = 'nl-fonts'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Fira+Sans+Condensed:wght@400;500;600;700&family=Fira+Sans+Extra+Condensed:wght@600;700;800&display=swap'; document.head.append(l); }
  return {
    flag: (n) => ISO[n] ? `<i class="nl-flag" style="${bg(n, 160)}" aria-hidden="true"></i>` : '',
    hero: () => Object.keys({ ...A, ...B, ...C }).map(n => `<span class="nl-pen"><b><s style="${bg(n, 160)}"></s></b></span>`).join(''),
  };
})();
