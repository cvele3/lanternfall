import { useState } from 'react'
import type { Campaign, ClassId } from '../engine'
import { PixelImg } from './art/Pixel'
import { wordSprite } from './art/sprites'
import { Board } from './Board'
import { DiceTray } from './DiceTray'
import styles from './game.module.css'
import { LogPanel, RewardPanel, StatusPanel, TurnPanel } from './Panels'
import { randomSeed } from './seed'
import { useGame } from './useGame'

const LOGO = wordSprite('LANTERNFALL')

interface GameScreenProps {
  readonly campaign: Campaign
  readonly seed: number
  readonly heroClass: ClassId | null
  readonly onExit: () => void
}

export function GameScreen({ campaign, seed, heroClass, onExit }: GameScreenProps) {
  const { view, act, newRun, busy } = useGame(campaign, seed, heroClass)
  const { state } = view
  const [selected, setSelected] = useState<number | null>(null)
  const selectedTarget =
    state.phase === 'hero' && state.monsters.some((m) => m.id === selected) ? selected : null

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className="visually-hidden">Lanternfall</h1>
        <PixelImg sprite={LOGO} scale={3} className={styles.logo} />
        <p data-testid="progress">
          Floor {state.floor + 1} of {campaign.floors.length} · Turn {state.turn}
        </p>
        <p className={styles.seed}>Seed {state.seed}</p>
      </header>

      <main className={styles.layout}>
        <div className={styles.boardWrap}>
          <Board
            state={state}
            frame={view.frames[0] ?? null}
            interactive={state.phase === 'hero' && !busy}
            selectedTarget={selectedTarget}
            onMove={(to) => act({ type: 'MOVE', to })}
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
          {state.phase === 'assign' && state.dice && (
            <DiceTray
              key={state.turn}
              dice={state.dice}
              base={state.hero.base}
              disabled={busy}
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
              onBrace={() => act({ type: 'USE_POWER', power: 'brace' })}
              onEmber={(target) => act({ type: 'USE_POWER', power: 'ember', target })}
              selectedTarget={selectedTarget}
              disabled={busy}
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
              disabled={busy}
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
    </div>
  )
}
