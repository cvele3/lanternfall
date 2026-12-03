import { PALETTE, type Sprite } from './sprites'

const cache = new Map<string, string>()

/**
 * Render a sprite to an SVG data URL. Horizontal runs of one colour become a single rect,
 * and `crispEdges` keeps pixels sharp at any scale.
 */
export function spriteUrl(
  sprite: Sprite,
  palette: Readonly<Record<string, string>> = PALETTE,
): string {
  const key = sprite.join('|')
  const hit = cache.get(key)
  if (hit) return hit
  const height = sprite.length
  const width = sprite[0]?.length ?? 0
  const rects: string[] = []
  sprite.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]!
      let end = x + 1
      while (end < row.length && row[end] === ch) end++
      const fill = palette[ch]
      if (ch !== '.' && fill)
        rects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${fill}"/>`)
      x = end
    }
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges">${rects.join('')}</svg>`
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`
  cache.set(key, url)
  return url
}

export function spriteSize(sprite: Sprite): { width: number; height: number } {
  return { width: sprite[0]?.length ?? 0, height: sprite.length }
}
