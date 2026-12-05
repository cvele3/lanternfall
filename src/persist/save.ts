import { SCHEMA_VERSION, type Campaign, type GameState } from '../engine'

/** Minimal Storage interface (window.localStorage satisfies it; tests use a Map). */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const SAVE_KEY = 'lanternfall.run'
export const SETTINGS_KEY = 'lanternfall.settings'
export const SAVE_VERSION = 1

export interface SavedLogLine {
  readonly id: number
  readonly text: string
}

/** A state in this turn's undo stack; `lastLogId` truncates the log on undo. */
export interface SavedHistoryEntry {
  readonly state: GameState
  readonly lastLogId: number
}

export interface SavedRun {
  readonly version: typeof SAVE_VERSION
  readonly savedAt: string
  readonly state: GameState
  readonly log: readonly SavedLogLine[]
  readonly history: readonly SavedHistoryEntry[]
}

export type LoadResult =
  | { readonly kind: 'none' }
  | { readonly kind: 'ok'; readonly run: SavedRun }
  | { readonly kind: 'incompatible'; readonly reason: string }

const PHASES = new Set(['assign', 'hero', 'reward', 'won', 'lost'])

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const isPos = (x: unknown) => isObject(x) && Number.isInteger(x.x) && Number.isInteger(x.y)

/** Structural check of a stored game state; returns a reason when it is unusable. */
function stateProblem(x: unknown, campaign: Campaign): string | null {
  if (!isObject(x)) return 'missing game state'
  if (x.schemaVersion !== SCHEMA_VERSION)
    return `saved with rules version ${String(x.schemaVersion)}`
  if (x.campaignId !== campaign.id) return 'saved for a different campaign version'
  if (typeof x.phase !== 'string' || !PHASES.has(x.phase)) return 'unknown phase'
  if (x.phase === 'won' || x.phase === 'lost') return 'the run is already over'
  const g = x.grid
  if (
    !isObject(g) ||
    !Number.isInteger(g.width) ||
    !Number.isInteger(g.height) ||
    !Array.isArray(g.tiles) ||
    g.tiles.length !== (g.width as number) * (g.height as number)
  )
    return 'damaged map'
  if (!isObject(x.hero) || !isPos(x.hero.pos) || !Number.isInteger(x.hero.hp)) return 'damaged hero'
  if (!Array.isArray(x.monsters) || !x.monsters.every((m) => isObject(m) && isPos(m.pos)))
    return 'damaged monsters'
  if (!Number.isInteger(x.floor) || (x.floor as number) >= campaign.floors.length)
    return 'unknown floor'
  if (!Number.isInteger(x.rng)) return 'damaged dice'
  return null
}

/** Save the current run. Returns false (never throws) if it is finished or storage fails. */
export function saveRun(
  store: KeyValueStore,
  run: Pick<SavedRun, 'state' | 'log' | 'history'>,
  now: Date = new Date(),
): boolean {
  if (run.state.phase === 'won' || run.state.phase === 'lost') {
    clearRun(store)
    return false
  }
  const file: SavedRun = { version: SAVE_VERSION, savedAt: now.toISOString(), ...run }
  try {
    store.setItem(SAVE_KEY, JSON.stringify(file))
    return true
  } catch {
    return false
  }
}

/** Load the saved run, refusing (never throwing on) anything incompatible or damaged. */
export function loadRun(store: KeyValueStore, campaign: Campaign): LoadResult {
  let raw: string | null
  try {
    raw = store.getItem(SAVE_KEY)
  } catch {
    return { kind: 'none' }
  }
  if (raw === null) return { kind: 'none' }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { kind: 'incompatible', reason: 'the save is damaged' }
  }
  if (!isObject(parsed)) return { kind: 'incompatible', reason: 'the save is damaged' }
  if (parsed.version !== SAVE_VERSION)
    return {
      kind: 'incompatible',
      reason: `save format ${String(parsed.version)} is not supported`,
    }
  const problem = stateProblem(parsed.state, campaign)
  if (problem) return { kind: 'incompatible', reason: problem }
  const log = Array.isArray(parsed.log)
    ? parsed.log.filter(
        (l): l is SavedLogLine =>
          isObject(l) && Number.isInteger(l.id) && typeof l.text === 'string',
      )
    : []
  const history = Array.isArray(parsed.history)
    ? parsed.history.filter(
        (h): h is SavedHistoryEntry =>
          isObject(h) && Number.isInteger(h.lastLogId) && stateProblem(h.state, campaign) === null,
      )
    : []
  return {
    kind: 'ok',
    run: {
      version: SAVE_VERSION,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      state: parsed.state as GameState,
      log,
      history,
    },
  }
}

export function clearRun(store: KeyValueStore): void {
  try {
    store.removeItem(SAVE_KEY)
  } catch {
    // Nothing useful to do if storage is unavailable.
  }
}

// ---- Settings ---------------------------------------------------------------------------

export interface Settings {
  readonly undo: boolean
  readonly preview: boolean
  /** WCAG 2.2.2: off stops every animation. */
  readonly motion: boolean
}

export const DEFAULT_SETTINGS: Settings = { undo: true, preview: true, motion: true }

/** Each field falls back to its default on its own, so adding a setting keeps old choices. */
export function loadSettings(store: KeyValueStore): Settings {
  let parsed: unknown = null
  try {
    parsed = JSON.parse(store.getItem(SETTINGS_KEY) ?? 'null')
  } catch {
    // fall through to defaults
  }
  const pick = (k: keyof Settings) =>
    isObject(parsed) && typeof parsed[k] === 'boolean'
      ? (parsed[k] as boolean)
      : DEFAULT_SETTINGS[k]
  return { undo: pick('undo'), preview: pick('preview'), motion: pick('motion') }
}

export function saveSettings(store: KeyValueStore, settings: Settings): void {
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Settings simply won't persist.
  }
}
