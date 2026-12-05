import {
  createGame,
  step,
  type Action,
  type Campaign,
  type ClassId,
  type GameState,
} from '../engine'
import type { SavedRun } from '../persist/save'
import { buildFrames, type Frame } from './frames'
import { describeEvents } from './log'

export interface LogLine {
  readonly id: number
  readonly text: string
}

/** A state on this turn's undo stack (R-21); `lastLogId` truncates the log on undo. */
export interface HistoryEntry {
  readonly state: GameState
  readonly lastLogId: number
}

export interface GameView {
  readonly state: GameState
  readonly log: readonly LogLine[]
  readonly error: string | null
  /** Pending animation frames; input is blocked while non-empty. */
  readonly frames: readonly Frame[]
  readonly history: readonly HistoryEntry[]
}

const MAX_LOG = 200

const lastLogId = (log: readonly LogLine[]) => (log.length > 0 ? log[log.length - 1]!.id : 0)

function appendLog(log: readonly LogLine[], texts: readonly string[]): LogLine[] {
  let id = lastLogId(log)
  return [...log, ...texts.map((text) => ({ id: ++id, text }))].slice(-MAX_LOG)
}

export function initView(campaign: Campaign, seed: number, heroClass: ClassId | null): GameView {
  const { state, events } = createGame(campaign, seed, {}, heroClass)
  const empty = { ...state, monsters: [] }
  return {
    state,
    log: appendLog([], describeEvents(events, empty, state)),
    error: null,
    frames: [],
    history: [],
  }
}

export function resumeView(saved: Pick<SavedRun, 'state' | 'log' | 'history'>): GameView {
  return {
    state: saved.state,
    log: [...saved.log, { id: lastLogId(saved.log) + 1, text: 'Run resumed.' }],
    error: null,
    frames: [],
    history: saved.history,
  }
}

/**
 * Apply one action. Undo history grows while the turn continues and clears when the turn
 * ends, a new floor starts or the floor is cleared (R-21, D-10).
 */
export function applyAction(
  campaign: Campaign,
  view: GameView,
  action: Action,
  animate: boolean,
): GameView {
  // An action during an animation skips the rest of it (never silently drops the input).
  const r = step(campaign, view.state, action)
  if (!r.ok) return { ...view, error: r.error.message }
  const sameTurn =
    action.type !== 'END_TURN' &&
    r.state.turn === view.state.turn &&
    (r.state.phase === 'assign' || r.state.phase === 'hero')
  return {
    state: r.state,
    log: appendLog(view.log, describeEvents(r.events, view.state, r.state)),
    error: null,
    frames: animate ? buildFrames(view.state, r.events) : [],
    history: sameTurn
      ? [...view.history, { state: view.state, lastLogId: lastLogId(view.log) }]
      : [],
  }
}

export const canUndo = (view: GameView): boolean =>
  view.history.length > 0 && view.frames.length === 0

/** Step back one action within the current turn. */
export function undoView(view: GameView): GameView {
  const entry = view.history[view.history.length - 1]
  if (!entry || view.frames.length > 0) return view
  return {
    state: entry.state,
    log: view.log.filter((l) => l.id <= entry.lastLogId),
    error: null,
    frames: [],
    history: view.history.slice(0, -1),
  }
}
