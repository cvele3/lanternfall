import type { ClassId, ClassRules } from '../engine'

export interface ClassInfo {
  readonly id: ClassId | null
  readonly name: string
  readonly power: string
  /** One-sentence rules text, with numbers taken from the campaign's class rules. */
  readonly rules: (r: ClassRules) => string
  readonly flavour: string
}

export const CLASSES: readonly ClassInfo[] = [
  {
    id: 'warden',
    name: 'Warden',
    power: 'Brace',
    rules: (r) => `Once per floor, during your turn: take ${r.brace} less damage this turn.`,
    flavour: 'A shield-bearer who has outlasted every collapse.',
  },
  {
    id: 'tinker',
    name: 'Tinker',
    power: 'Flip',
    rules: (r) =>
      `Once per floor, before assigning: pay ${r.flipHealthCost} Health to turn one die to its opposite face (1↔6, 2↔5, 3↔4).`,
    flavour: 'Loaded dice, borrowed luck, and a nick on every finger.',
  },
  {
    id: 'skirmisher',
    name: 'Skirmisher',
    power: 'Hit and run',
    rules: (r) => `Every turn: the first monster you destroy gives +${r.skirmishSpeed} Speed.`,
    flavour: 'Strike, slip away, strike again.',
  },
  {
    id: 'emberwitch',
    name: 'Emberwitch',
    power: 'Ember',
    rules: (r) =>
      `Once per floor, during your turn: deal ${r.emberDamage} damage to a monster in Range and sight. Free, ignores Defense.`,
    flavour: 'She keeps a coal from the first fire in her palm.',
  },
  {
    id: null,
    name: 'No class',
    power: 'None',
    rules: () => 'The plain lantern-bearer. The hardest way down.',
    flavour: 'Just you and the light.',
  },
]

export function classInfo(id: ClassId | null): ClassInfo {
  return CLASSES.find((c) => c.id === id) ?? CLASSES[CLASSES.length - 1]!
}
