// Умовна схема поля до моменту матчу (№850, №887): своя розстановка під кожен момент, а не повтор епізоду.
// Координати — відсотки поля; ваші ворота внизу, чужі вгорі. «Трансляція» кладе ту саму схему боком.
// Запис: ти · свої · чужі · м'яч · шляхи [звідки, вигин, куди] · чий воротар видно.
import { MOMENTS } from './pitch-moments.js';

const SCHEMES = {
  bounce: { you: [48, 29], mates: [[24, 33]], opp: [[38, 18], [62, 20], [60, 35]], ball: [53, 25], paths: [[48, 29, 36, 23, 26, 32]], keeper: 'top' },
  cross: { you: [34, 18], mates: [[88, 32]], opp: [[48, 16], [38, 27]], ball: [68, 20], paths: [[88, 32, 62, 8, 37, 18]], keeper: 'top' },
  freekick: { you: [58, 40], mates: [[42, 41]], opp: [[45, 24], [51, 24], [57, 24]], ball: [58, 35], paths: [[58, 35, 74, 20, 58, 5]], keeper: 'top' },
  oneOnOne: { you: [50, 25], mates: [[72, 30]], opp: [[38, 38], [64, 40]], ball: [50, 20], paths: [[50, 20, 56, 14, 60, 4]], keeper: 'top' },
  press: { you: [42, 27], mates: [[22, 36]], opp: [[63, 18], [68, 32]], ball: [47, 23], paths: [[63, 18, 58, 12, 52, 10]], keeper: 'top' },
  run: { you: [60, 40], mates: [[30, 56]], opp: [[46, 37], [30, 34]], ball: [33, 52], paths: [[33, 52, 48, 34, 60, 22], [60, 40, 66, 30, 60, 22]], keeper: 'top' },
  backToGoal: { you: [50, 31], mates: [[26, 46], [74, 42]], opp: [[50, 22], [66, 24]], ball: [50, 37], paths: [[50, 37, 40, 44, 28, 46]], keeper: 'top' },
  penalty: { you: [50, 26], mates: [[26, 40], [74, 40]], opp: [[38, 41], [62, 41]], ball: [50, 19], paths: [[50, 19, 46, 12, 39, 4]], keeper: 'top' },
  cornerAttack: { you: [56, 15], mates: [[42, 12], [95, 5]], opp: [[50, 18], [38, 19], [64, 22]], ball: [82, 9], paths: [[94, 5, 78, 20, 59, 15]], keeper: 'top' },

  duel: { you: [38, 72], mates: [[58, 78]], opp: [[33, 64], [64, 66]], ball: [31, 69], paths: [[33, 64, 40, 70, 46, 84]], keeper: 'bottom' },
  carry: { you: [50, 62], mates: [[28, 72], [74, 70]], opp: [[50, 46], [80, 54]], ball: [50, 51], paths: [[50, 51, 56, 58, 52, 74]], keeper: 'bottom' },
  split: { you: [38, 68], mates: [[64, 68]], opp: [[50, 48], [53, 72]], ball: [50, 53], paths: [[50, 53, 49, 66, 54, 80]], keeper: 'bottom' },
  farPost: { you: [58, 80], mates: [[42, 76]], opp: [[86, 66], [68, 86]], ball: [83, 71], paths: [[86, 66, 74, 94, 66, 87]], keeper: 'bottom' },
  cornerDefence: { you: [50, 83], mates: [[40, 78], [64, 80]], opp: [[56, 84], [34, 85], [5, 95]], ball: [20, 90], paths: [[6, 95, 24, 76, 50, 83]], keeper: 'bottom' },
  loose: { you: [38, 74], mates: [[56, 82]], opp: [[64, 74], [48, 58]], ball: [51, 72], paths: [[38, 74, 44, 70, 49, 72]], keeper: 'bottom' },
  flank: { you: [80, 56], mates: [[56, 72]], opp: [[87, 46], [48, 76]], ball: [88, 52], paths: [[87, 46, 94, 62, 84, 80]], keeper: 'bottom' },
  longBall: { you: [44, 66], mates: [[68, 64]], opp: [[56, 62], [38, 36]], ball: [48, 52], paths: [[38, 36, 54, 52, 56, 80]], keeper: 'bottom' },
  lastMan: { you: [50, 76], mates: [], opp: [[50, 63]], ball: [50, 68], paths: [[50, 63, 56, 74, 52, 92]], keeper: 'bottom' },

  startAttack: { you: [50, 38], mates: [[26, 56], [74, 56], [50, 70]], opp: [[34, 28], [66, 28], [50, 44]], ball: [50, 50], paths: [], keeper: 'top' },
  startDefence: { you: [40, 72], mates: [[64, 72], [50, 58]], opp: [[34, 40], [66, 40], [50, 30]], ball: [50, 50], paths: [], keeper: 'bottom' },
};

