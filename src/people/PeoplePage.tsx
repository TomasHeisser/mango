import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { previousDebt, type SavedClosing } from '../control/closing.ts'
import { useClosings } from '../control/useClosings.ts'
import { type Change, newId, saving } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { today } from '../shared/dates.ts'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { netByPerson, type SavedPerson } from './debts.ts'
import { NetFigure } from './NetFigure.tsx'
import { PersonForm } from './PersonForm.tsx'
import { useDebts, usePeople } from './usePeople.ts'

export function PeoplePage({ userId }: { userId: string }) {
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const closings = useClosings(userId)
  const [isAdding, setIsAdding] = useState(false)

  if (people === 'error' || debts === 'error' || closings === 'error') {
    return (
      <Page title="Personas">
        <p>No pudimos leer tus personas. Cerrá Mango y volvé a abrirlo.</p>
      </Page>
    )
  }
  if (!people || !debts || !closings) return <Page title="Personas">{null}</Page>

  const nets = netByPerson(debts)
  const total = [...nets.values()].reduce((sum, cents) => sum + cents, 0)
  const sorted = people.toSorted((a, b) => a.name.localeCompare(b.name, 'es'))
  function add(name: string, cents: number, closings: SavedClosing[]) {
    const id = newId()
    const changes: Change[] = [{ in: 'people', id, data: { name } }]
    if (cents !== 0) {
      const { date, closing } = previousDebt(cents, today(), closings)
      const data = { personId: id, cents, date, note: 'Saldo anterior' }
      changes.push({ in: 'debts', id: newId(), data })
      if (closing) changes.push(saving('closings', closing))
    }
    applyChanges(userId, changes).catch(warnRejected)
    showNotice({ text: `${name}: persona agregada` })
    setIsAdding(false)
  }

  return (
    <Page title="Personas">
      <div className={styles.page}>
        {nets.size > 0 && (
          <NetFigure
            cents={total}
            labels={['En total te deben', 'En total debés', 'En total, están a mano']}
          />
        )}
        {people.length === 0 && !isAdding && (
          <p>
            Acá llevás lo que te deben y lo que debés. Empezá agregando a cada persona con la cuenta
            que tengan hoy: el total entra solo en el control del mes.
          </p>
        )}
        {isAdding ? (
          <PersonForm
            people={people}
            onSave={(name, cents) => add(name, cents, closings)}
            onCancel={() => setIsAdding(false)}
          />
        ) : (
          <button type="button" className={styles.add} onClick={() => setIsAdding(true)}>
            Agregar persona
          </button>
        )}
        <People
          title="Con cuentas pendientes"
          people={sorted.filter(({ id }) => nets.has(id))}
          nets={nets}
        />
        <People title="Al día" people={sorted.filter(({ id }) => !nets.has(id))} nets={nets} />
      </div>
    </Page>
  )
}

type PeopleProps = { title: string; people: SavedPerson[]; nets: Map<string, number> }

function People({ title, people, nets }: PeopleProps) {
  if (people.length === 0) return null
  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {people.map(({ id, name }) => {
          const net = nets.get(id) ?? 0
          return (
            <li key={id}>
              <Link
                to={`/personas/${id}`}
                state={fromHere}
                className={`${styles.row} pressable-row`}
              >
                <span className={styles.name}>{name}</span>
                {net !== 0 && (
                  <span className={styles.net}>
                    {net > 0 ? 'Te debe' : 'Le debés'}
                    <strong>
                      <Amount cents={Math.abs(net)} />
                    </strong>
                  </span>
                )}
                <IconChevronRight aria-hidden="true" size={20} />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
