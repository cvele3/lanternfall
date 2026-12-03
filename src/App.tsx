import { useState } from 'react'
import { LANTERNFALL } from './content/campaign'
import { GameScreen } from './ui/GameScreen'
import { randomSeed } from './ui/seed'

/** `?seed=123` starts a reproducible run directly (sharing, debugging, e2e tests). */
function seedFromUrl(): number | null {
  const raw = new URLSearchParams(window.location.search).get('seed')
  if (raw === null || !/^\d+$/.test(raw)) return null
  return Number(raw) >>> 0
}

export default function App() {
  const [seed, setSeed] = useState<number | null>(seedFromUrl)

  if (seed !== null)
    return <GameScreen key={seed} campaign={LANTERNFALL} seed={seed} onExit={() => setSeed(null)} />

  return (
    <main className="title-screen">
      <h1>Lanternfall</h1>
      <p>Carry the last lantern down through the collapsed mine.</p>
      <button type="button" className="title-start" onClick={() => setSeed(randomSeed())}>
        Begin the descent
      </button>
    </main>
  )
}
