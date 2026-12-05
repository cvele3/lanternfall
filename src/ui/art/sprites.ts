/**
 * Original pixel art for Lanternfall. Each sprite is a grid of palette characters;
 * '.' is transparent. Symmetric sprites are written as a left half and mirrored.
 */

export type Sprite = readonly string[]

export const PALETTE: Readonly<Record<string, string>> = {
  k: '#120c09', // outline
  // stone floor
  a: '#2b231d',
  b: '#382c23',
  c: '#1d1712',
  d: '#4c3e31',
  // walls
  W: '#7d6d60',
  w: '#5e5046',
  x: '#3f352e',
  m: '#261f1a',
  // stairs
  S: '#9a7a4a',
  s: '#6b5232',
  v: '#0a0706',
  g: '#c77a2a',
  // lantern light
  L: '#ffd27a',
  Y: '#fff3c9',
  y: '#f0a33a',
  // hero
  t: '#2f5560',
  T: '#4f8794',
  f: '#e8c39e',
  // ember / red
  r: '#a8321e',
  R: '#e0562a',
  o: '#ffb347',
  u: '#5e1a10',
  // bat
  p: '#3b2a52',
  P: '#6a529a',
  e: '#ff5a5a',
  // gloomcap
  q: '#2e6b5e',
  Q: '#4fae95',
  z: '#a8ffd8',
  n: '#d8cfb8',
  N: '#a39a84',
  // slate
  i: '#5d6670',
  I: '#97a3ae',
  j: '#383e45',
}

/** Mirror left halves into full symmetric rows. */
function mirror(half: readonly string[]): Sprite {
  return half.map((row) => row + [...row].reverse().join(''))
}

/** Overlay `top` onto `base`; '.' in `top` keeps the base pixel. */
export function overlay(base: Sprite, top: Sprite): Sprite {
  return base.map((row, y) =>
    [...row]
      .map((ch, x) => (top[y]?.[x] !== undefined && top[y]![x] !== '.' ? top[y]![x] : ch))
      .join(''),
  )
}

// ---- Characters ------------------------------------------------------------------------

const HERO_BODY = mirror([
  '........',
  '......kk',
  '.....kTt',
  '....kTtt',
  '....ktff',
  '....kfkf',
  '....kfff',
  '....kkff',
  '...kTttt',
  '..kTtttt',
  '..ktTttt',
  '..ktTttt',
  '..kttttt',
  '..kttkkk',
  '...kk...',
  '........',
])

const HERO_LANTERN: Sprite = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..............k.',
  '.............k.k',
  '............kkkk',
  '...........fkLYk',
  '............kYLk',
  '............kLLk',
  '............kkkk',
  '................',
  '................',
]

export const HERO: Sprite = overlay(HERO_BODY, HERO_LANTERN)

export const MONSTERS: Readonly<Record<string, Sprite>> = {
  mite: mirror([
    '........',
    '........',
    '...k....',
    '....k...',
    '....kkkk',
    '...kRRrr',
    '...kRYrr',
    '..kRoRrr',
    'k.krrrro',
    '.kkrrRrr',
    'k.krrrrr',
    '.kkrrrRr',
    '...kkrrr',
    '..k.kkkk',
    '.k......',
    '........',
  ]),
  bat: mirror([
    '........',
    '........',
    '........',
    'k.....k.',
    'kk....kk',
    'kPk..kpp',
    'kPPkkpep',
    'kpPPpppp',
    'kppPpppp',
    '.kpkPppp',
    '..k.kppp',
    '......kp',
    '......kk',
    '........',
    '........',
    '........',
  ]),
  gloomcap: mirror([
    '........',
    '....kkkk',
    '..kkqqqq',
    '.kqqQzqq',
    'kqQQqqqq',
    'kqqqqqzq',
    'kzqqqqqq',
    'kkqqqqqq',
    '.kkkkkkk',
    '....knnn',
    '....knzn',
    '....knnn',
    '....kNnn',
    '...kkNNn',
    '...kkkkk',
    '........',
  ]),
  slateback: mirror([
    '........',
    '........',
    '........',
    '....kkkk',
    '..kkIIii',
    '.kIIiiij',
    '.kIiijii',
    'kIiiijIi',
    'kiiijiii',
    'kjiiijii',
    'kjjiijjj',
    '.kjjjkkk',
    '..kkkjoj',
    '.k.k.kkk',
    '........',
    '........',
  ]),
  ashwyrm: mirror([
    '.n......',
    '.nn.....',
    '..nk....',
    '..kRk...',
    '.kRRRkkk',
    'kRRrrrrr',
    'kRrYYrrr',
    'kRrkYrrr',
    'krrrrrrr',
    'kurrrrrr',
    '.kurrkrr',
    '.kuurrrr',
    '..kuuooo',
    '..kkuooo',
    '...kkkkk',
    '........',
  ]),
}

