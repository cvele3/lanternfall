import { useCallback, useEffect, useReducer, useSyncExternalStore } from 'react'
import {
  createGame,
  step,
  type Action,
  type Campaign,
  type ClassId,
  type GameState,
} from '../engine'
import { buildFrames, type Frame } from './frames'
import { describeEvents } from './log'

export const STEP_MS = 140

export interface LogLine {
  readonly id: number
  readonly text: string
}

export interface GameView {
  readonly state: GameState
  readonly log: readonly LogLine[]
  readonly error: string | null
  /** Pending animation frames; input is blocked while non-empty. */
  readonly frames: readonly Frame[]
}

type Msg =
  | { readonly type: 'act'; readonly action: Action; readonly animate: boolean }
  | { readonly type: 'frameDone' }
  | { readonly type: 'new'; readonly seed: number; readonly heroClass: ClassId | null }

const MAX_LOG = 200

function appendLog(log: readonly LogLine[], texts: readonly string[]): LogLine[] {
  let id = log.length > 0 ? log[log.length - 1]!.id : 0
  return [...log, ...texts.map((text) => ({ id: ++id, text }))].slice(-MAX_LOG)
}

function init(campaign: Campaign, seed: number, heroClass: ClassId | null): GameView {
  const { state, events } = createGame(campaign, seed, {}, heroClass)
  const empty = { ...state, monsters: [] }
  return {
    state,
    log: appendLog([], describeEvents(events, empty, state)),
    error: null,
    frames: [],
  }
}

function makeReducer(campaign: Campaign) {
  return (view: GameView, msg: Msg): GameView => {
    switch (msg.type) {
      case 'new':
        return init(campaign, msg.seed, msg.heroClass)
      case 'frameDone':
        return { ...view, frames: view.frames.slice(1) }
      case 'act': {
        if (view.frames.length > 0) return view
        const r = step(campaign, view.state, msg.action)
        if (!r.ok) return { ...view, error: r.error.message }
        return {
          state: r.state,
          log: appendLog(view.log, describeEvents(r.events, view.state, r.state)),
          error: null,
          frames: msg.animate ? buildFrames(view.state, r.events) : [],
        }
      }
    }
  }
}

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(reducedMotionQuery)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  )
}

export function useGame(campaign: Campaign, seed: number, heroClass: ClassId | null) {
  const [view, dispatch] = useReducer(makeReducer(campaign), seed, (s) =>
    init(campaign, s, heroClass),
  )
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (view.frames.length === 0) return
    const t = window.setTimeout(() => dispatch({ type: 'frameDone' }), STEP_MS)
    return () => window.clearTimeout(t)
  }, [view.frames])

  const act = useCallback(
    (action: Action) => dispatch({ type: 'act', action, animate: !reducedMotion }),
    [reducedMotion],
  )
  const newRun = useCallback(
    (s: number) => dispatch({ type: 'new', seed: s, heroClass: view.state.heroClass }),
    [view.state.heroClass],
  )
  return { view, act, newRun, busy: view.frames.length > 0 }
}
