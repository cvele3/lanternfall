import { describe, expect, it } from 'vitest'
import { MONSTERS as MONSTER_TYPES } from '../../content/monsters'
import { spriteUrl } from './render'
import {
  floorTile,
  HERO,
  MONSTERS,
  numberSprite,
  PALETTE,
  STAIRS,
  UNKNOWN_MONSTER,
  WALL,
  wordSprite,
  type Sprite,
} from './sprites'

const all: Record<string, Sprite> = {
  HERO,
  WALL,
  STAIRS,
  UNKNOWN_MONSTER,
  floor0: floorTile(0),
  floor7: floorTile(7),
  ...MONSTERS,
}

describe('pixel art', () => {
  it.each(Object.entries(all))('%s is 16×16 and uses only palette colours', (_name, sprite) => {
    expect(sprite).toHaveLength(16)
    for (const row of sprite) {
      expect(row).toHaveLength(16)
      for (const ch of row) expect(ch === '.' || ch in PALETTE, `unknown colour '${ch}'`).toBe(true)
    }
  })

  it('every campaign monster type has its own sprite', () => {
    for (const key of Object.keys(MONSTER_TYPES)) expect(MONSTERS[key], key).toBeDefined()
  })

  it('floor variants differ but are deterministic', () => {
    expect(floorTile(3)).toEqual(floorTile(3))
    expect(floorTile(3)).not.toEqual(floorTile(4))
  })

  it('renders numbers and words as rectangular sprites', () => {
    for (const s of [numberSprite(7), numberSprite(12), wordSprite('LANTERNFALL')]) {
      const w = s[0]!.length
      for (const row of s) expect(row).toHaveLength(w)
    }
    expect(numberSprite(12)[0]).toHaveLength(9) // border + 3 + gap + 3 + border
  })

  it('produces cached SVG data URLs', () => {
    const a = spriteUrl(HERO)
    expect(a.startsWith('data:image/svg+xml,')).toBe(true)
    expect(spriteUrl(HERO)).toBe(a)
  })
})
