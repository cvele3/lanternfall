import type { Campaign } from '../engine'
import { FLOORS } from './floors'
import { MONSTERS } from './monsters'

export const LANTERNFALL: Campaign = {
  id: 'lanternfall-draft-1',
  hero: { maxHp: 6, base: { speed: 1, attack: 1, defense: 1, range: 2 } },
  statCap: 9,
  monsters: MONSTERS,
  floors: FLOORS,
}
