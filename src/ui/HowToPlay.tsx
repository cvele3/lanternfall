import { useEffect, useRef } from 'react'
import { CLASSES } from '../content/classes'
import { dist, type Campaign } from '../engine'
import { spriteUrl } from './art/render'
import { floorTile, HERO, numberSprite } from './art/sprites'
import styles from './game.module.css'

interface HowToPlayProps {
  readonly open: boolean
  readonly campaign: Campaign
  readonly onClose: () => void
}

/** 5×5 diagram: the Range needed to reach each tile around you (open ground). */
function RangeDiagram() {
  const T = 16
  const cells = []
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) {
      const d = dist({ x: 2, y: 2 }, { x, y })
      const n = numberSprite(d, d <= 2 ? 'Y' : d === 3 ? 'L' : 'N', 'k')
      cells.push(
        <g key={`${x},${y}`}>
          <image href={spriteUrl(floorTile(x + y * 5))} x={x * T} y={y * T} width={T} height={T} />
          {d === 0 ? (
            <image href={spriteUrl(HERO)} x={x * T} y={y * T} width={T} height={T} />
          ) : (
            <image
              href={spriteUrl(n)}
              x={x * T + (T - n[0]!.length) / 2}
              y={y * T + (T - n.length) / 2}
              width={n[0]!.length}
              height={n.length}
            />
          )}
        </g>,
      )
    }
  return (
    <svg
      viewBox={`0 0 ${5 * T} ${5 * T}`}
      className={styles.rangeDiagram}
      role="img"
      aria-label="Range needed to reach the tiles around you: 2 for edge neighbours, 3 for diagonal neighbours, 4 two tiles straight, 5 for a knight's move, 6 two diagonals."
    >
      {cells}
    </svg>
  )
}

export function HowToPlay({ open, campaign, onClose }: HowToPlayProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const { hero } = campaign
  return (
    <dialog
      ref={ref}
      className={styles.help}
      aria-labelledby="help-title"
      data-testid="how-to-play"
      onClose={onClose}
    >
      <div className={styles.helpHeader}>
        <h2 id="help-title">How to play</h2>
        <button type="button" onClick={onClose} data-testid="help-close" autoFocus>
          Close
        </button>
      </div>

      <section>
        <h3>Goal</h3>
        <p>
          Clear all {campaign.floors.length} floors of the mine. A floor is cleared the moment its
          last monster falls. You start with {hero.maxHp} Health; at 0 the run ends.
        </p>
      </section>

      <section>
        <h3>Each turn</h3>
        <ol>
          <li>
            <strong>Roll.</strong> Three dice are rolled for you.
          </li>
          <li>
            <strong>Assign.</strong> Give each of Speed, Attack and Defense one die. Your total is
            base + die. Range is always your base Range.
          </li>
          <li>
            <strong>Act.</strong> Move and attack in any order until you choose to end the turn.
          </li>
          <li>
            <strong>Monsters move</strong>, nearest first, each to the best spot it can reach to
            shoot you.
          </li>
          <li>
            <strong>Monsters attack together.</strong> See damage below.
          </li>
        </ol>
      </section>

      <section>
        <h3>Moving</h3>
        <p>
          A straight step costs <strong>2 Speed</strong>, a diagonal step <strong>3 Speed</strong>.
          You can't pass walls or monsters; monsters can pass each other but not you. Hover a tile
          to see its cost and path.
        </p>
      </section>

      <section className={styles.helpRange}>
        <div>
          <h3>Range and sight</h3>
          <p>
            Range is measured like movement: 2 per straight step, 3 per diagonal. You start with
            Range {hero.base.range}, which reaches only the four tiles touching your edges. You also
            need <strong>line of sight</strong>: a wall or another monster directly in the way
            blocks the shot, but touching only a corner does not.
          </p>
        </div>
        <RangeDiagram />
      </section>

      <section>
        <h3>Attacking</h3>
        <p>
          Each hit removes 1 Health and costs Attack equal to the target's <strong>Defense</strong>.
          Against Defense 3, an Attack of 7 buys two hits. Split your Attack between targets and
          move between attacks as you like.
        </p>
      </section>

      <section>
        <h3>Damage</h3>
        <p>
          After the monsters move, add up the Attack of every monster that has you in its Range and
          sight, divide by your Defense this turn and round down <em>once</em>. Two monsters with
          Attack 6 against Defense 5: 12 ÷ 5 = <strong>2 damage</strong>, although each alone would
          deal 1.
        </p>
      </section>

      <section>
        <h3>Between floors</h3>
        <p>
          Choose one: heal back to {hero.maxHp} Health, or raise one base stat by 1 (up to{' '}
          {campaign.statCap}).
        </p>
      </section>

      <section>
        <h3>Classes</h3>
        <ul>
          {CLASSES.filter((c) => c.id !== null).map((c) => (
            <li key={c.id}>
              <strong>{c.name}</strong> ({c.power}): {c.rules(campaign.classRules)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Help from the lantern</h3>
        <p>
          <strong>Threat preview</strong> shows where each monster will end up, which ones will hit
          you (red corners) and the exact damage, for where you stand or any tile you hover.{' '}
          <strong>Undo</strong> takes back anything you did this turn. Both can be switched off in
          the header. Your run saves after every action.
        </p>
      </section>

      <section>
        <h3>Accessibility</h3>
        <ul>
          <li>Everything can be played with the keyboard alone (see below) or by touch.</li>
          <li>
            <strong>Motion</strong> (title screen and header) stops every animation; the game also
            follows your system's reduce motion setting.
          </li>
          <li>
            Nothing depends on colour alone: monsters that will hit you carry a <strong>!</strong>{' '}
            badge, your selected monster gets a full frame, and the keyboard cursor reads each tile
            aloud to screen readers.
          </li>
          <li>There are no time limits and no sounds. Settings are remembered.</li>
          <li>
            Something hard to use?{' '}
            <a href="https://github.com/cvele3/lanternfall/issues" target="_blank" rel="noreferrer">
              Send feedback
            </a>
            .
          </li>
        </ul>
      </section>

      <section>
        <h3>Keyboard</h3>
        <ul>
          <li>Tab moves between the dice, the board and the buttons.</li>
          <li>
            On the board: arrow keys move the cursor, Enter moves there or selects a monster, Home
            returns to you, Escape hides the cursor.
          </li>
          <li>Ctrl/⌘ + Z undoes your last action this turn.</li>
        </ul>
      </section>
    </dialog>
  )
}
