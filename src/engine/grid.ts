import type { Grid, Pos, Tile } from './types'

const TILE_CHARS: Readonly<Record<string, Tile>> = { '.': 'floor', '#': 'wall', S: 'stairs' }

/** Parse ASCII rows: `.` floor, `#` wall, `S` stairs. Throws on ragged rows or unknown chars. */
export function parseGrid(rows: readonly string[]): Grid {
  const height = rows.length
  const width = rows[0]?.length ?? 0
  if (height === 0 || width === 0) throw new Error('Grid must have at least one tile')
  const tiles: Tile[] = []
  rows.forEach((row, y) => {
    if (row.length !== width)
      throw new Error(`Row ${y} has length ${row.length}, expected ${width}`)
    for (const [x, ch] of [...row].entries()) {
      const tile = TILE_CHARS[ch]
      if (tile === undefined) throw new Error(`Unknown tile '${ch}' at (${x},${y})`)
      tiles.push(tile)
    }
  })
  return { width, height, tiles }
}

export function inBounds(g: Grid, p: Pos): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < g.width && p.y < g.height
}

export function indexOf(g: Grid, p: Pos): number {
  return p.y * g.width + p.x
}

export function posOf(g: Grid, index: number): Pos {
  return { x: index % g.width, y: Math.floor(index / g.width) }
}

/** Tile at a position, or undefined when out of bounds. */
export function tileAt(g: Grid, p: Pos): Tile | undefined {
  return inBounds(g, p) ? g.tiles[indexOf(g, p)] : undefined
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y
}

/** Reading order: by row, then column (SPEC §4.1). Usable as an Array.sort comparator. */
export function compareReadingOrder(a: Pos, b: Pos): number {
  return a.y - b.y || a.x - b.x
}
