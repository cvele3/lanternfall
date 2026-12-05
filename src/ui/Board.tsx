import { useMemo, useState, type KeyboardEvent } from 'react'
import {
  attackOptions,
  heroMoveOptions,
  heroPathTree,
  samePos,
  type GameState,
  type Pos,
} from '../engine'
import { spriteUrl } from './art/render'
import {
  floorTile,
  heroSprite,
  MONSTERS,
  numberSprite,
  STAIRS,
  THREAT_BADGE,
  UNKNOWN_MONSTER,
  WALL,
  type Sprite,
} from './art/sprites'
import type { Frame } from './frames'
import { moves as ghostMoves, type ThreatPreview } from './preview'
import styles from './game.module.css'

const T = 64 // tile size in SVG units (16 sprite pixels × 4)
const PX = T / 16
const FLOOR_VARIANTS = 6
const center = (p: Pos) => ({ x: p.x * T + T / 2, y: p.y * T + T / 2 })
const key = (p: Pos) => `${p.x},${p.y}`
const place = (p: Pos) => `column ${p.x + 1}, row ${p.y + 1}`

interface BoardProps {
  readonly state: GameState
  readonly frame: Frame | null
  readonly interactive: boolean
  readonly selectedTarget: number | null
  /** Threat preview for the hero's current tile (null when off or not the hero's turn). */
  readonly preview: ThreatPreview | null
  /** Threat preview for the hovered reachable tile, if any (R-20). */
  readonly hoverPreview: ThreatPreview | null
  /** The tile under the pointer or keyboard focus (owned by the parent). */
  readonly hovered: Pos | null
  readonly onHover: (p: Pos | null) => void
  readonly onMove: (to: Pos) => void
  readonly onSelectTarget: (id: number) => void
}

function activate(e: KeyboardEvent, fn: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

function SpriteImage({
  sprite,
  x,
  y,
  w = T,
  h = T,
}: {
  sprite: Sprite
  x: number
  y: number
  w?: number
  h?: number
}) {
  return (
    <image href={spriteUrl(sprite)} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
  )
}

/** Pixel corner brackets around a tile (selection and target markers). */
function Brackets({ className }: { className: string | undefined }) {
  const L = 4 * PX
  const t = PX
  const parts: [number, number, number, number][] = [
    [0, 0, L, t], [0, 0, t, L],
    [T - L, 0, L, t], [T - t, 0, t, L],
    [0, T - t, L, t], [0, T - L, t, L],
    [T - L, T - t, L, t], [T - t, T - L, t, L],
  ] // prettier-ignore
  return (
    <g className={className}>
      {parts.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} />
      ))}
    </g>
  )
}

function HpBadge({ hp }: { hp: number }) {
  const s = numberSprite(hp)
  const w = s[0]!.length * PX
  const h = s.length * PX
  return <SpriteImage sprite={s} x={T - w} y={T - h} w={w} h={h} />
}

