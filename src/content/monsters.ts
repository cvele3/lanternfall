import type { MonsterType } from '../engine'

/** v1 stats (SPEC §4.8), balanced with the simulator — see SPEC §7 for results. */
export const MONSTERS = {
  mite: { name: 'Cinder Mite', hp: 2, speed: 5, attack: 6, defense: 3, range: 2 },
  bat: { name: 'Shade Bat', hp: 1, speed: 7, attack: 6, defense: 3, range: 3 },
  gloomcap: { name: 'Gloomcap', hp: 2, speed: 2, attack: 6, defense: 4, range: 6 },
  slateback: { name: 'Slateback', hp: 4, speed: 4, attack: 11, defense: 5, range: 2 },
  ashwyrm: { name: 'Ashwyrm', hp: 6, speed: 4, attack: 11, defense: 5, range: 4 },
} as const satisfies Record<string, MonsterType>

export type MonsterKey = keyof typeof MONSTERS
