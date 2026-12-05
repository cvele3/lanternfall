import { useEffect, useRef, useState } from 'react'
import {
  attackOptions,
  STAT_NAMES,
  type Campaign,
  type GameState,
  type Reward,
  type StatName,
} from '../engine'
import { classInfo } from '../content/classes'
import { PixelImg } from './art/Pixel'
import { FLAME, FLAME_OUT } from './art/sprites'
import styles from './game.module.css'
import type { ThreatPreview } from './preview'
import type { LogLine } from './useGame'

const LABEL: Record<StatName, string> = {
  speed: 'Speed',
  attack: 'Attack',
  defense: 'Defense',
  range: 'Range',
}

function powerStatus(state: GameState): string {
  if (state.heroClass === null) return ''
  if (state.heroClass === 'skirmisher') return 'every turn'
  if (state.braceReduction > 0) return 'active this turn'
  return state.powerUsedThisFloor ? 'used on this floor' : 'ready'
}

export function StatusPanel({ state }: { readonly state: GameState }) {
  const { hero, totals } = state
  const info = classInfo(state.heroClass)
  return (
    <section className={styles.panel} aria-label="Status" data-testid="status">
      {state.heroClass !== null && (
        <p className={styles.classLine} data-testid="class-status">
          <strong>{info.name}</strong> · {info.power}: {powerStatus(state)}
        </p>
      )}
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
  readonly campaign: Campaign
  readonly selectedTarget: number | null
  readonly disabled: boolean
  readonly onHit: (target: number, hits: number) => void
  readonly onEndTurn: () => void
  readonly onBrace: () => void
  readonly onEmber: (target: number) => void
  readonly preview: ThreatPreview | null
  /** True when the preview is for the hovered tile rather than the hero's tile. */
  readonly previewIsHover: boolean
  /** R-28: ending the turn where the hero stands would be fatal (known only with the preview). */
  readonly fatalIfEnded: boolean
}

export function TurnPanel({
  state,
  campaign,
  selectedTarget,
  disabled,
  onHit,
  onEndTurn,
  onBrace,
  onEmber,
  preview,
  previewIsHover,
  fatalIfEnded,
}: TurnPanelProps) {
  // R-28: the first press on a fatal End turn only arms it; any change of state disarms it.
  const [armedFor, setArmedFor] = useState<GameState | null>(null)
  const armed = fatalIfEnded && armedFor === state
  const option = attackOptions(state).find((o) => o.target.id === selectedTarget)
  const powerReady = !state.powerUsedThisFloor
  const canEmber =
    state.heroClass === 'emberwitch' && powerReady && !!option && option.inRange && option.hasSight
  let reason = ''
  if (option) {
    if (!option.inRange) reason = 'Out of Range.'
    else if (!option.hasSight) reason = 'No line of sight.'
    else if (option.maxHits === 0) reason = `Needs ${option.costPerHit} Attack per hit.`
  }
  return (
    <section className={styles.panel} aria-label="Your turn" data-testid="turn-panel">
      <h2>Your move</h2>
      {preview && (
        <p
          className={`${styles.previewLine} ${preview.damage === 0 ? styles.previewSafe : ''}`}
          data-testid="preview-line"
        >
          {previewIsHover ? 'Move there and end your turn: ' : 'If you end your turn here: '}
          <strong>{preview.damage} damage</strong>
          {preview.attackers.length > 0 && (
            <>
              {' '}
              ({preview.totalAttack} Attack ÷ {preview.defense} Defense
              {preview.reduced > 0 ? `, −${preview.reduced} braced` : ''})
            </>
          )}
          {previewIsHover ? '.' : '. Hover a tile to check it.'}
        </p>
      )}
      {option ? (
        <div className={styles.target} data-testid="target-info">
          <p>
            <strong>{option.target.name}</strong> · Health {option.target.hp}/{option.target.maxHp}{' '}
            · Defense {option.target.defense} (cost per hit) · Attack {option.target.attack} · Range{' '}
            {option.target.range} · Speed {option.target.speed}
          </p>
          {canEmber && (
            <button
              type="button"
              className={styles.powerButton}
              disabled={disabled}
              data-testid="power-ember"
              onClick={() => onEmber(option.target.id)}
            >
              Ember: {campaign.classRules.emberDamage} damage <small>(free, ignores Defense)</small>
            </button>
          )}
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
      {state.heroClass === 'warden' &&
        (state.braceReduction > 0 ? (
          <p className={styles.hint} data-testid="braced">
            Braced: {state.braceReduction} less damage this turn.
          </p>
        ) : (
          <button
            type="button"
            className={styles.powerButton}
            disabled={disabled || !powerReady}
            data-testid="power-brace"
            onClick={onBrace}
          >
            Brace: −{campaign.classRules.brace} damage this turn{' '}
            <small>{powerReady ? '(once per floor)' : '(used on this floor)'}</small>
          </button>
        ))}
      {state.heroClass === 'emberwitch' && !option && powerReady && (
        <p className={styles.hint}>Select a monster in Range and sight to use Ember.</p>
      )}
      <button
        type="button"
        className={`${styles.primary} ${fatalIfEnded ? styles.danger : ''}`}
        data-testid="end-turn"
        disabled={disabled}
        onClick={() => {
          if (fatalIfEnded && !armed) setArmedFor(state)
          else onEndTurn()
        }}
      >
        {fatalIfEnded
          ? armed
            ? 'Press again to end your turn and fall'
            : 'End turn — you will fall!'
          : 'End turn'}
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
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    // Scroll only the log box. scrollIntoView would also scroll the page, which on phones
    // (log below the board) yanked the view down after every action.
    const el = box.current
    if (el) el.scrollTop = el.scrollHeight
  }, [log])
  return (
    <section ref={box} className={`${styles.panel} ${styles.logPanel}`} aria-label="Log">
      <ol className={styles.log} aria-live="polite" data-testid="log">
        {log.map((l) => (
          <li key={l.id}>{l.text}</li>
        ))}
      </ol>
    </section>
  )
}