export function Board({
  state,
  frame,
  interactive,
  selectedTarget,
  preview,
  hoverPreview,
  hovered,
  onHover,
  onMove,
  onSelectTarget,
}: BoardProps) {
  const { grid } = state

  const moves = useMemo(
    () =>
      interactive
        ? new Map(heroMoveOptions(state).map((r) => [key(r.pos), r.cost]))
        : new Map<string, number>(),
    [state, interactive],
  )
  const attacks = useMemo(() => new Map(attackOptions(state).map((o) => [o.target.id, o])), [state])
  const tree = useMemo(() => (interactive ? heroPathTree(state) : null), [state, interactive])

  const heroPos = frame?.hero ?? state.hero.pos
  const monsterPos = (id: number, fallback: Pos) => frame?.monsters[id] ?? fallback
  const hoveredMove = hovered !== null && moves.has(key(hovered)) ? hovered : null
  const path = hoveredMove ? (tree?.pathTo(hoveredMove) ?? null) : null
  const threat = (hoveredMove ? hoverPreview : null) ?? preview
  const target = selectedTarget === null ? undefined : attacks.get(selectedTarget)
  const light = center(heroPos)

  // Keyboard cursor (R-25): arrows move it, Enter acts, Escape hides it. It drives the
  // hover preview and is announced through a live region.
  const [cursor, setCursor] = useState<Pos | null>(null)
  const [focused, setFocused] = useState(false)
  const moveCursor = (p: Pos | null) => {
    setCursor(p)
    onHover(p)
  }
  const onBoardKey = (e: KeyboardEvent) => {
    setFocused(true)
    const from = cursor ?? state.hero.pos
    const delta: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }
    const d = delta[e.key]
    if (d) {
      e.preventDefault()
      moveCursor({
        x: Math.min(grid.width - 1, Math.max(0, from.x + d[0])),
        y: Math.min(grid.height - 1, Math.max(0, from.y + d[1])),
      })
    } else if (e.key === 'Home') {
      e.preventDefault()
      moveCursor(state.hero.pos)
    } else if (e.key === 'Escape') {
      moveCursor(null)
    } else if ((e.key === 'Enter' || e.key === ' ') && cursor && interactive) {
      e.preventDefault()
      const m = state.monsters.find((x) => samePos(x.pos, cursor))
      if (m) onSelectTarget(m.id)
      else if (moves.has(key(cursor))) onMove(cursor)
    }
  }
  const cursorText = cursor
    ? describeTile(
        state,
        cursor,
        moves,
        attacks,
        hoveredMove ? (hoverPreview?.damage ?? null) : null,
        preview?.attackers ?? [],
      )
    : ''

  const tiles = useMemo(
    () =>
      grid.tiles.map((tile, i) => {
        const x = i % grid.width
        const y = Math.floor(i / grid.width)
        const sprite =
          tile === 'wall'
            ? WALL
            : tile === 'stairs'
              ? STAIRS
              : floorTile(((x * 7 + y * 13 + state.floor * 5) % FLOOR_VARIANTS) + 1)
        return <SpriteImage key={i} sprite={sprite} x={x * T} y={y * T} />
      }),
    [grid, state.floor],
  )

  const moveTargets = [...moves].map(([k, cost]) => {
    const [x, y] = k.split(',').map(Number) as [number, number]
    const p = { x, y }
    const isHovered = hovered !== null && samePos(hovered, p)
    const label = numberSprite(cost, 'Y', 'k')
    const lw = label[0]!.length * PX
    const lh = label.length * PX
    return (
      <g key={k}>
        <rect
          className={styles.reachable}
          data-testid={`move-${x}-${y}`}
          x={x * T + PX}
          y={y * T + PX}
          width={T - 2 * PX}
          height={T - 2 * PX}
          role="button"
          tabIndex={-1}
          aria-label={`Move to ${place(p)}, costs ${cost} Speed`}
          onClick={() => onMove(p)}
          onKeyDown={(e) => activate(e, () => onMove(p))}
          onPointerEnter={() => onHover(p)}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover(p)}
          onBlur={() => onHover(null)}
        />
        {isHovered && (
          <g pointerEvents="none">
            <SpriteImage
              sprite={label}
              x={x * T + (T - lw) / 2}
              y={y * T + (T - lh) / 2}
              w={lw}
              h={lh}
            />
          </g>
        )}
      </g>
    )
  })

  return (
    <>
      <svg
        className={styles.board}
        viewBox={`0 0 ${grid.width * T} ${grid.height * T}`}
        role="application"
        aria-label={`Floor ${state.floor + 1} map`}
        aria-describedby="board-help"
        data-testid="board"
        tabIndex={0}
        onKeyDown={onBoardKey}
        onFocus={(e) => {
          // Show the cursor only for keyboard focus, not when a mouse click focuses the board.
          if (!e.currentTarget.matches(':focus-visible')) return
          setFocused(true)
          if (cursor === null) moveCursor(state.hero.pos)
        }}
        onBlur={() => setFocused(false)}
      >
        <defs>
          <radialGradient
            id="lantern-dark"
            gradientUnits="userSpaceOnUse"
            cx={light.x}
            cy={light.y}
            r={T * 6.5}
          >
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset="0.35" stopColor="#000" stopOpacity="0.08" />
            <stop offset="1" stopColor="#000" stopOpacity="0.62" />
          </radialGradient>
          <radialGradient
            id="lantern-warm"
            gradientUnits="userSpaceOnUse"
            cx={light.x}
            cy={light.y}
            r={T * 2.4}
          >
            <stop offset="0" stopColor="#ffb347" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g>{tiles}</g>
        <rect
          className={styles.lightWarm}
          width={grid.width * T}
          height={grid.height * T}
          fill="url(#lantern-warm)"
          pointerEvents="none"
        />
        <g>{moveTargets}</g>

        {path && (
          <g className={styles.pathPreview} pointerEvents="none">
            {path.map((p, i) => (
              <rect
                key={i}
                x={center(p).x - (i === path.length - 1 ? 3 : 2) * PX}
                y={center(p).y - (i === path.length - 1 ? 3 : 2) * PX}
                width={(i === path.length - 1 ? 6 : 4) * PX}
                height={(i === path.length - 1 ? 6 : 4) * PX}
              />
            ))}
          </g>
        )}

        {threat && (
          <g pointerEvents="none" data-testid="threat-preview" data-damage={threat.damage}>
            {threat.ghosts.map((g) => {
              const m = state.monsters.find((x) => x.id === g.id)
              if (!m) return null
              const moved = ghostMoves(g)
              return (
                <g key={g.id} data-testid={`ghost-${g.id}`} data-attacks={g.attacks}>
                  {moved && (
                    <>
                      <line
                        className={styles.ghostTrail}
                        x1={center(g.from).x}
                        y1={center(g.from).y}
                        x2={center(g.to).x}
                        y2={center(g.to).y}
                      />
                      <g
                        className={styles.ghost}
                        transform={`translate(${g.to.x * T}, ${g.to.y * T})`}
                      >
                        <SpriteImage sprite={MONSTERS[m.type] ?? UNKNOWN_MONSTER} x={0} y={0} />
                      </g>
                    </>
                  )}
                  {g.attacks && (
                    <g transform={`translate(${g.to.x * T}, ${g.to.y * T})`}>
                      <Brackets className={styles.threatBrackets} />
                      <g data-testid={`threat-badge-${g.id}`}>
                        <SpriteImage sprite={THREAT_BADGE} x={0} y={0} w={5 * PX} h={8 * PX} />
                      </g>
                    </g>
                  )}
                </g>
              )
            })}
            {hoveredMove && (
              <SpriteImage
                sprite={numberSprite(threat.damage, threat.damage > 0 ? 'e' : 'n', 'k')}
                x={hoveredMove.x * T}
                y={hoveredMove.y * T}
                w={numberSprite(threat.damage)[0]!.length * PX}
                h={7 * PX}
              />
            )}
          </g>
        )}

        {target && target.hasSight && (
          <line
            className={target.inRange ? styles.sightLine : styles.sightLineFar}
            x1={center(heroPos).x}
            y1={center(heroPos).y}
            x2={center(target.target.pos).x}
            y2={center(target.target.pos).y}
          />
        )}

        {state.monsters.map((m) => {
          const p = monsterPos(m.id, m.pos)
          const option = attacks.get(m.id)
          const attackable = (option?.maxHits ?? 0) > 0
          const selected = selectedTarget === m.id
          const select = () => onSelectTarget(m.id)
          return (
            <g
              key={m.id}
              className={`${styles.unit} ${styles.monster}`}
              style={{ transform: `translate(${p.x * T}px, ${p.y * T}px)` }}
              data-testid={`monster-${m.id}`}
              data-attackable={attackable}
              role={interactive ? 'button' : 'img'}
              tabIndex={interactive ? -1 : undefined}
              aria-label={`${m.name}, ${m.hp} of ${m.maxHp} Health, ${place(p)}${attackable ? ', can be attacked' : ''}`}
              onClick={interactive ? select : undefined}
              onKeyDown={interactive ? (e) => activate(e, select) : undefined}
            >
              <rect className={styles.hitArea} width={T} height={T} />
              <g className={styles.bob}>
                <SpriteImage sprite={MONSTERS[m.type] ?? UNKNOWN_MONSTER} x={0} y={0} />
              </g>
              <HpBadge hp={m.hp} />
              {attackable && !selected && <Brackets className={styles.bracketsTarget} />}
              {selected && (
                <rect
                  className={styles.selectedFrame}
                  data-testid={`selected-frame-${m.id}`}
                  x={PX / 2}
                  y={PX / 2}
                  width={T - PX}
                  height={T - PX}
                />
              )}
            </g>
          )
        })}

        <g
          className={`${styles.unit} ${styles.hero}`}
          style={{ transform: `translate(${heroPos.x * T}px, ${heroPos.y * T}px)` }}
          data-testid="hero"
          aria-label={`You, ${state.hero.hp} of ${state.hero.maxHp} Health, ${place(heroPos)}`}
          role="img"
        >
          <SpriteImage sprite={heroSprite(state.heroClass)} x={0} y={0} />
          <HpBadge hp={state.hero.hp} />
        </g>

        <rect
          width={grid.width * T}
          height={grid.height * T}
          fill="url(#lantern-dark)"
          pointerEvents="none"
        />
        {focused && cursor && (
          <g
            transform={`translate(${cursor.x * T}, ${cursor.y * T})`}
            pointerEvents="none"
            data-testid="cursor"
          >
            <Brackets className={styles.cursorBrackets} />
          </g>
        )}
      </svg>
      <p id="board-help" className="visually-hidden">
        Arrow keys move the cursor. Enter moves there or selects the monster on that tile. Home
        returns the cursor to you. Escape hides it.
      </p>
      <p className="visually-hidden" aria-live="polite" data-testid="board-cursor">
        {cursorText}
      </p>
    </>
  )
}

