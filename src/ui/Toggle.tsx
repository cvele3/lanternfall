import styles from './game.module.css'

/** An on/off switch button (R-27). */
export function Toggle({
  label,
  on,
  onChange,
  testId,
}: {
  label: string
  on: boolean
  onChange: (on: boolean) => void
  testId: string
}) {
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={on}
      data-testid={testId}
      onClick={() => onChange(!on)}
    >
      {label}: {on ? 'on' : 'off'}
    </button>
  )
}
