import type { ClassId, ClassRules } from '../engine'
import { CLASSES } from '../content/classes'
import { PixelImg } from './art/Pixel'
import { heroSprite } from './art/sprites'
import styles from './game.module.css'

interface ClassSelectProps {
  readonly rules: ClassRules
  /** R-29: description of the saved run a new run would replace, if any. */
  readonly replaces: string | null
  readonly onChoose: (heroClass: ClassId | null) => void
  readonly onBack: () => void
}

/** R-17: choose one optional class at the start of a run. */
export function ClassSelect({ rules, replaces, onChoose, onBack }: ClassSelectProps) {
  return (
    <main className={styles.screen}>
      <h1 className={styles.selectTitle}>Choose your lantern-bearer</h1>
      {replaces && (
        <p className={styles.replaceWarning} role="note" data-testid="replace-warning">
          Starting a new run replaces your saved run ({replaces}). Go back to continue it instead.
        </p>
      )}
      <ul className={styles.classGrid}>
        {CLASSES.map((c) => (
          <li key={c.id ?? 'none'}>
            <button
              type="button"
              className={styles.classCard}
              data-testid={`class-${c.id ?? 'none'}`}
              onClick={() => onChoose(c.id)}
            >
              <PixelImg sprite={heroSprite(c.id)} scale={5} />
              <span className={styles.className}>{c.name}</span>
              <span className={styles.classPower}>{c.power}</span>
              <span className={styles.classRules}>{c.rules(rules)}</span>
              <span className={styles.classFlavour}>{c.flavour}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.backButton} onClick={onBack}>
        Back
      </button>
    </main>
  )
}
