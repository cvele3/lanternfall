import type { FloorDef } from '../engine'
import type { MonsterKey } from './monsters'

interface Spawn {
  readonly type: MonsterKey
  readonly pos: { readonly x: number; readonly y: number }
}
const at = (type: MonsterKey, x: number, y: number): Spawn => ({ type, pos: { x, y } })

/**
 * The Lanternfall campaign: 12 original floors in four zones (SPEC §4.8).
 * Legend: `.` floor, `#` wall, `S` stairs (hero start). Coordinates are (column, row) from 0.
 */
export const FLOORS: readonly FloorDef[] = [
  // ---- Zone 1: Upper Shafts — Cinder Mites and Shade Bats ----
  {
    id: 'shafts-1',
    rows: [
      '.......', //
      '.......',
      '..#....',
      '.....#.',
      '.#.....',
      '.......',
      '...S...',
    ],
    spawns: [at('mite', 1, 1), at('mite', 5, 1)],
  },
  {
    id: 'shafts-2',
    rows: [
      '...#...', //
      '.......',
      '.##..#.',
      '.......',
      '.#..##.',
      '.......',
      'S......',
    ],
    spawns: [at('mite', 6, 0), at('bat', 3, 1), at('mite', 0, 2)],
  },
  {
    id: 'shafts-3',
    rows: [
      '.......', //
      '.#...#.',
      '...#...',
      '.#...#.',
      '...#...',
      '.......',
      '...S...',
    ],
    spawns: [at('bat', 3, 0), at('mite', 0, 1), at('mite', 6, 1)],
  },

  // ---- Zone 2: Fungal Galleries — Gloomcaps shoot from afar ----
  {
    id: 'galleries-1',
    rows: [
      '...#...', //
      '.#.#.#.',
      '.......',
      '##.#.##',
      '.......',
      '.#...#.',
      'S......',
    ],
    spawns: [at('gloomcap', 2, 0), at('mite', 0, 2), at('mite', 6, 2)],
  },
  {
    id: 'galleries-2',
    rows: [
      '.......', //
      '..#.#..',
      '.#...#.',
      '...#...',
      '.#...#.',
      '..#.#..',
      '...S...',
    ],
    spawns: [at('gloomcap', 0, 0), at('gloomcap', 6, 0), at('bat', 3, 2), at('mite', 3, 0)],
  },
  {
    id: 'galleries-3',
    rows: [
      '.#...#.', //
      '.......',
      '#..#..#',
      '...#...',
      '#.....#',
      '..#.#..',
      '...S...',
    ],
    spawns: [at('gloomcap', 2, 0), at('gloomcap', 4, 0), at('mite', 0, 1), at('mite', 6, 1)],
  },

  // ---- Zone 3: Flooded Works — Slatebacks hold the line ----
  {
    id: 'works-1',
    rows: [
      '.......', //
      '.##.##.',
      '.......',
      '.#...#.',
      '.#.#.#.',
      '.......',
      'S......',
    ],
    spawns: [at('slateback', 3, 0), at('mite', 0, 0), at('bat', 6, 2), at('gloomcap', 6, 0)],
  },
  {
    id: 'works-2',
    rows: [
      '...#...', //
      '.#...#.',
      '...#...',
      '#.....#',
      '...#...',
      '.#...#.',
      '......S',
    ],
    spawns: [at('slateback', 2, 0), at('gloomcap', 3, 1), at('bat', 0, 2), at('mite', 6, 2)],
  },
  {
    id: 'works-3',
    rows: [
      '.......', //
      '.#.#.#.',
      '.......',
      '##...##',
      '.......',
      '.#.#.#.',
      '...S...',
    ],
    spawns: [at('slateback', 1, 0), at('slateback', 5, 0), at('bat', 0, 2)],
  },

  // ---- Zone 4: The Furnace — everything, then the Ashwyrm ----
  {
    id: 'furnace-1',
    rows: [
      '..#.#..', //
      '.......',
      '.#...#.',
      '...#...',
      '.#...#.',
      '.......',
      '..S....',
    ],
    spawns: [
      at('slateback', 3, 1),
      at('gloomcap', 0, 0),
      at('gloomcap', 6, 0),
      at('bat', 3, 2),
      at('mite', 6, 1),
    ],
  },
  {
    id: 'furnace-2',
    rows: [
      '.......', //
      '.#.#.#.',
      '.......',
      '.#.#.#.',
      '.......',
      '.#.#.#.',
      '...S...',
    ],
    spawns: [
      at('slateback', 2, 0),
      at('mite', 4, 0),
      at('gloomcap', 6, 2),
      at('bat', 0, 2),
      at('mite', 3, 2),
    ],
  },
  {
    id: 'furnace-heart',
    rows: [
      '.......', //
      '.#...#.',
      '.......',
      '...#...',
      '.......',
      '.#...#.',
      '...S...',
    ],
    spawns: [at('ashwyrm', 3, 0), at('bat', 0, 0), at('bat', 6, 0)],
  },
]
