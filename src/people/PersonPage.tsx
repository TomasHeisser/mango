import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { adjustClosings, openDay, type SavedClosing } from '../control/closing.ts'
import { useClosings } from '../control/useClosings.ts'
import { type Change, newId, saving } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { Page } from '../navigation/Page.tsx'
import { today } from '../shared/dates.ts'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { DebtForm, type DebtValues } from './DebtForm.tsx'
import { byDate, DebtRow, History } from './DebtRow.tsx'
import { netOf, type SavedDebt, type SavedPerson } from './debts.ts'
import { NetFigure } from './NetFigure.tsx'
import { PaymentForm } from './PaymentForm.tsx'
import { PersonForm } from './PersonForm.tsx'
import { evenUp, pay } from './settle.ts'
import { share } from './share.ts'
import { useDebts, usePeople } from './usePeople.ts'

export function PersonPage({ userId }: { userId: string }) {
  const { id } = useParams()
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const closings = useClosings(userId)
  const categories = useCategories(userId)
  const person = Array.isArray(people) ? people.find((one) => one.id === id) : undefined

  let content = null
  if ([people, debts, closings, categories].includes('error')) {
    content = <p>No pudimos leer esta cuenta. Cerrá Mango y volvé a abrirlo.</p>
  } else if (people && !person) {
    content = (
      <p>
        Esta persona ya no está. <Link to="/personas">Ver las personas</Link>
      </p>
    )
  } else if (
    person &&
    Array.isArray(people) &&
    Array.isArray(debts) &&
    Array.isArray(closings) &&
    Array.isArray(categories)
  ) {
    content = (
      <Account
        userId={userId}
        person={person}
        people={people}
        debts={debts.filter(({ personId }) => personId === id)}
        closings={closings}
        categories={categories}
      />
    )
  }

  return (
    <Page title={person?.name ?? 'Persona'} back="/personas">
      {content}
    </Page>
  )
}

type AccountProps = {
  userId: string
  person: SavedPerson
  people: SavedPerson[]
  debts: SavedDebt[]
  closings: SavedClosing[]
  categories: Category[]
}

function Account({ userId, person, people, debts, closings, categories }: AccountProps) {
  /** Qué formulario está abierto, o el id de la anotación que se corrige. */
  const [editing, setEditing] = useState<string>()
  const navigate = useNavigate()
  const close = () => setEditing(undefined)

  const open = debts.filter(({ closedOn }) => !closedOn).toSorted(byDate)
  const net = netOf(open)
  const day = openDay(today(), closings)

  function apply(changes: Change[], text: string) {
    applyWithUndo(userId, changes, { people, debts, closings }, text)
    close()
  }

  function savePayment(cents: number) {
    const isTotal = cents === Math.abs(net)
    apply(
      pay(person.id, open, cents, day),
      isTotal ? 'Lista cerrada. Quedó en el historial.' : 'Pago anotado',
    )
  }

  /** Si tiene fecha de un mes cerrado, también corrige los cierres. */
  function changeDebt(old: SavedDebt | undefined, next: DebtValues | undefined, text: string) {
    const debt = next && { ...next, personId: person.id }
    const removed = old && { ...old, cents: -old.cents }
    const moved = [removed, debt].filter((one) => one !== undefined)
    apply(
      [
        { in: 'debts', id: old?.id ?? newId(), data: debt ?? null },
        ...adjustClosings(closings, moved).map((closing) => saving('closings', closing)),
      ],
      text,
    )
  }

  function rename(name: string) {
    applyChanges(userId, [{ in: 'people', id: person.id, data: { name } }]).catch(warnRejected)
    showNotice({ text: 'Nombre cambiado' })
    close()
  }

  function remove() {
    apply([{ in: 'people', id: person.id, data: null }], `${person.name}: persona borrada`)
    navigate('/personas')
  }

  return (
    <div className={styles.page}>
      <NetFigure cents={net} labels={['Te debe', 'Le debés', 'Están a mano']} />

      {editing === 'pay' ? (
        <PaymentForm net={net} onSave={savePayment} onCancel={close} />
      ) : editing === 'add' ? (
        <DebtForm
          defaultDate={day}
          onSave={(values) => changeDebt(undefined, values, 'Deuda anotada')}
          onCancel={close}
        />
      ) : (
        <div className={styles.buttons}>
          {net !== 0 && (
            <button type="button" className={styles.save} onClick={() => setEditing('pay')}>
              Registrar pago
            </button>
          )}
          <button type="button" className={styles.outlined} onClick={() => setEditing('add')}>
            Anotar deuda
          </button>
          {open.length > 0 && (
            <button
              type="button"
              className={styles.outlined}
              onClick={() => apply(evenUp(person, open, categories, day), 'Quedaron a mano')}
            >
              {net === 0 ? 'Cerrar lista' : 'Quedar a mano'}
            </button>
          )}
          {open.length > 0 && (
            <button type="button" className={styles.outlined} onClick={() => share(open)}>
              Compartir
            </button>
          )}
        </div>
      )}

      {open.length > 0 && (
        <section>
          <h2>Lista abierta</h2>
          <ul>
            {open.map((debt) => (
              <li key={debt.id}>
                {debt.id === editing ? (
                  <DebtForm
                    defaultDate={day}
                    initial={debt}
                    onSave={(values) => changeDebt(debt, values, 'Cambios guardados')}
                    onRemove={() => changeDebt(debt, undefined, 'Anotación borrada')}
                    onCancel={close}
                  />
                ) : debt.movementId ? (
                  // Se corrige desde el gasto: acá quedaría distinto de su división.
                  <div className={styles.row}>
                    <DebtRow debt={debt} />
                  </div>
                ) : (
                  <button type="button" className={styles.row} onClick={() => setEditing(debt.id)}>
                    <DebtRow debt={debt} canEdit />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <History debts={debts} />

      {editing === 'name' ? (
        <PersonForm people={people} initial={person} onSave={rename} onCancel={close} />
      ) : (
        <div className={`${styles.buttons} ${styles.aligned}`}>
          <button type="button" className={styles.action} onClick={() => setEditing('name')}>
            Cambiar nombre
          </button>
          {debts.length === 0 && (
            <button type="button" className={`${styles.action} ${styles.danger}`} onClick={remove}>
              Borrar persona
            </button>
          )}
        </div>
      )}
    </div>
  )
}
