import { useState } from 'react'
import { LANTERNFALL } from './content/campaign'
import { CLASS_IDS, type ClassId } from './engine'
import { PixelImg } from './ui/art/Pixel'
import { HERO, wordSprite } from './ui/art/sprites'
import { ClassSelect } from './ui/ClassSelect'
import { GameScreen } from './ui/GameScreen'
import { randomSeed } from './ui/seed'

interface Run {
  readonly seed: number
  readonly heroClass: ClassId | null
}

/**
 * `?seed=123` starts a reproducible run directly (sharing, debugging, e2e tests);
 * `&class=warden` picks the class (default: none).
 */
function runFromUrl(): Run | null {
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('seed')
  if (raw === null || !/^\d+$/.test(raw)) return null
  const cls = params.get('class')
  const heroClass = CLASS_IDS.find((c) => c === cls) ?? null
  return { seed: Number(raw) >>> 0, heroClass }
}

const LOGO = wordSprite('LANTERNFALL')

type Screen =
  | { readonly kind: 'title' }
  | { readonly kind: 'select' }
  | { readonly kind: 'game'; readonly run: Run }

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => {
    const run = runFromUrl()
    return run ? { kind: 'game', run } : { kind: 'title' }
  })

  if (screen.kind === 'game')
    return (
      <GameScreen
        key={`${screen.run.seed}-${screen.run.heroClass ?? 'none'}`}
        campaign={LANTERNFALL}
        seed={screen.run.seed}
        heroClass={screen.run.heroClass}
        onExit={() => setScreen({ kind: 'title' })}
      />
    )

  if (screen.kind === 'select')
    return (
      <ClassSelect
        rules={LANTERNFALL.classRules}
        onChoose={(heroClass) =>
          setScreen({ kind: 'game', run: { seed: randomSeed(), heroClass } })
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
      <button type="button" className="title-start" onClick={() => setScreen({ kind: 'select' })}>
        Begin the descent
      </button>
    </main>
  )
}
