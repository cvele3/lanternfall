import { useState } from 'react'
import type { DieIndex, Stats } from '../engine'
import styles from './game.module.css'

type Assignable = 'speed' | 'attack' | 'defense'
const ROWS: readonly { stat: Assignable; label: string }[] = [
  { stat: 'speed', label: 'Speed' },
  { stat: 'attack', label: 'Attack' },
  { stat: 'defense', label: 'Defense' },
]

export type Assignment = Record<Assignable, DieIndex>

interface DiceTrayProps {
  readonly dice: readonly number[]
  readonly base: Stats
  readonly disabled: boolean
  readonly onConfirm: (a: Assignment) => void
}

const PIPS: Record<number, readonly [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
} // prettier-ignore

export function Die({ value }: { readonly value: number }) {
  return (
    <svg className={styles.die} viewBox="0 0 30 30" aria-hidden="true">
      <rect x={1} y={1} width={28} height={28} rx={6} />
      {(PIPS[value] ?? []).map(([cx, cy], i) => (
        <circle key={i} cx={7 + cx * 8} cy={7 + cy * 8} r={2.6} />
      ))}
    </svg>
  )
}

/**
 * R-02: each stat row picks one die. Picking a die another row already holds swaps them,
 * so a complete assignment is always a permutation.
 */
export function DiceTray({ dice, base, disabled, onConfirm }: DiceTrayProps) {
  const [picked, setPicked] = useState<Partial<Record<Assignable, DieIndex>>>({})

  const choose = (stat: Assignable, die: DieIndex) =>
    setPicked((prev) => {
      const next = { ...prev }
      const holder = ROWS.find((r) => r.stat !== stat && prev[r.stat] === die)?.stat
      if (holder) {
        if (prev[stat] === undefined) delete next[holder]
        else next[holder] = prev[stat]
      }
      next[stat] = die
      return next
    })

  const complete =
    picked.speed !== undefined && picked.attack !== undefined && picked.defense !== undefined

  return (
    <section className={styles.panel} aria-labelledby="dice-title" data-testid="dice-tray">
      <h2 id="dice-title">Assign your dice</h2>
      <p className={styles.hint}>
        Rolled{' '}
        {dice.map((d, i) => (
          <span key={i} className={styles.inlineDie} data-testid={`rolled-${i}`}>
            {d}
          </span>
        ))}
        . Give each stat one die.
      </p>
      {ROWS.map(({ stat, label }) => {
        const die = picked[stat]
        return (
          <div key={stat} className={styles.assignRow} role="radiogroup" aria-label={label}>
            <span className={styles.assignLabel}>{label}</span>
            {dice.map((value, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={die === i}
                aria-label={`${label}: die ${i + 1} showing ${value}`}
                className={styles.dieButton}
                data-testid={`assign-${stat}-${i}`}
                disabled={disabled}
                onClick={() => choose(stat, i as DieIndex)}
              >
                <Die value={value} />
              </button>
            ))}
            <span className={styles.assignTotal}>
              {base[stat]}
              {die !== undefined ? ` + ${dice[die]} = ${base[stat] + dice[die]!}` : ' + ?'}
            </span>
          </div>
        )
      })}
      <button
        type="button"
        className={styles.primary}
        data-testid="confirm-dice"
        disabled={disabled || !complete}
        onClick={() => complete && onConfirm(picked as Assignment)}
      >
        Confirm
      </button>
    </section>
  )
}
