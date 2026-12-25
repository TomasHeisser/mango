import { useState } from 'react'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { Field, MoneyField, Options, Problem } from '../shared/fields.tsx'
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
        <div className={styles.people}>
          {people.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={styles.chip}
              aria-pressed={personIds.includes(id)}
              onClick={() => toggle(id)}
            >
              {name}
            </button>
          ))}
        </div>
        <NewPerson
          people={people}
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

function NewPerson({ people, onAdd }: { people: SavedPerson[]; onAdd: (name: string) => void }) {
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string>()

  function add() {
    const found = findNameProblem(people, name)
    setProblem(found)
    if (found) return
    onAdd(name.trim())
    setName('')
  }

  return (
    <div className={styles.new}>
      <Field
        label="Otra persona"
        autoComplete="off"
        maxLength={MAX_PERSON_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
        // Enter agrega a la persona, en lugar de guardar el gasto.
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          add()
        }}
        problem={problem}
      />
      <button type="button" className={styles.chip} onClick={add}>
        Agregar
      </button>
    </div>
  )
}
