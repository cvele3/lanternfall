import { parseGrid, samePos, shortestPaths, tileAt, type Campaign, type Grid } from '../engine'

/** Structural checks for campaign content (SPEC §4.8). Returns human-readable problems. */
export function validateCampaign(c: Campaign): string[] {
  const problems: string[] = []
  if (c.floors.length === 0) problems.push('Campaign has no floors')

  for (const [key, m] of Object.entries(c.monsters)) {
    for (const stat of ['hp', 'defense'] as const)
      if (!(Number.isInteger(m[stat]) && m[stat] >= 1)) problems.push(`${key}: ${stat} must be ≥ 1`)
    for (const stat of ['speed', 'attack', 'range'] as const)
      if (!(Number.isInteger(m[stat]) && m[stat] >= 0)) problems.push(`${key}: ${stat} must be ≥ 0`)
  }

  c.floors.forEach((f, i) => {
    const where = `floor ${i + 1} (${f.id})`
    let grid: Grid
    try {
      grid = parseGrid(f.rows)
    } catch (e) {
      problems.push(`${where}: ${(e as Error).message}`)
      return
    }
    const stairs = grid.tiles.flatMap((t, idx) => (t === 'stairs' ? [idx] : []))
    if (stairs.length !== 1) problems.push(`${where}: needs exactly one stairs tile`)
    if (f.spawns.length === 0) problems.push(`${where}: has no monsters`)

    f.spawns.forEach((s, si) => {
      if (!(s.type in c.monsters)) problems.push(`${where}: unknown monster type ${s.type}`)
      if (tileAt(grid, s.pos) !== 'floor')
        problems.push(`${where}: spawn ${si} at (${s.pos.x},${s.pos.y}) is not a floor tile`)
      if (f.spawns.some((o, oi) => oi < si && samePos(o.pos, s.pos)))
        problems.push(`${where}: two spawns share (${s.pos.x},${s.pos.y})`)
    })

    const start = stairs[0]
    if (start !== undefined) {
      const origin = { x: start % grid.width, y: Math.floor(start / grid.width) }
      const tree = shortestPaths(grid, origin, { canEnter: (p) => tileAt(grid, p) !== 'wall' })
      grid.tiles.forEach((t, idx) => {
        const p = { x: idx % grid.width, y: Math.floor(idx / grid.width) }
        if (t !== 'wall' && tree.costTo(p) === undefined)
          problems.push(`${where}: tile (${p.x},${p.y}) cannot be reached from the stairs`)
      })
    }
  })
  return problems
}
