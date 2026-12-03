import type { Campaign } from '../engine'
import { FLOORS } from './floors'
import { MONSTERS } from './monsters'

export const LANTERNFALL: Campaign = {
  id: 'lanternfall-v1',
  hero: { maxHp: 6, base: { speed: 1, attack: 1, defense: 1, range: 2 } },
  statCap: 9,
  classRules: { brace: 1, skirmishSpeed: 4, emberDamage: 1, flipHealthCost: 1 },
  monsters: MONSTERS,
  floors: FLOORS,
}
