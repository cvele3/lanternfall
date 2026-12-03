import { useMemo, useState, type KeyboardEvent } from 'react'
import {
  attackOptions,
  heroMoveOptions,
  heroPathTree,
  samePos,
  type GameState,
  type Pos,
} from '../engine'
import type { Frame } from './frames'
import styles from './game.module.css'

const T = 64 // tile size in SVG units
const center = (p: Pos) => ({ x: p.x * T + T / 2, y: p.y * T + T / 2 })
const key = (p: Pos) => `${p.x},${p.y}`
const place = (p: Pos) => `column ${p.x + 1}, row ${p.y + 1}`

interface BoardProps {
  readonly state: GameState
  readonly frame: Frame | null
  readonly interactive: boolean
  readonly selectedTarget: number | null
  readonly onMove: (to: Pos) => void
  readonly onSelectTarget: (id: number) => void
}

function activate(e: KeyboardEvent, fn: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

export function Board({
  state,
  frame,
  interactive,
  selectedTarget,
  onMove,
  onSelectTarget,
}: BoardProps) {
  const [hovered, setHovered] = useState<Pos | null>(null)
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
  const preview = hovered && moves.has(key(hovered)) ? (tree?.pathTo(hovered) ?? null) : null
  const target = selectedTarget === null ? undefined : attacks.get(selectedTarget)

  const tiles = grid.tiles.map((tile, i) => {
    const p = { x: i % grid.width, y: Math.floor(i / grid.width) }
    return <rect key={i} className={styles[tile]} x={p.x * T} y={p.y * T} width={T} height={T} />
  })

  const moveTargets = [...moves].map(([k, cost]) => {
    const [x, y] = k.split(',').map(Number) as [number, number]
    const p = { x, y }
    const isHovered = hovered !== null && samePos(hovered, p)
    return (
      <g key={k}>
        <rect
          className={styles.reachable}
          data-testid={`move-${x}-${y}`}
          x={x * T + 2}
          y={y * T + 2}
          width={T - 4}
          height={T - 4}
          rx={6}
          role="button"
          tabIndex={0}
          aria-label={`Move to ${place(p)}, costs ${cost} Speed`}
          onClick={() => onMove(p)}
          onKeyDown={(e) => activate(e, () => onMove(p))}
          onPointerEnter={() => setHovered(p)}
          onPointerLeave={() => setHovered(null)}
          onFocus={() => setHovered(p)}
          onBlur={() => setHovered(null)}
        />
        {isHovered && (
          <text
            className={styles.costLabel}
            x={x * T + T / 2}
            y={y * T + T / 2 + 6}
            textAnchor="middle"
          >
            {cost}
          </text>
        )}
      </g>
    )
  })

  return (
    <svg
      className={styles.board}
      viewBox={`0 0 ${grid.width * T} ${grid.height * T}`}
      aria-label={`Floor ${state.floor + 1} map`}
      data-testid="board"
    >
      <g>{tiles}</g>
      <g>{moveTargets}</g>

      {preview && (
        <polyline
          className={styles.pathPreview}
          points={[heroPos, ...preview].map((p) => `${center(p).x},${center(p).y}`).join(' ')}
        />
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
        const classes = [
          styles.unit,
          styles.monster,
          attackable && styles.attackable,
          selected && styles.selected,
        ]
          .filter(Boolean)
          .join(' ')
        return (
          <g
            key={m.id}
            className={classes}
            style={{ transform: `translate(${p.x * T}px, ${p.y * T}px)` }}
            data-testid={`monster-${m.id}`}
            data-attackable={attackable}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={`${m.name}, ${m.hp} of ${m.maxHp} Health, ${place(p)}${attackable ? ', can be attacked' : ''}`}
            onClick={interactive ? select : undefined}
            onKeyDown={interactive ? (e) => activate(e, select) : undefined}
          >
            <rect x={8} y={8} width={T - 16} height={T - 16} rx={9} />
            <text className={styles.glyph} x={16} y={24}>
              {m.name[0]}
            </text>
            <text className={styles.hp} x={T / 2} y={T / 2 + 9} textAnchor="middle">
              {m.hp}
            </text>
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
        <rect x={8} y={8} width={T - 16} height={T - 16} rx={9} />
        <text className={styles.hp} x={T / 2} y={T / 2 + 9} textAnchor="middle">
          {state.hero.hp}
        </text>
      </g>
    </svg>
  )
}
