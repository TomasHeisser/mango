import type { SavedDebt, SavedPerson } from './debts.ts'

export const byDate = (a: SavedDebt, b: SavedDebt) => a.date.localeCompare(b.date)

/** Un renglón de una lista: una anotación, o las de varias personas que salieron del mismo gasto. */
export type Line = SavedDebt & {
  /** Lo que le toca a cada una. Sin esto, es la lista de una sola persona. */
  who?: { name: string; cents: number }[]
}

/** Lo que sigue abierto entre estas personas, del más viejo al más nuevo. Lo compartido va una vez. */
export function linesOf(people: SavedPerson[], debts: SavedDebt[]): Line[] {
  const names = new Map(people.map(({ id, name }) => [id, name]))
  const lines = new Map<string, Line>()
  for (const debt of debts.toSorted(byDate)) {
    const name = names.get(debt.personId)
    if (name === undefined || debt.closedOn) continue
    const key = debt.movementId ?? debt.id
    const { cents: before = 0, who = [] } = lines.get(key) ?? {}
    lines.set(key, {
      ...debt,
      cents: before + debt.cents,
      ...(people.length > 1 && { who: [...who, { name, cents: debt.cents }] }),
    })
  }
  return [...lines.values()]
}

/** `Ana`, `3.400 cada uno`, o `Ana 3.000, Beto 2.000` si no les toca lo mismo. */
export function whoIn({ who = [] }: Line, format: (cents: number) => string): string {
  const [first] = who
  if (!first) return ''
  if (who.length === 1) return first.name
  return who.every(({ cents }) => cents === first.cents)
    ? `${format(first.cents)} cada uno`
    : who.map(({ name, cents }) => `${name} ${format(cents)}`).join(', ')
}
