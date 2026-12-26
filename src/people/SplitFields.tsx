import { useState } from 'react'
import { AddByName } from '../shared/AddByName.tsx'
import { Amount } from '../shared/Amount.tsx'
import chips from '../shared/chips.module.css'
import { Disclosure } from '../shared/Disclosure.tsx'
import { MoneyField, Options, Problem } from '../shared/fields.tsx'
import { MAX_PERSON_NAME, type SavedPerson } from './debts.ts'
import { findNameProblem } from './PersonForm.tsx'
import styles from './SplitFields.module.css'
import { readSplit, type SplitValues } from './split.ts'

type SplitFieldsProps = {
  people: SavedPerson[]
  /** Agrega a alguien y responde su id. */
  onAddPerson: (name: string) => string
  /** Lo que salió todo, en centavos. */
  total: number
  value: SplitValues
  onChange: (value: SplitValues) => void
  /** Con crédito siempre pago yo: es mi tarjeta. */
  canOthersPay: boolean
  problem?: string | undefined
}

const ways = [
  ['even', 'Partes iguales'],
  ['hand', 'A mano'],
] as [string, string][]

/** Con quién se comparte un gasto, cuánto le toca a cada uno y quién pagó. */
export function SplitFields({
  people,
  onAddPerson,
  total,
  value,
  onChange,
  canOthersPay,
  problem,
}: SplitFieldsProps) {
  const { personIds, isByHand, amounts, payerId } = value
  const [startsOpen] = useState(personIds.length > 0)
  const chosen = people.filter(({ id }) => personIds.includes(id))
  const { shares } = readSplit(total, value)
  const set = (changes: Partial<SplitValues>) => onChange({ ...value, ...changes })

  function toggle(id: string) {
    const others = personIds.filter((one) => one !== id)
    set({ personIds: personIds.includes(id) ? others : [...personIds, id] })
  }

  const names = chosen.map(({ name }) => name).join(', ')
  return (
    <Disclosure
      startsOpen={startsOpen}
      summary={names ? `Dividido con ${names}` : 'Dividir con alguien'}
    >
      <div className={styles.split}>
        <div className={chips.chips}>
          {people.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={chips.chip}
              aria-pressed={personIds.includes(id)}
              onClick={() => toggle(id)}
            >
              {name}
            </button>
          ))}
        </div>
        <AddByName
          label="Otra persona"
          maxLength={MAX_PERSON_NAME}
          findProblem={(name) => findNameProblem(people, name)}
          onAdd={(name) => set({ personIds: [...personIds, onAddPerson(name)] })}
        />

        {personIds.length > 0 && (
          <>
            {canOthersPay && (
              <Options
                legend="Quién pagó"
                options={[
                  ['', 'Yo'],
                  ...chosen.map(({ id, name }): [string, string] => [id, name]),
                ]}
                value={personIds.includes(payerId) ? payerId : ''}
                onChange={(payerId) => set({ payerId })}
              />
            )}
            <Options
              isJoined
              legend="Cómo se divide"
              options={ways}
              value={isByHand ? 'hand' : 'even'}
              onChange={(way) => set({ isByHand: way === 'hand' })}
            />
            {isByHand &&
              chosen.map(({ id, name }) => (
                <MoneyField
                  key={id}
                  label={`Le toca a ${name}`}
                  value={amounts[id] ?? ''}
                  onChange={(amount) => set({ amounts: { ...amounts, [id]: amount } })}
                />
              ))}
            <p className={styles.mine}>
              Tu parte, que cuenta como gasto: <Amount cents={Math.max(shares.mine, 0)} />
              {!isByHand && total > 0 && (
                <>
                  . A cada uno: <Amount cents={shares.others[0]?.cents ?? 0} />
                </>
              )}
            </p>
          </>
        )}
        <Problem>{problem}</Problem>
      </div>
    </Disclosure>
  )
}
