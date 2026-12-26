import {
  IconBrandWhatsapp,
  IconCash,
  IconCopy,
  IconPencil,
  IconPlus,
  type TablerIcon,
} from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { adjustClosings, openDay, type SavedClosing } from '../control/closing.ts'
import { useClosings } from '../control/useClosings.ts'
import { type Change, saving } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import buttons from '../shared/buttons.module.css'
import { monthOf, today } from '../shared/dates.ts'
import { Empty } from '../shared/Empty.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { copyText } from '../shared/share.ts'
import { DebtForm } from './DebtForm.tsx'
import { byDate, DebtRow, History } from './DebtRow.tsx'
import { netOf, type Person, type SavedDebt, type SavedPerson } from './debts.ts'
import { toMessage, whatsappLink } from './message.ts'
import { NetFigure } from './NetFigure.tsx'
import { PaymentForm } from './PaymentForm.tsx'
import { type DebtValues, PersonForm } from './PersonForm.tsx'
import pageStyles from './PersonPage.module.css'
import { addDebt, evenUp, type Payment, pay } from './settle.ts'
import { useDebts, usePeople } from './usePeople.ts'

export function PersonPage({ userId }: { userId: string }) {
  const { id } = useParams()
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const closings = useClosings(userId)
  const categories = useCategories(userId)
  const [isEditing, setIsEditing] = useState(false)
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
        isEditing={isEditing}
        onDone={() => setIsEditing(false)}
      />
    )
  }

  return (
    <Page
      title={person?.name ?? 'Persona'}
      back="/personas"
      actions={
        person && (
          <button
            type="button"
            className={`${buttons.icon} pressable`}
            aria-label="Editar nombre y WhatsApp"
            aria-expanded={isEditing}
            onClick={() => setIsEditing(!isEditing)}
          >
            <IconPencil aria-hidden="true" />
          </button>
        )
      }
    >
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
  /** Si se está cambiando el nombre o el número. */
  isEditing: boolean
  onDone: () => void
}

function Account(props: AccountProps) {
  const { userId, person, people, debts, closings, categories, isEditing, onDone } = props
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

  function savePayment(payment: Payment) {
    const isTotal = payment.cents === Math.abs(net)
    apply(
      pay(person.id, open, payment, day),
      isTotal ? 'Lista cerrada. Quedó en el historial.' : 'Pago anotado',
    )
  }

  /** Corrige una anotación, o la borra. Si es de un mes cerrado, también corrige los cierres. */
  function changeDebt(old: SavedDebt, next: DebtValues | undefined, text: string) {
    const { method } = old
    const debt = next && { ...next, personId: person.id, ...(method && { method }) }
    const moved = [{ ...old, cents: -old.cents }, ...(debt ? [debt] : [])]
    apply(
      [
        { in: 'debts', id: old.id, data: debt ?? null },
        ...adjustClosings(closings, moved).map((closing) => saving('closings', closing)),
      ],
      text,
    )
  }

  function edit(data: Person) {
    applyChanges(userId, [{ in: 'people', id: person.id, data }]).catch(warnRejected)
    showNotice({ text: 'Cambios guardados' })
    onDone()
  }

  function remove() {
    apply([{ in: 'people', id: person.id, data: null }], `${person.name}: persona borrada`)
    navigate('/personas')
  }

  const message = toMessage(person, open)

  return (
    <div className={styles.page}>
      {isEditing && (
        <PersonForm
          people={people}
          initial={person}
          onSave={edit}
          onCancel={onDone}
          // Con anotaciones no se borra: se perdería el historial.
          onRemove={debts.length === 0 ? remove : undefined}
        />
      )}
      <NetFigure cents={net} labels={['Te debe', 'Le debés', 'Están a mano']}>
        <div className={pageStyles.actions}>
          <Round Icon={IconPlus} label="Deuda" isMain onClick={() => setEditing('add')} />
          {net !== 0 && <Round Icon={IconCash} label="Pago" onClick={() => setEditing('pay')} />}
          {open.length > 0 && (
            <>
              <a
                href={whatsappLink(person, message)}
                target="_blank"
                rel="noreferrer"
                className={`${pageStyles.round} pressable`}
              >
                <span>
                  <IconBrandWhatsapp aria-hidden="true" />
                </span>
                WhatsApp
              </a>
              <Round
                Icon={IconCopy}
                label="Copiar"
                onClick={() => copyText(message, 'Lista copiada')}
              />
            </>
          )}
        </div>
      </NetFigure>

      {editing === 'pay' && <PaymentForm net={net} onSave={savePayment} onCancel={close} />}
      {editing === 'add' && (
        <DebtForm
          defaultDate={day}
          onSave={(values) => apply(addDebt(person.id, values, closings), 'Deuda anotada')}
          onCancel={close}
        />
      )}

      {open.length === 0 && !editing && <Empty>No hay nada pendiente entre ustedes.</Empty>}
      {open.length > 0 && (
        <section>
          <h2>Detalle</h2>
          <ul>
            {open.toReversed().map((debt) => (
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
                  <Link
                    to={`/movimientos/${debt.movementId}?mes=${monthOf(debt.date)}`}
                    // Al guardar se vuelve acá.
                    state={{ ...fromHere, isResult: true }}
                    className={`${styles.row} pressable-row`}
                  >
                    <DebtRow debt={debt} canEdit />
                  </Link>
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

      {open.length > 0 && (
        <div className={pageStyles.even}>
          <button
            type="button"
            className={styles.outlined}
            onClick={() => apply(evenUp(person, open, categories, day), 'Quedaron a mano')}
          >
            {net === 0 ? 'Cerrar lista' : 'Quedar a mano'}
          </button>
          <p>
            {net === 0 ? (
              'Pasa al historial.'
            ) : (
              <>
                Los <Amount cents={Math.abs(net)} /> pasan a ser un {net > 0 ? 'gasto' : 'ingreso'}{' '}
                tuyo, en Ajustes.
              </>
            )}
          </p>
        </div>
      )}

      <History debts={debts} />
    </div>
  )
}

type RoundProps = { Icon: TablerIcon; label: string; isMain?: boolean; onClick: () => void }

/** Un dibujo con su palabra debajo: ocupa poco y no hay que adivinar qué hace. */
function Round({ Icon, label, isMain = false, onClick }: RoundProps) {
  return (
    <button
      type="button"
      className={`${pageStyles.round} pressable`}
      data-main={isMain}
      onClick={onClick}
    >
      <span>
        <Icon aria-hidden="true" />
      </span>
      {label}
    </button>
  )
}
