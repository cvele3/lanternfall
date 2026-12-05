/**
 * Writes e2e fixtures: saved runs at specific points that are impractical to reach by
 * playing in a browser test. Regenerate with `npm run fixtures` after save/schema changes.
 */
import { writeFileSync } from 'node:fs'
import { LANTERNFALL } from '../src/content/campaign'
import { createGame, parseGrid, posOf, type GameState } from '../src/engine'
import { loadRun, saveRun, SAVE_KEY, type KeyValueStore } from '../src/persist/save'

const last = LANTERNFALL.floors.length - 1
const grid = parseGrid(LANTERNFALL.floors[last]!.rows)
const stairs = posOf(grid, grid.tiles.indexOf('stairs'))
const boss = LANTERNFALL.monsters['ashwyrm']!
const base = createGame(LANTERNFALL, 1).state

// Final floor, the Ashwyrm at 1 Health directly above the hero, dice not yet assigned.
const victory: GameState = {
  ...base,
  floor: last,
  turn: 99,
  grid,
  hero: { ...base.hero, pos: stairs },
  monsters: [
    {
      ...boss,
      id: 99,
      type: 'ashwyrm',
      pos: { x: stairs.x, y: stairs.y - 1 },
      hp: 1,
      maxHp: boss.hp,
    },
  ],
  nextMonsterId: 100,
  dice: [6, 6, 6],
}

// Floor 1, the hero's turn with 1 Health and Defense 2, a Cinder Mite (Attack 6) adjacent:
// ending the turn now would be fatal.
const firstGrid = parseGrid(LANTERNFALL.floors[0]!.rows)
const firstStairs = posOf(firstGrid, firstGrid.tiles.indexOf('stairs'))
const mite = LANTERNFALL.monsters['mite']!
const lethal: GameState = {
  ...base,
  phase: 'hero',
  hero: { ...base.hero, pos: firstStairs, hp: 1 },
  monsters: [
    {
      ...mite,
      id: 1,
      type: 'mite',
      pos: { x: firstStairs.x - 1, y: firstStairs.y },
      maxHp: mite.hp,
    },
  ],
  nextMonsterId: 2,
  dice: [1, 1, 1],
  totals: { speed: 2, attack: 2, defense: 2, range: 2 },
  speedLeft: 0,
  attackLeft: 0,
}

const store = new Map<string, string>()
const kv: KeyValueStore = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, v),
  removeItem: (k) => void store.delete(k),
}
saveRun(
  kv,
  { state: victory, log: [{ id: 1, text: 'Fixture: the last floor.' }], history: [] },
  new Date(0),
)
if (loadRun(kv, LANTERNFALL).kind !== 'ok') throw new Error('fixture does not load')
writeFileSync('e2e/fixtures/victory-save.json', store.get(SAVE_KEY)!)
console.log('wrote e2e/fixtures/victory-save.json')

saveRun(
  kv,
  { state: lethal, log: [{ id: 1, text: 'Fixture: one hit from death.' }], history: [] },
  new Date(0),
)
if (loadRun(kv, LANTERNFALL).kind !== 'ok') throw new Error('lethal fixture does not load')
writeFileSync('e2e/fixtures/lethal-save.json', store.get(SAVE_KEY)!)
console.log('wrote e2e/fixtures/lethal-save.json')
