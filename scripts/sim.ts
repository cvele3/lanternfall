/**
 * Balance simulator CLI (SPEC §7).
 *   npm run sim -- --runs 400 --seeds A [--json]
 * Seed sets are fixed, so two builds compared on the same set are paired comparisons.
 */
import { LANTERNFALL } from '../src/content/campaign'
import { validateCampaign } from '../src/content/validate'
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
const started = performance.now()
const report = simulate(LANTERNFALL, seeds)
const seconds = (performance.now() - started) / 1000

if (args.includes('--json')) console.log(JSON.stringify(report, null, 2))
else console.log(`${formatReport(report)}\n\n${seconds.toFixed(1)} s`)
