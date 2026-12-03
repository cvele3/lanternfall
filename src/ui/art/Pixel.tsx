import { spriteUrl } from './render'
import type { Sprite } from './sprites'

interface PixelImgProps {
  readonly sprite: Sprite
  /** CSS pixels per sprite pixel. */
  readonly scale: number
  readonly className?: string | undefined
  readonly alt?: string
}

/** A sprite as an HTML image, scaled by whole pixels so it stays crisp. */
export function PixelImg({ sprite, scale, className, alt = '' }: PixelImgProps) {
  return (
    <img
      src={spriteUrl(sprite)}
      width={(sprite[0]?.length ?? 0) * scale}
      height={sprite.length * scale}
      className={className}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      style={{ imageRendering: 'pixelated' }}
      draggable={false}
    />
  )
}
