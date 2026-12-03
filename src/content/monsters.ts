import type { MonsterType } from '../engine'

/** Draft stats from SPEC §4.8 — tuned with the simulator in M5. */
export const MONSTERS = {
  mite: { name: 'Cinder Mite', hp: 2, speed: 4, attack: 3, defense: 3, range: 2 },
  bat: { name: 'Shade Bat', hp: 1, speed: 7, attack: 2, defense: 2, range: 3 },
  gloomcap: { name: 'Gloomcap', hp: 2, speed: 2, attack: 3, defense: 3, range: 6 },
  slateback: { name: 'Slateback', hp: 3, speed: 2, attack: 5, defense: 5, range: 2 },
  ashwyrm: { name: 'Ashwyrm', hp: 6, speed: 4, attack: 6, defense: 5, range: 4 },
} as const satisfies Record<string, MonsterType>

export type MonsterKey = keyof typeof MONSTERS
