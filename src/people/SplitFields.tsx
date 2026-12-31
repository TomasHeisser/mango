import { IconRepeat } from '@tabler/icons-react'
import { useState } from 'react'
import { AddByName } from '../shared/AddByName.tsx'
import { Amount } from '../shared/Amount.tsx'
import { Badge } from '../shared/Badge.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import fields from '../shared/fields.module.css'
import { Options, Problem } from '../shared/fields.tsx'
import { MoneyInput } from '../shared/MoneyInput.tsx'
import { moneyToText } from '../shared/money.ts'
import { listed } from '../shared/text.ts'
import { type Debt, MAX_PERSON_NAME, type SavedPerson } from './debts.ts'
import { initialOf } from './initial.ts'
import { PeoplePicker } from './PeoplePicker.tsx'
import { findNameProblem } from './PersonForm.tsx'
import styles from './SplitFields.module.css'
import { MAX_PARTS, readSplit, type SplitValues, splitEvenly } from './split.ts'

type SplitFieldsProps = {
  people: SavedPerson[]
  /** Lo ya anotado, para mostrar primero a las habituales. */
  debts: Debt[] | undefined
  /** Agrega a alguien y responde su id. */
  onAddPerson: (name: string) => string
  /** Lo que salió todo, en centavos. */
  total: number
  value: SplitValues
  onChange: (value: SplitValues) => void
  /** Con crédito siempre pago yo: es mi tarjeta. */
  canOthersPay: boolean
  /** El último grupo, para repetirlo con un toque. */
  lastGroup?: SplitValues | undefined
  /** Si ya hay alguien elegido, empieza desplegado. */
  startsOpen?: boolean
  problem?: string | undefined
}

/**
 * Con quién se comparte un gasto, cuánto le toca a cada uno y quién pagó. Empieza en partes iguales,
 * y cada una se puede cambiar: lo que se le saca o se le suma a alguien queda en la mía.
 */
export function SplitFields({
  people,
  debts,
  onAddPerson,
  total,
  value,
  onChange,
  canOthersPay,
  lastGroup,
  startsOpen: canStartOpen = true,
  problem,
}: SplitFieldsProps) {
  const { personIds, isByHand, amounts, parts = {}, payerId } = value
  const [startsOpen] = useState(canStartOpen && personIds.length > 0)
  const chosen = people.filter(({ id }) => personIds.includes(id))
  const { shares } = readSplit(total, value)
  const set = (changes: Partial<SplitValues>) => onChange({ ...value, ...changes })

  /** Lo que se ve en cada campo. Sin un monto todavía no hay nada para repartir. */
  const amountOf = (personId: string) => {
    if (isByHand) return amounts[personId] ?? ''
    const cents = shares.others.find((one) => one.personId === personId)?.cents
    return cents ? moneyToText(cents) : ''
  }
  const current = () => Object.fromEntries(personIds.map((id) => [id, amountOf(id)]))

  function add(id: string) {
    const next = [...personIds, id]
    // Con montos a mano, quien se suma empieza con lo que me tocaría a mí si lo dividiéramos.
    const half = moneyToText(splitEvenly(Math.max(shares.mine, 0), [1]).others[0] ?? 0)
    set({ personIds: next, ...(isByHand && { amounts: { ...amounts, [id]: half } }) })
  }

  // Quien ya no está en Personas no se repite.
  const usual = people.filter(({ id }) => lastGroup?.personIds.includes(id))
  const isEven = !isByHand && personIds.every((id) => (parts[id] ?? 1) === 1)
  return (
    <Disclosure
      startsOpen={startsOpen}
      summary={
        chosen.length > 0 ? (
          <>
            Dividido con {listed(chosen.map(({ name }) => name))}
            <span className={styles.brief}>
              Tu parte <Amount cents={Math.max(shares.mine, 0)} />
            </span>
          </>
        ) : (
          'Dividir con alguien'
        )
      }
    >
      <div className={styles.split}>
        {people.length > 0 && (
          <PeoplePicker
            legend={<span className="visually-hidden">Con quién</span>}
            people={people}
            debts={debts}
            value={personIds}
            onToggle={(id) =>
              personIds.includes(id)
                ? set({ personIds: personIds.filter((one) => one !== id) })
                : add(id)
            }
          />
        )}
        {/* Debajo de los círculos: se va al elegir a alguien, y arriba los correría justo al tocar el segundo. */}
        {lastGroup && chosen.length === 0 && usual.length > 1 && (
          <button
            type="button"
            className={styles.again}
            onClick={() => onChange({ ...lastGroup, personIds: usual.map(({ id }) => id) })}
          >
            <IconRepeat aria-hidden="true" size={20} />
            <span>
              Como la última vez
              <span className={styles.details}>{listed(usual.map(({ name }) => name))}</span>
            </span>
          </button>
        )}

        {chosen.length > 0 && (
          <>
            <div className={styles.shares}>
              {chosen.map(({ id, name }) => {
                const count = parts[id] ?? 1
                return (
                  <div key={id}>
                    <Badge tone="persona">{initialOf(name)}</Badge>
                    <span className={styles.name}>{name}</span>
                    {!isByHand && (
                      <button
                        type="button"
                        className={styles.parts}
                        aria-label={`${name}: ${count === 1 ? '1 parte' : `${count} partes`}. Cambiar`}
                        onClick={() => set({ parts: { ...parts, [id]: (count % MAX_PARTS) + 1 } })}
                      >
                        {count === 1 ? '1 parte' : `${count} partes`}
                      </button>
                    )}
                    <MoneyInput
                      className={`${fields.input} ${styles.amount}`}
                      aria-label={`Le toca a ${name}`}
                      value={amountOf(id)}
                      onFocus={(event) => event.target.select()}
                      onChange={(amount) =>
                        set({ isByHand: true, amounts: { ...current(), [id]: amount } })
                      }
                    />
                  </div>
                )
              })}
              <div>
                <Badge tone="persona">Yo</Badge>
                <span className={styles.name}>
                  Tu parte
                  <span className={styles.details}>Cuenta como gasto</span>
                </span>
                <span className={styles.mine}>
                  <Amount cents={Math.max(shares.mine, 0)} />
                </span>
              </div>
            </div>
            {!isEven && (
              <button
                type="button"
                className={styles.even}
                onClick={() => set({ isByHand: false, amounts: {}, parts: {} })}
              >
                Volver a partes iguales
              </button>
            )}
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
          </>
        )}
        {/* Lo que menos se usa, al final: así los montos quedan a la vista. */}
        <AddByName
          label="Otra persona"
          maxLength={MAX_PERSON_NAME}
          findProblem={(name) => findNameProblem(people, name)}
          onAdd={(name) => add(onAddPerson(name))}
        />
        <Problem>{problem}</Problem>
      </div>
    </Disclosure>
  )
}
