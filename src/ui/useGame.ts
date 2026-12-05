import { useCallback, useEffect, useReducer, useSyncExternalStore } from 'react'
import type { Action, Campaign, ClassId } from '../engine'
import {
  clearRun,
  DEFAULT_SETTINGS,
  loadSettings,
  saveRun,
  saveSettings,
  type KeyValueStore,
  type SavedRun,
  type Settings,
} from '../persist/save'
import { applyAction, canUndo, initView, resumeView, undoView, type GameView } from './gameView'

export type { LogLine } from './gameView'

export const STEP_MS = 140

export type GameStart =
  | { readonly kind: 'new'; readonly seed: number; readonly heroClass: ClassId | null }
  | { readonly kind: 'resume'; readonly run: Pick<SavedRun, 'state' | 'log' | 'history'> }

type Msg =
  | { readonly type: 'act'; readonly action: Action; readonly animate: boolean }
  | { readonly type: 'undo' }
  | { readonly type: 'frameDone' }
  | { readonly type: 'new'; readonly seed: number; readonly heroClass: ClassId | null }

function makeReducer(campaign: Campaign) {
  return (view: GameView, msg: Msg): GameView => {
    switch (msg.type) {
      case 'new':
        return initView(campaign, msg.seed, msg.heroClass)
      case 'frameDone':
        return { ...view, frames: view.frames.slice(1) }
      case 'undo':
        return undoView(view)
      case 'act':
        return applyAction(campaign, view, msg.action, msg.animate)
    }
  }
}

/** localStorage, or a no-op store where it is unavailable (private mode, tests). */
export function browserStore(): KeyValueStore {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  } catch {
    // fall through
  }
  return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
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

export function useGame(campaign: Campaign, start: GameStart, motion = true) {
  const [view, dispatch] = useReducer(makeReducer(campaign), start, (s) =>
    s.kind === 'new' ? initView(campaign, s.seed, s.heroClass) : resumeView(s.run),
  )
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (view.frames.length === 0) return
    const t = window.setTimeout(() => dispatch({ type: 'frameDone' }), STEP_MS)
    return () => window.clearTimeout(t)
  }, [view.frames])

  // R-22: autosave after every committed change; finished runs are removed.
  useEffect(() => {
    const store = browserStore()
    if (view.state.phase === 'won' || view.state.phase === 'lost') clearRun(store)
    else saveRun(store, { state: view.state, log: view.log, history: view.history })
  }, [view.state, view.log, view.history])

  const act = useCallback(
    (action: Action) => dispatch({ type: 'act', action, animate: motion && !reducedMotion }),
    [motion, reducedMotion],
  )
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const newRun = useCallback(
    (seed: number) => dispatch({ type: 'new', seed, heroClass: view.state.heroClass }),
    [view.state.heroClass],
  )
  return { view, act, undo, canUndo: canUndo(view), newRun, busy: view.frames.length > 0 }
}

// ---- Settings (R-27): one shared store so the title and game screens stay in sync --------

let currentSettings: Settings | null = null
const settingsListeners = new Set<() => void>()

function readSettings(): Settings {
  if (currentSettings === null) {
    try {
      currentSettings = loadSettings(browserStore())
    } catch {
      currentSettings = DEFAULT_SETTINGS
    }
  }
  return currentSettings
}

function writeSettings(s: Settings) {
  currentSettings = s
  saveSettings(browserStore(), s)
  if (typeof document !== 'undefined')
    document.documentElement.dataset.motion = s.motion ? 'on' : 'off'
  for (const l of settingsListeners) l()
}

function subscribeSettings(onChange: () => void) {
  settingsListeners.add(onChange)
  return () => {
    settingsListeners.delete(onChange)
  }
}

export function useSettings(): [Settings, (s: Settings) => void] {
  const settings = useSyncExternalStore(subscribeSettings, readSettings, () => DEFAULT_SETTINGS)
  useEffect(() => {
    document.documentElement.dataset.motion = settings.motion ? 'on' : 'off'
  }, [settings.motion])
  return [settings, writeSettings]
}
