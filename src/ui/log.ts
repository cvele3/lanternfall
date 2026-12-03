import type { GameEvent, GameState, Monster, StatName } from '../engine'

const STAT_LABEL: Record<StatName, string> = {
  speed: 'Speed',
  attack: 'Attack',
  defense: 'Defense',
  range: 'Range',
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Turn engine events into short, human-readable log lines (R-04: the damage math is visible). */
export function describeEvents(
  events: readonly GameEvent[],
  before: GameState,
  after: GameState,
): string[] {
  const known = new Map<number, Monster>()
  for (const m of [...before.monsters, ...after.monsters]) known.set(m.id, m)
  const name = (id: number) => known.get(id)?.name ?? `Monster ${id}`

  return events.map((e): string => {
    switch (e.type) {
      case 'floorStarted':
        return `Floor ${e.floor + 1}: ${plural(after.monsters.length, 'monster')} stir in the dark.`
      case 'rolled':
        return `Rolled ${e.dice.join(', ')}.`
      case 'assigned':
        return `Speed ${e.totals.speed} · Attack ${e.totals.attack} · Defense ${e.totals.defense} · Range ${e.totals.range}.`
      case 'heroMoved':
        return `You move ${plural(e.path.length, 'tile')} (−${e.cost} Speed).`
      case 'monsterHit':
        return `You hit ${name(e.id)} ${e.hits}× (−${e.cost} Attack).${e.hpLeft > 0 ? ` ${e.hpLeft} Health left.` : ''}`
      case 'monsterKilled':
        return `${name(e.id)} is destroyed.`
      case 'monsterMoved':
        return `${name(e.id)} moves ${plural(e.path.length, 'tile')}.`
      case 'monsterAttack': {
        if (e.attackers.length === 0) return 'No monster can reach you.'
        const attacks = e.attackers.map((id) => known.get(id)?.attack ?? 0)
        const who = e.attackers.map(name).join(', ')
        const sum =
          attacks.length > 1 ? `${attacks.join(' + ')} = ${e.totalAttack}` : `${e.totalAttack}`
        const math =
          e.reduced > 0
            ? `${e.damage + e.reduced} − ${e.reduced} braced = ${e.damage} damage`
            : `${e.damage} damage`
        return `${who} ${e.attackers.length > 1 ? 'attack' : 'attacks'}: ${sum} Attack ÷ ${e.defense} Defense → ${math}. Health ${e.hpLeft}.`
      }
      case 'braced':
        return `You brace behind your shield: −${e.amount} damage this turn.`
      case 'flipped':
        return `You flip a ${e.from} into a ${e.to}${e.healthCost > 0 ? ` (−${e.healthCost} Health)` : ''}.`
      case 'ember':
        return `Ember sears ${name(e.id)} for ${e.damage}.${e.hpLeft > 0 ? ` ${e.hpLeft} Health left.` : ''}`
      case 'skirmish':
        return `Hit and run: +${e.speed} Speed.`
      case 'floorCleared':
        return `Floor ${e.floor + 1} cleared!`
      case 'rewardChosen':
        return e.reward.kind === 'heal'
          ? 'You rest and recover to full Health.'
          : `${STAT_LABEL[e.reward.stat]} permanently +1.`
      case 'heroDied':
        return 'Your lantern gutters out. The run is over.'
      case 'won':
        return 'The Heart Lamp burns again. You win!'
    }
  })
}
