import type { FloorDef } from '../engine'
import type { MonsterKey } from './monsters'

interface Spawn {
  readonly type: MonsterKey
  readonly pos: { readonly x: number; readonly y: number }
}
const at = (type: MonsterKey, x: number, y: number): Spawn => ({ type, pos: { x, y } })

/**
 * Draft floors for the M4 vertical slice (Upper Shafts zone). The full 12-floor campaign
 * is authored in M5. Legend: `.` floor, `#` wall, `S` stairs (hero start).
 */
export const FLOORS: readonly FloorDef[] = [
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
    spawns: [at('gloomcap', 3, 0), at('mite', 0, 1), at('mite', 6, 1)],
  },
]
