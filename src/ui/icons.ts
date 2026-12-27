import { h } from './dom.ts';

/** Small signs of eleven by eleven dots, drawn here: `#` is a dot. */
const DOTS = {
  food: ['.#.#.#.....', '.#.#.#..##.', '.#.#.#.###.', '.#.#.#.###.', '.#####.###.', '..###..###.', '...#...##..', '...#....#..', '...#....#..', '...#....#..', '...#....#..'],
  water: ['.....#.....', '....###....', '....###....', '...#####...', '...#####...', '..#######..', '..#######..', '..#.#####..', '..##.####..', '...#####...', '....###....'],
  rest: ['...........', '.....#####.', '........#..', '.......#...', '..####.####', '.....#.....', '....#......', '...#.......', '..####.....', '...........', '...........'],
  breath: ['...........', '......##...', '.....##....', '....##.....', '...##......', '..#######..', '.....##....', '....##.....', '...##......', '..##.......', '...........'],
  ill: ['..##...##..', '..#.....#..', '...#...#...', '..#.....#..', '.#..#.#..#.', '.#.#.#.#.#.', '.#..#.#..#.', '.#.#.#.#.#.', '..#.....#..', '...#####...', '...........'],
  health: ['...........', '..##...##..', '.####.####.', '.#########.', '.#########.', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....', '...........'],
} as const;
export type Icon = keyof typeof DOTS;

const drawn = new Map<Icon, string>();
export function icon(name: Icon): HTMLElement {
  let url = drawn.get(name);
  if (url === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 11;
    const ink = canvas.getContext('2d');
    if (ink) {
      ink.fillStyle = '#fff';
      DOTS[name].forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && ink.fillRect(x, y, 1, 1)));
    }
    drawn.set(name, (url = canvas.toDataURL()));
  }
  const el = h('i', 'icon');
  el.style.setProperty('--icon', `url("${url}")`);
  el.setAttribute('aria-hidden', 'true');
  return el;
}
