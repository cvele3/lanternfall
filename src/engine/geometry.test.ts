import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { dist } from './geometry'
import { compareReadingOrder, parseGrid } from './grid'

const pos = (x: number, y: number) => ({ x, y })
const arbPos = fc.record({
  x: fc.integer({ min: -20, max: 20 }),
  y: fc.integer({ min: -20, max: 20 }),
})

describe('dist — SPEC §4.2 offset table', () => {
  it.each([
    ['one straight', 1, 0, 2],
    ['one diagonal', 1, 1, 3],
    ['two straight', 2, 0, 4],
    ['one diagonal + one straight', 2, 1, 5],
    ['two diagonals', 2, 2, 6],
    ['three straight', 3, 0, 6],
  ])('%s (%i,%i) → %i', (_label, dx, dy, expected) => {
    expect(dist(pos(0, 0), pos(dx, dy))).toBe(expected)
    expect(dist(pos(0, 0), pos(dy, dx))).toBe(expected)
    expect(dist(pos(5, 5), pos(5 - dx, 5 - dy))).toBe(expected)
  })

  it('is zero only for the same tile', () => {
    fc.assert(
      fc.property(arbPos, arbPos, (a, b) => (dist(a, b) === 0) === (a.x === b.x && a.y === b.y)),
    )
  })

  it('is symmetric', () => {
    fc.assert(fc.property(arbPos, arbPos, (a, b) => dist(a, b) === dist(b, a)))
  })

  it('satisfies the triangle inequality', () => {
    fc.assert(
      fc.property(arbPos, arbPos, arbPos, (a, b, c) => dist(a, c) <= dist(a, b) + dist(b, c)),
    )
  })
})

describe('grid helpers — SPEC §4.1', () => {
  it('parses ASCII rows into a row-major grid', () => {
    const g = parseGrid(['.#S', '...'])
    expect(g.width).toBe(3)
    expect(g.height).toBe(2)
    expect(g.tiles).toEqual(['floor', 'wall', 'stairs', 'floor', 'floor', 'floor'])
  })

  it('rejects ragged rows and unknown characters', () => {
    expect(() => parseGrid(['..', '.'])).toThrow()
    expect(() => parseGrid(['.x'])).toThrow()
  })

  it('orders by row, then column (reading order)', () => {
    const sorted = [pos(2, 1), pos(0, 1), pos(3, 0)].sort(compareReadingOrder)
    expect(sorted).toEqual([pos(3, 0), pos(0, 1), pos(2, 1)])
  })
})
