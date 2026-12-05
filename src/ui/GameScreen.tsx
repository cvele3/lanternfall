import { useEffect, useMemo, useState } from 'react'
import { heroMoveOptions, type Campaign, type Pos } from '../engine'
import { PixelImg } from './art/Pixel'
import { wordSprite } from './art/sprites'
import { Board } from './Board'
import { DiceTray } from './DiceTray'
import { HowToPlay } from './HowToPlay'
import styles from './game.module.css'
import { LogPanel, RewardPanel, StatusPanel, TurnPanel } from './Panels'
import { threatPreview } from './preview'
import { randomSeed } from './seed'
import { useGame, useSettings, type GameStart } from './useGame'

const LOGO = wordSprite('LANTERNFALL')

interface GameScreenProps {
  readonly campaign: Campaign
  readonly start: GameStart
  readonly onExit: () => void
}

function Toggle({
  label,
  on,
  onChange,
  testId,
}: {
  label: string
  on: boolean
  onChange: (on: boolean) => void
  testId: string
}) {
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={on}
      data-testid={testId}
      onClick={() => onChange(!on)}
    >
      {label}: {on ? 'on' : 'off'}
    </button>
  )
}

export function GameScreen({ campaign, start, onExit }: GameScreenProps) {
  const { view, act, undo, canUndo, newRun, busy } = useGame(campaign, start)
  const [settings, setSettings] = useSettings()
  const { state } = view
  const [selected, setSelected] = useState<number | null>(null)
  const selectedTarget =
    state.phase === 'hero' && state.monsters.some((m) => m.id === selected) ? selected : null
  const preview = useMemo(
    () => (settings.preview && !busy ? threatPreview(state) : null),
    [settings.preview, busy, state],
  )
  const [hovered, setHovered] = useState<Pos | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const hoverPreview = useMemo(
    () =>
      settings.preview &&
      !busy &&
      hovered &&
      heroMoveOptions(state).some((o) => o.pos.x === hovered.x && o.pos.y === hovered.y)
        ? threatPreview(state, hovered)
        : null,
    [settings.preview, busy, hovered, state],
  )
  // Buttons stay enabled while pieces animate: a disabled button drops keyboard focus.
  // An action sent mid-animation skips the rest of the animation (applyAction).
  const undoAvailable = settings.undo && canUndo && !busy

  // Ctrl/Cmd+Z undoes the last action of this turn.
  useEffect(() => {
    if (!undoAvailable) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undoAvailable, undo])

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className="visually-hidden">Lanternfall</h1>
        <PixelImg sprite={LOGO} scale={3} className={styles.logo} />
        <p data-testid="progress">
          Floor {state.floor + 1} of {campaign.floors.length} · Turn {state.turn}
        </p>
        <div className={styles.settings} role="group" aria-label="Assists">
          <Toggle
            label="Undo"
            on={settings.undo}
            testId="toggle-undo"
            onChange={(undoOn) => setSettings({ ...settings, undo: undoOn })}
          />
          <Toggle
            label="Threat preview"
            on={settings.preview}
            testId="toggle-preview"
            onChange={(previewOn) => setSettings({ ...settings, preview: previewOn })}
          />
          <button
            type="button"
            className={styles.toggle}
            data-testid="help-open"
            onClick={() => setHelpOpen(true)}
          >
            Help
          </button>
          <button
            type="button"
            className={styles.toggle}
            data-testid="exit"
            onClick={onExit}
            title="Your run is saved"
          >
            Title
          </button>
        </div>
        <p className={styles.seed}>Seed {state.seed}</p>
      </header>

      <main className={styles.layout}>
        <div className={styles.boardWrap}>
          <Board
            state={state}
            frame={view.frames[0] ?? null}
            interactive={state.phase === 'hero' && !busy}
            selectedTarget={selectedTarget}
            preview={preview}
            hoverPreview={hoverPreview}
            hovered={hovered}
            onHover={setHovered}
            onMove={(to) => {
              setHovered(null)
              act({ type: 'MOVE', to })
            }}
            onSelectTarget={(id) => setSelected((cur) => (cur === id ? null : id))}
          />
        </div>

        <aside className={styles.side}>
          <StatusPanel state={state} />
          {view.error && (
            <p className={styles.error} role="alert" data-testid="error">
              {view.error}
            </p>
          )}
          {undoAvailable && (
            <button
              type="button"
              className={styles.undoButton}
              data-testid="undo"
              onClick={undo}
              title="Undo (Ctrl/Cmd+Z)"
            >
              ↶ Undo last action
            </button>
          )}
          {state.phase === 'assign' && state.dice && (
            <DiceTray
              key={`${state.turn}-${view.history.length}`}
              dice={state.dice}
              base={state.hero.base}
              disabled={false}
              onConfirm={(a) => act({ type: 'ASSIGN', ...a })}
              {...(state.heroClass === 'tinker' && {
                flip: {
                  available:
                    !state.powerUsedThisFloor && state.hero.hp > campaign.classRules.flipHealthCost,
                  healthCost: campaign.classRules.flipHealthCost,
                  onFlip: (die) => act({ type: 'USE_POWER', power: 'flip', die }),
                },
              })}
            />
          )}
          {state.phase === 'hero' && (
            <TurnPanel
              state={state}
              campaign={campaign}
              preview={hoverPreview ?? preview}
              previewIsHover={hoverPreview !== null}
              onBrace={() => act({ type: 'USE_POWER', power: 'brace' })}
              onEmber={(target) => act({ type: 'USE_POWER', power: 'ember', target })}
              selectedTarget={selectedTarget}
              disabled={false}
              onHit={(target, hits) => act({ type: 'ATTACK', target, hits })}
              onEndTurn={() => {
                setSelected(null)
                act({ type: 'END_TURN' })
              }}
            />
          )}
          {state.phase === 'reward' && (
            <RewardPanel
              state={state}
              campaign={campaign}
              disabled={false}
              onChoose={(reward) => act({ type: 'CHOOSE_REWARD', reward })}
            />
          )}
          {(state.phase === 'won' || state.phase === 'lost') && (
            <section className={styles.panel} data-testid="game-over" aria-live="assertive">
              <h2>{state.phase === 'won' ? 'Victory' : 'Defeat'}</h2>
              <p>
                {state.phase === 'won'
                  ? `You cleared all ${campaign.floors.length} floors in ${state.turn} turns.`
                  : `Your light went out on floor ${state.floor + 1}, turn ${state.turn}.`}
              </p>
              <button type="button" className={styles.primary} onClick={() => newRun(randomSeed())}>
                New run
              </button>
              <button type="button" onClick={onExit}>
                Title screen
              </button>
            </section>
          )}
          <LogPanel log={view.log} />
        </aside>
      </main>
      <HowToPlay open={helpOpen} campaign={campaign} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
