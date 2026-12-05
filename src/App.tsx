import { useState } from 'react'
import { classInfo } from './content/classes'
import { LANTERNFALL } from './content/campaign'
import { CLASS_IDS } from './engine'
import { clearRun, loadRun, type LoadResult } from './persist/save'
import { PixelImg } from './ui/art/Pixel'
import { HERO, wordSprite } from './ui/art/sprites'
import { ClassSelect } from './ui/ClassSelect'
import { GameScreen } from './ui/GameScreen'
import { HowToPlay } from './ui/HowToPlay'
import { randomSeed } from './ui/seed'
import { Toggle } from './ui/Toggle'
import { browserStore, useSettings, type GameStart } from './ui/useGame'

/**
 * `?seed=123` starts a new reproducible run (sharing, debugging, e2e tests);
 * `&class=warden` picks the class. The parameters are then removed from the address bar,
 * so reloading resumes the autosaved run instead of restarting it (R-22).
 */
function startFromUrl(): GameStart | null {
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('seed')
  if (raw === null || !/^\d+$/.test(raw)) return null
  const cls = params.get('class')
  const heroClass = CLASS_IDS.find((c) => c === cls) ?? null
  window.history.replaceState(null, '', window.location.pathname)
  return { kind: 'new', seed: Number(raw) >>> 0, heroClass }
}

const LOGO = wordSprite('LANTERNFALL')

type Screen =
  | { readonly kind: 'title' }
  | { readonly kind: 'select' }
  | { readonly kind: 'game'; readonly start: GameStart; readonly id: number }

let nextGameId = 1

// Read once at load: React StrictMode runs state initializers twice in development, and the
// first run removes the parameters from the address bar.
const URL_START = startFromUrl()

function initialScreen(saved: LoadResult): Screen {
  if (URL_START) return { kind: 'game', start: URL_START, id: 0 }
  if (saved.kind === 'ok')
    return { kind: 'game', start: { kind: 'resume', run: saved.run }, id: nextGameId++ }
  return { kind: 'title' }
}

export default function App() {
  const [saved, setSaved] = useState<LoadResult>(() => loadRun(browserStore(), LANTERNFALL))
  const [screen, setScreen] = useState<Screen>(() => initialScreen(saved))
  const [helpOpen, setHelpOpen] = useState(false)
  const [settings, setSettings] = useSettings()

  const toTitle = () => {
    setSaved(loadRun(browserStore(), LANTERNFALL))
    setScreen({ kind: 'title' })
  }

  if (screen.kind === 'game')
    return (
      <GameScreen key={screen.id} campaign={LANTERNFALL} start={screen.start} onExit={toTitle} />
    )

  if (screen.kind === 'select')
    return (
      <ClassSelect
        rules={LANTERNFALL.classRules}
        replaces={
          saved.kind === 'ok'
            ? `floor ${saved.run.state.floor + 1}, ${classInfo(saved.run.state.heroClass).name}`
            : null
        }
        onChoose={(heroClass) =>
          setScreen({
            kind: 'game',
            start: { kind: 'new', seed: randomSeed(), heroClass },
            id: nextGameId++,
          })
        }
        onBack={() => setScreen({ kind: 'title' })}
      />
    )

  return (
    <main className="title-screen">
      <h1 className="visually-hidden">Lanternfall</h1>
      <PixelImg sprite={LOGO} scale={6} className="title-logo" />
      <PixelImg sprite={HERO} scale={8} className="title-hero" />
      <p>Carry the last lantern down through twelve floors of the collapsed mine.</p>
      {saved.kind === 'ok' && (
        <button
          type="button"
          className="title-start"
          data-testid="continue"
          onClick={() =>
            setScreen({ kind: 'game', start: { kind: 'resume', run: saved.run }, id: nextGameId++ })
          }
        >
          Continue: floor {saved.run.state.floor + 1}, {classInfo(saved.run.state.heroClass).name}
        </button>
      )}
      {saved.kind === 'incompatible' && (
        <p className="title-warning" role="status" data-testid="save-incompatible">
          Your saved run can't be loaded ({saved.reason}).{' '}
          <button
            type="button"
            className="title-link"
            onClick={() => {
              clearRun(browserStore())
              setSaved({ kind: 'none' })
            }}
          >
            Discard it
          </button>
        </p>
      )}
      <button
        type="button"
        className={saved.kind === 'ok' ? 'title-secondary' : 'title-start'}
        onClick={() => setScreen({ kind: 'select' })}
      >
        {saved.kind === 'ok' ? 'New run' : 'Begin the descent'}
      </button>
      <button
        type="button"
        className="title-secondary"
        data-testid="help-open"
        onClick={() => setHelpOpen(true)}
      >
        How to play
      </button>
      <HowToPlay open={helpOpen} campaign={LANTERNFALL} onClose={() => setHelpOpen(false)} />
      <Toggle
        label="Motion"
        on={settings.motion}
        testId="toggle-motion"
        onChange={(motion) => setSettings({ ...settings, motion })}
      />
    </main>
  )
}