const TILE_NAME = { floor: 'floor', wall: 'wall', stairs: 'stairs' } as const

/** Screen-reader description of one tile for the keyboard cursor. */
function describeTile(
  state: GameState,
  p: Pos,
  moves: ReadonlyMap<string, number>,
  attacks: ReadonlyMap<number, ReturnType<typeof attackOptions>[number]>,
  damageIfEnded: number | null,
  attackers: readonly number[],
): string {
  const parts = [
    `${place(p)[0]!.toUpperCase()}${place(p).slice(1)}: ${TILE_NAME[state.grid.tiles[p.y * state.grid.width + p.x] ?? 'floor']}`,
  ]
  if (samePos(p, state.hero.pos)) parts.push(`you, ${state.hero.hp} of ${state.hero.maxHp} Health`)
  const m = state.monsters.find((x) => samePos(x.pos, p))
  if (m) {
    const o = attacks.get(m.id)
    parts.push(
      `${m.name}, ${m.hp} of ${m.maxHp} Health, Defense ${m.defense}` +
        (o && o.maxHits > 0
          ? ', can be attacked'
          : o && !o.inRange
            ? ', out of range'
            : o && !o.hasSight
              ? ', no line of sight'
              : ''),
    )
  }
  if (m && attackers.includes(m.id)) parts.push('will hit you if you end your turn now')
  const cost = moves.get(key(p))
  if (cost !== undefined) parts.push(`move here for ${cost} Speed`)
  if (damageIfEnded !== null) parts.push(`ending here: ${damageIfEnded} damage`)
  return parts.join(', ') + '.'
}
