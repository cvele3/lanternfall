/** Board tile kinds (SPEC §4.1). */
export type Tile = 'floor' | 'wall' | 'stairs'

/** Grid coordinate. Origin top-left; x = column, y = row. */
export interface Pos {
  readonly x: number
  readonly y: number
}

/** Rectangular board, tiles stored row-major (index = y * width + x). */
export interface Grid {
  readonly width: number
  readonly height: number
  readonly tiles: readonly Tile[]
}
