/**
 * Balance simulator CLI (SPEC §7).
 *   npm run sim -- --runs 400 --seeds A [--json]
 * Seed sets are fixed, so two builds compared on the same set are paired comparisons.
 */
import { LANTERNFALL } from '../src/content/campaign'
import { validateCampaign } from '../src/content/validate'
import { CLASS_IDS, type ClassId } from '../src/engine'
import { formatReport, seedSet, simulate } from '../src/sim/simulate'

const args = process.argv.slice(2)
const opt = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1]! : fallback
}

const problems = validateCampaign(LANTERNFALL)
if (problems.length > 0) {
  console.error(`Campaign content is invalid:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}

const runs = Number(opt('runs', '200'))
const seeds = seedSet(opt('seeds', 'A'), runs)
const classArg = opt('class', 'none')
const started = performance.now()

if (classArg === 'all') {
  // Paired comparison: every class plays the identical seeds.
  const rows = ([null, ...CLASS_IDS] as const).map((heroClass) => {
    const r = simulate(LANTERNFALL, seeds, heroClass)
    return `${(heroClass ?? 'none').padEnd(11)} ${(r.winRate * 100).toFixed(1).padStart(5)}%  (95% CI ${(r.winRateCi[0] * 100).toFixed(1)}–${(r.winRateCi[1] * 100).toFixed(1)}%)${r.stalls ? `  ${r.stalls} STALLED` : ''}`
  })
  console.log(
    `Class comparison · ${runs} runs each on seed set ${opt('seeds', 'A')}\n\n${rows.join('\n')}`,
  )
} else {
  const heroClass = classArg === 'none' ? null : (classArg as ClassId)
  if (heroClass !== null && !CLASS_IDS.includes(heroClass)) {
    console.error(`Unknown class ${classArg}; use none, all or one of ${CLASS_IDS.join(', ')}`)
    process.exit(1)
  }
  const report = simulate(LANTERNFALL, seeds, heroClass)
  if (args.includes('--json')) console.log(JSON.stringify(report, null, 2))
  else console.log(formatReport(report))
}
console.log(`\n${((performance.now() - started) / 1000).toFixed(1)} s`)
