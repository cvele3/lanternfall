import type { GameEvent, GameState, Pos } from '../engine'

/** One animation step: where the hero and each monster are drawn. */
export interface Frame {
  readonly hero: Pos
  readonly monsters: Readonly<Record<number, Pos>>
}

/**
 * Step-by-step positions for movement events, starting from `before`. Used to animate the
 * hero's and each monster's path one tile at a time (monsters in activation order).
 */
export function buildFrames(before: GameState, events: readonly GameEvent[]): Frame[] {
  let hero = before.hero.pos
  let monsters: Record<number, Pos> = Object.fromEntries(before.monsters.map((m) => [m.id, m.pos]))
  const frames: Frame[] = []
  for (const e of events) {
    if (e.type === 'heroMoved')
      for (const p of e.path) {
        hero = p
        frames.push({ hero, monsters })
      }
    if (e.type === 'monsterMoved')
      for (const p of e.path) {
        monsters = { ...monsters, [e.id]: p }
        frames.push({ hero, monsters })
      }
  }
  return frames
}
