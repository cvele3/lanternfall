/**
 * Seeded, serializable PRNG (mulberry32). The whole state is one uint32 stored in the game
 * state, so a saved run resumes the identical sequence (R-22, R-23, D-11).
 */
export type RngState = number

const UINT32 = 2 ** 32

function nextUint32(state: RngState): { value: number; state: RngState } {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { value: (t ^ (t >>> 14)) >>> 0, state: next }
}

/** Uniform integer in 1..sides, without modulo bias (rejection sampling). */
export function rollDie(state: RngState, sides: number): { value: number; state: RngState } {
  if (!Number.isInteger(sides) || sides < 1) throw new Error(`Invalid die size ${sides}`)
  const limit = UINT32 - (UINT32 % sides)
  let s = state >>> 0
  for (;;) {
    const r = nextUint32(s)
    s = r.state
    if (r.value < limit) return { value: (r.value % sides) + 1, state: s }
  }
}

export function rollDice(
  state: RngState,
  count: number,
  sides: number,
): { values: number[]; state: RngState } {
  const values: number[] = []
  let s = state
  for (let i = 0; i < count; i++) {
    const r = rollDie(s, sides)
    values.push(r.value)
    s = r.state
  }
  return { values, state: s }
}

/** FNV-1a 32-bit hash, for human-readable seeds. */
export function seedFromString(text: string): RngState {
  let h = 0x811c9dc5
  for (const ch of new TextEncoder().encode(text)) {
    h ^= ch
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
