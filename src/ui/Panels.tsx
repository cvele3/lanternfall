import { useEffect, useRef } from 'react'
import {
  attackOptions,
  STAT_NAMES,
  type Campaign,
  type GameState,
  type Reward,
  type StatName,
} from '../engine'
import { PixelImg } from './art/Pixel'
import { FLAME, FLAME_OUT } from './art/sprites'
import styles from './game.module.css'
import type { LogLine } from './useGame'

const LABEL: Record<StatName, string> = {
  speed: 'Speed',
  attack: 'Attack',
  defense: 'Defense',
  range: 'Range',
}

export function StatusPanel({ state }: { readonly state: GameState }) {
  const { hero, totals } = state
  return (
    <section className={styles.panel} aria-label="Status" data-testid="status">
      <div className={styles.health} aria-label={`Health ${hero.hp} of ${hero.maxHp}`}>
        {Array.from({ length: hero.maxHp }, (_, i) => (
          <PixelImg key={i} sprite={i < hero.hp ? FLAME : FLAME_OUT} scale={3} />
        ))}
        <span className={styles.healthText}>
          {hero.hp}/{hero.maxHp}
        </span>
      </div>
      <dl className={styles.stats}>
        {STAT_NAMES.map((stat) => {
          const left =
            stat === 'speed' ? state.speedLeft : stat === 'attack' ? state.attackLeft : null
          return (
            <div key={stat} data-testid={`stat-${stat}`}>
              <dt>{LABEL[stat]}</dt>
              <dd>
                {totals === null ? (
                  <>base {hero.base[stat]}</>
                ) : left !== null ? (
                  <>
                    <strong>{left}</strong> / {totals[stat]} left
                  </>
                ) : (
                  <strong>{totals[stat]}</strong>
                )}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

interface TurnPanelProps {
  readonly state: GameState
  readonly selectedTarget: number | null
  readonly disabled: boolean
  readonly onHit: (target: number, hits: number) => void
  readonly onEndTurn: () => void
}

export function TurnPanel({ state, selectedTarget, disabled, onHit, onEndTurn }: TurnPanelProps) {
  const option = attackOptions(state).find((o) => o.target.id === selectedTarget)
  let reason = ''
  if (option) {
    if (!option.inRange) reason = 'Out of Range.'
    else if (!option.hasSight) reason = 'No line of sight.'
    else if (option.maxHits === 0) reason = `Needs ${option.costPerHit} Attack per hit.`
  }
  return (
    <section className={styles.panel} aria-label="Your turn" data-testid="turn-panel">
      <h2>Your move</h2>
      {option ? (
        <div className={styles.target} data-testid="target-info">
          <p>
            <strong>{option.target.name}</strong> · Health {option.target.hp}/{option.target.maxHp}{' '}
            · Defense {option.target.defense} (cost per hit) · Attack {option.target.attack} · Range{' '}
            {option.target.range} · Speed {option.target.speed}
          </p>
          {reason ? (
            <p className={styles.hint}>{reason}</p>
          ) : (
            <div className={styles.hitButtons}>
              {Array.from({ length: option.maxHits }, (_, i) => i + 1).map((hits) => (
                <button
                  key={hits}
                  type="button"
                  disabled={disabled}
                  data-testid={`hit-${hits}`}
                  onClick={() => onHit(option.target.id, hits)}
                >
                  Hit ×{hits} <small>({hits * option.costPerHit} Attack)</small>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className={styles.hint}>
          Click a highlighted tile to move, or a monster to inspect and attack it.
        </p>
      )}
      <button
        type="button"
        className={styles.primary}
        data-testid="end-turn"
        disabled={disabled}
        onClick={onEndTurn}
      >
        End turn
      </button>
    </section>
  )
}

interface RewardPanelProps {
  readonly state: GameState
  readonly campaign: Campaign
  readonly disabled: boolean
  readonly onChoose: (r: Reward) => void
}

export function RewardPanel({ state, campaign, disabled, onChoose }: RewardPanelProps) {
  const { hero } = state
  return (
    <section className={styles.panel} aria-labelledby="reward-title" data-testid="reward-panel">
      <h2 id="reward-title">Floor {state.floor + 1} cleared</h2>
      <p className={styles.hint}>Choose one before descending.</p>
      <button
        type="button"
        className={styles.primary}
        disabled={disabled}
        data-testid="reward-heal"
        onClick={() => onChoose({ kind: 'heal' })}
      >
        Rest: heal to {hero.maxHp} Health <small>(now {hero.hp})</small>
      </button>
      <div className={styles.upgrades}>
        {STAT_NAMES.map((stat) => (
          <button
            key={stat}
            type="button"
            disabled={disabled || hero.base[stat] >= campaign.statCap}
            data-testid={`reward-${stat}`}
            onClick={() => onChoose({ kind: 'upgrade', stat })}
          >
            {LABEL[stat]} {hero.base[stat]} → {hero.base[stat] + 1}
          </button>
        ))}
      </div>
    </section>
  )
}

export function LogPanel({ log }: { readonly log: readonly LogLine[] }) {
  const end = useRef<HTMLLIElement>(null)
  useEffect(() => {
    // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect
    // must return nothing or a cleanup function.
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [log])
  return (
    <section className={`${styles.panel} ${styles.logPanel}`} aria-label="Log">
      <ol className={styles.log} aria-live="polite" data-testid="log">
        {log.map((l, i) => (
          <li key={l.id} ref={i === log.length - 1 ? end : undefined}>
            {l.text}
          </li>
        ))}
      </ol>
    </section>
  )
}
