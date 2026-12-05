/**
 * Audit G (docs/AUDIT.md, manual DOC-05): the spec's numbers must match the game data, so
 * documentation drift fails loudly instead of being found by reading.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LANTERNFALL } from '../src/content/campaign'

const spec = readFileSync(new URL('../docs/SPEC.md', import.meta.url), 'utf8')

describe('SPEC §4.8 matches src/content', () => {
  it('monster table rows equal the monster stats', () => {
    for (const m of Object.values(LANTERNFALL.monsters)) {
      const row = spec
        .split('\n')
        .find((line) => line.startsWith(`| ${m.name} `) || line.startsWith(`| ${m.name} (`))
      expect(row, `SPEC has no row for ${m.name}`).toBeDefined()
      const nums = row!
        .split('|')
        .slice(2, 7)
        .map((c) => Number(c.trim()))
      expect(nums, m.name).toEqual([m.hp, m.speed, m.attack, m.defense, m.range])
    }
  })

  it('hero stats and floor count', () => {
    const { hero } = LANTERNFALL
    expect(spec).toContain(
      `Health ${hero.maxHp} (max ${hero.maxHp}); base Speed ${hero.base.speed}, Attack ${hero.base.attack}, Defense ${hero.base.defense}, Range ${hero.base.range}.`,
    )
    expect(LANTERNFALL.floors).toHaveLength(12)
    expect(spec).toContain('**Floors:** 12 hand-authored maps')
  })

  it('class numbers', () => {
    const r = LANTERNFALL.classRules
    expect(spec).toContain(`reduced by \`BRACE\` (${r.brace};`)
    expect(spec).toContain(`pay \`FLIP_COST\` Health (${r.flipHealthCost};`)
    expect(spec).toContain(`gain \`SKIRMISH\` Speed (${r.skirmishSpeed})`)
    expect(spec).toContain(`deal ${r.emberDamage} damage to a monster in Range and sight`)
  })

  it('stat cap', () => {
    expect(spec).toContain(`Base stats cap at \`statCap\` (default ${LANTERNFALL.statCap})`)
  })
})