/** Used for monster types without dedicated art (e.g. test content). */
export const UNKNOWN_MONSTER: Sprite = mirror([
  '........',
  '........',
  '...kkkkk',
  '..krrrrr',
  '.krRrrrr',
  '.krYkrrr',
  '.krrrrrr',
  '.krrrrrr',
  '.krrkkrr',
  '.krrrrrr',
  '..krrrrr',
  '..kkrkrk',
  '..k.k.k.',
  '........',
  '........',
  '........',
])

// ---- Tiles -----------------------------------------------------------------------------

export const WALL: Sprite = [
  'WWWWWWWmWWWWWWWW',
  'WwwwwwwmWwwwwwwx',
  'WwwwwwwmWwwwwwwx',
  'Wwwwwwwmwwwwwwwx',
  'xxxxxxxmxxxxxxxx',
  'mmmmmmmmmmmmmmmm',
  'WWWmWWWWWWWWmWWW',
  'WwwmWwwwwwwwmWwx',
  'WwwmWwwwwwwwmWwx',
  'xxxmxxxxxxxxmxxx',
  'mmmmmmmmmmmmmmmm',
  'WWWWWWWmWWWWWWWW',
  'WwwwwwwmWwwwwwwx',
  'Wwwwwwwmwwwwwwwx',
  'xxxxxxxmxxxxxxxx',
  'mmmmmmmmmmmmmmmm',
]

export const STAIRS: Sprite = [
  'aaaaaaaaaaaaaaac',
  'a' + 'k'.repeat(13) + 'ac',
  'ak' + 'S'.repeat(11) + 'kac',
  'ak' + 's'.repeat(11) + 'kac',
  'a' + 'k'.repeat(13) + 'ac',
  'akk' + 'S'.repeat(9) + 'kkac',
  'akk' + 's'.repeat(9) + 'kkac',
  'a' + 'k'.repeat(13) + 'ac',
  'akkk' + 'S'.repeat(7) + 'kkkac',
  'akkk' + 's'.repeat(7) + 'kkkac',
  'a' + 'k'.repeat(13) + 'ac',
  'akkkkk' + 'ggg' + 'kkkkkac',
  'akkkkk' + 'gLg' + 'kkkkkac',
  'akkkkkk' + 'g' + 'kkkkkkac',
  'aaaaaaaaaaaaaaac',
  'cccccccccccccccc',
]

/** Deterministic stone floor with a darker seam on the right and bottom edges. */
export function floorTile(variant: number): Sprite {
  let h = (variant * 2654435761) >>> 0
  const rand = () => {
    h ^= h << 13
    h >>>= 0
    h ^= h >>> 17
    h ^= h << 5
    h >>>= 0
    return h / 2 ** 32
  }
  const rows: string[] = []
  for (let y = 0; y < 16; y++) {
    let row = ''
    for (let x = 0; x < 16; x++) {
      if (x === 15 || y === 15) row += 'c'
      else {
        const r = rand()
        row += r < 0.07 ? 'b' : r < 0.1 ? 'c' : r < 0.12 ? 'd' : 'a'
      }
    }
    rows.push(row)
  }
  return rows
}

// ---- Pixel text ------------------------------------------------------------------------