const BY_SITUATION = {
  Н1: 'bounce', Н2: 'cross', Н3: 'freekick', Н4: 'oneOnOne', Н5: 'press', Н6: 'bounce', Н7: 'run', Н8: 'run', Н9: 'backToGoal', Н10: 'backToGoal', Н11: 'penalty', Н12: 'cornerAttack',
  З1: 'duel', З2: 'carry', З3: 'split', З4: 'farPost', З5: 'cornerDefence', З6: 'cornerAttack', З7: 'duel', З8: 'loose', З9: 'flank', З10: 'longBall', З11: 'cornerDefence', З12: 'lastMan',
};

const KEEPERS = { top: [50, 7], bottom: [50, 93] };

const SIDE = { t: 'top', b: 'bottom' };
const fromMoment = ([keeper, you, ball, mates, opp, paths]) => (Array.isArray(keeper)
  ? { keeper: SIDE[keeper[2]], keeperAt: [keeper[0], keeper[1]], you, ball, mates, opp, paths }
  : { keeper: SIDE[keeper], you, ball, mates, opp, paths });

// Стартова розстановка — запасна: для моменту без власної схеми.
const schemeFor = (id, pos) => (MOMENTS[id] ? fromMoment(MOMENTS[id]) : SCHEMES[BY_SITUATION[id]] || SCHEMES[pos === 'З' ? 'startDefence' : 'startAttack']);

function dots(scheme, place) {
  const dot = (kind, [x, y], text = '') => `<i class="${kind}" style="${place(x, y)}">${text}</i>`;
  return [
    scheme.keeper ? dot(scheme.keeper === 'top' ? 'opponent keeper' : 'mate keeper', scheme.keeperAt || KEEPERS[scheme.keeper]) : '',
    ...scheme.mates.map((p) => dot('mate', p)),
    ...scheme.opp.map((p) => dot('opponent', p)),
    dot('you', scheme.you, 'ТИ'),
    dot('ball', scheme.ball),
  ].join('');
}

// «Тактична дошка»: на комп’ютері поле вертикально, на вузькому екрані — боком (CSS крутить точки за --x / --y,
// шляхи є в обох поворотах). `scored` — 'us' чи 'them' підсвічує ворота, куди забили.
export function pitch(id, pos, scored = '') {
  const scheme = schemeFor(id, pos);
  const lines = (turn) => scheme.paths.map(([x1, y1, cx, cy, x2, y2]) => `<path d="M${turn(x1, y1)} Q${turn(cx, cy)} ${turn(x2, y2)}" vector-effect="non-scaling-stroke"/>`).join('');
  const svg = (name, turn) => `<svg class="${name}" viewBox="0 0 100 100" preserveAspectRatio="none">${lines(turn)}</svg>`;
  return `<div class="tactical-pitch ${scored ? `scored-${scored}` : ''}" aria-hidden="true"><u class="area top"></u><u class="area bottom"></u><s class="goal top"></s><s class="goal bottom"></s>${svg('tall', (x, y) => `${x} ${y}`)}${svg('wide', (x, y) => `${100 - y} ${x}`)}${dots(scheme, (x, y) => `--x:${x};--y:${y}`)}</div>`;
}

// «Трансляція»: та сама схема боком (чужі ворота праворуч), поле на всю ширину.
export function stadium(id, pos, scored = '') {
  const scheme = schemeFor(id, pos);
  const place = (x, y) => `left:${Math.min(95, Math.max(5, 100 - y))}%;top:${Math.min(88, Math.max(10, x))}%`;
  // Без воріт і штрафних розстановка біля своїх воріт виглядала обрізаною.
  const marks = '<u class="area own"></u><u class="area their"></u><s class="goal own"></s><s class="goal their"></s>';
  return `<div class="stadium-frame ${scored ? `scored-${scored}` : ''}"><div class="pitch-lines" aria-hidden="true">${marks}${dots(scheme, place)}</div></div>`;
}