const DIGITS: Readonly<Record<string, Sprite>> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
}

/** A number in the 3×5 pixel font with a 1-pixel gap and a 1-pixel border, using `fg`/`bg` chars. */
export function numberSprite(n: number, fg = 'Y', bg = 'k'): Sprite {
  const glyphs = String(n)
    .split('')
    .map((ch) => DIGITS[ch] ?? DIGITS['0']!)
  const rows: string[] = []
  for (let y = 0; y < 5; y++)
    rows.push(bg + glyphs.map((g) => g[y]!.replaceAll('#', fg).replaceAll('.', bg)).join(bg) + bg)
  const edge = bg.repeat(rows[0]!.length)
  return [edge, ...rows, edge]
}

const LETTERS: Readonly<Record<string, Sprite>> = {
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
}

/** A word in the 5×7 pixel font (only the letters of the title are defined). */
export function wordSprite(word: string, fg = 'y', shade = 'u'): Sprite {
  const glyphs = word.split('').map((ch) => LETTERS[ch] ?? LETTERS['L']!)
  const rows: string[] = []
  for (let y = 0; y < 7; y++) rows.push(glyphs.map((g) => g[y]!).join('.'))
  // Drop shadow one pixel down and right.
  const w = rows[0]!.length + 1
  const out: string[] = Array.from({ length: 8 }, () => '.'.repeat(w))
  const put = (x: number, y: number, ch: string) => {
    out[y] = out[y]!.slice(0, x) + ch + out[y]!.slice(x + 1)
  }
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && put(x + 1, y + 1, shade)))
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && put(x, y, fg)))
  return out
}

// ---- UI icons --------------------------------------------------------------------------

const PIP_LAYOUT: Readonly<Record<number, readonly [number, number][]>> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
} // prettier-ignore

/** A 13×13 bone-white die with 2×2 pips. */
export function dieSprite(value: number): Sprite {
  const size = 13
  const grid = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1
      const corner = (x === 0 || x === size - 1) && (y === 0 || y === size - 1)
      if (corner) return '.'
      if (edge) return 'k'
      return x === size - 2 || y === size - 2 ? 'N' : 'n'
    }),
  )
  for (const [cx, cy] of PIP_LAYOUT[value] ?? []) {
    const px = 2 + cx * 3.5
    const py = 2 + cy * 3.5
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const)
      grid[Math.round(py) + dy]![Math.round(px) + dx] = 'k'
  }
  return grid.map((r) => r.join(''))
}

export const FLAME: Sprite = [
  '...k...',
  '..kyk..',
  '..kyk..',
  '.kyLyk.',
  '.kyLyk.',
  'kyLYLyk',
  'kyLYLyk',
  '.kyyyk.',
  '..kkk..',
]

export const FLAME_OUT: Sprite = FLAME.map((row) => row.replace(/[yLY]/g, 'x'))

// ---- Class colours -----------------------------------------------------------------------

/** Replace palette characters (e.g. the hero's cloak) to make variants. */
export function recolor(sprite: Sprite, map: Readonly<Record<string, string>>): Sprite {
  return sprite.map((row) => [...row].map((ch) => map[ch] ?? ch).join(''))
}

/** Cloak colours per class: shadow `t` and highlight `T` of the hero sprite. */
const CLOAKS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  warden: { t: 'i', T: 'I' },
  tinker: { t: 'q', T: 'Q' },
  skirmisher: { t: 'r', T: 'R' },
  emberwitch: { t: 'p', T: 'P' },
}

export function heroSprite(heroClass: string | null): Sprite {
  const map = heroClass === null ? undefined : CLOAKS[heroClass]
  return map ? recolor(HERO, map) : HERO
}

/** Threat badge: a red "!" (shape cue so threats don't rely on colour alone, WCAG 1.4.1). */
export const THREAT_BADGE: Sprite = [
  'kkkkk',
  'keeek',
  'keeek',
  'keeek',
  'kkekk',
  'kkkkk',
  'keeek',
  'kkkkk',
]
