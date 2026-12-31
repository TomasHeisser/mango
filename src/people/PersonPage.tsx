import {
  IconBrandWhatsapp,
  IconCash,
  IconCopy,
  IconPencil,
  type TablerIcon,
} from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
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
import { Drafted } from '../shared/Drafted.tsx'
import { monthOf, today } from '../shared/dates.ts'
import { dropDraft, hasDraft } from '../shared/drafts.ts'
import { Empty } from '../shared/Empty.tsx'
import { Options } from '../shared/fields.tsx'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { copyText } from '../shared/share.ts'
import { listed } from '../shared/text.ts'
import { DebtForm } from './DebtForm.tsx'
import { DebtRow, History } from './DebtRow.tsx'
import { netByPerson, netOf, type Person, type SavedDebt, type SavedPerson } from './debts.ts'
import { personDraftId, personValuesOf } from './draft.ts'
import { phoneOf, toMessage, whatsappLink } from './message.ts'
import { NetFigure } from './NetFigure.tsx'
import { PaymentForm } from './PaymentForm.tsx'
import { type DebtValues, PersonForm } from './PersonForm.tsx'
import pageStyles from './PersonPage.module.css'
import { byName, partnerOf, savePerson, TOGETHER } from './partners.ts'
import { evenUp, type Payment, pay, payAll } from './settle.ts'
import { linesOf } from './together.ts'
import { useDebts, usePeople } from './usePeople.ts'

export function PersonPage({ userId }: { userId: string }) {
  const { id } = useParams()
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const closings = useClosings(userId)
  const categories = useCategories(userId)
  // Lo que quedó sin guardar de esa persona se ve al volver.
  const [form, setForm] = useState({ id, isOpen: hasDraft(userId, personDraftId(id)) })
  if (form.id !== id) setForm({ id, isOpen: hasDraft(userId, personDraftId(id)) })
  const isEditing = form.isOpen
  const setIsEditing = (isOpen: boolean) => setForm({ id, isOpen })
  const [params] = useSearchParams()
  const person = Array.isArray(people) ? people.find((one) => one.id === id) : undefined
  const partner = person && Array.isArray(people) ? partnerOf(person, people) : undefined
  const isTogether = partner !== undefined && params.get('ver') === TOGETHER
  const pair = person && partner ? [person, partner].toSorted(byName) : []
  const shown = isTogether ? pair : person ? [person] : []

  let content = <Loading />
  if ([people, debts, closings, categories].includes('error')) {
    content = <p>No pudimos leer esta cuenta. Cerrá Mango y volvé a abrirlo.</p>
  } else if (people && !person) {
    content = (
      <p>
        Esta persona ya no está.{' '}
        {hasDraft(userId, personDraftId(id)) && 'Lo que habías cambiado no se guardó. '}
        <Link to="/personas">Ver las personas</Link>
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
        // Al pasar de una cuenta a otra no queda abierto lo que se estaba haciendo.
        key={shown.map((one) => one.id).join()}
        userId={userId}
        person={person}
        shown={shown}
        people={people}
        debts={debts.filter(({ personId }) => shown.some((one) => one.id === personId))}
        closings={closings}
        categories={categories}
        isEditing={isEditing && !isTogether}
        onDone={() => setIsEditing(false)}
      />
    )
  }

  return (
    <Page
      title={person ? listed(shown.map(({ name }) => name)) : 'Persona'}
      back="/personas"
      actions={
        person &&
        !isTogether && (
          <button
            type="button"
            className={`${buttons.icon} pressable`}
            aria-label="Editar persona"
            aria-expanded={isEditing}
            onClick={() => setIsEditing(!isEditing)}
          >
            <IconPencil aria-hidden="true" />
          </button>
        )
      }
    >
      {person && partner && <Accounts pair={pair} value={isTogether ? TOGETHER : person.id} />}
      {content}
    </Page>
  )
}

/** De qué cuenta se ve la lista: la de cada una, o la de las dos. */
function Accounts({ pair, value }: { pair: SavedPerson[]; value: string }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  return (
    <div className={pageStyles.accounts}>
      <Options
        isJoined
        legend={<span className="visually-hidden">Cuenta</span>}
        options={[
          [TOGETHER, 'Juntos'],
          ...pair.map(({ id, name }): [string, string] => [id, name]),
        ]}
        value={value}
        onChange={(next) =>
          navigate(next === TOGETHER ? `?ver=${TOGETHER}` : `/personas/${next}`, {
            // Es la misma pantalla: Volver sigue llevando a la anterior.
            replace: true,
            state,
          })
        }
      />
    </div>
  )
}

type AccountProps = {
  userId: string
  person: SavedPerson
  /** De quiénes es la lista: de esa persona, o de las dos que pagan juntas. */
  shown: SavedPerson[]
  people: SavedPerson[]
  debts: SavedDebt[]
  closings: SavedClosing[]
  categories: Category[]
  /** Si se está cambiando el nombre o el número. */
  isEditing: boolean
  onDone: () => void
}

function Account(props: AccountProps) {
  const { userId, person, shown, people, debts, closings, categories, isEditing, onDone } = props
  const isTogether = shown.length > 1
  /** Qué formulario está abierto, o el id de la anotación que se corrige. */
  const [editing, setEditing] = useState<string>()
  const navigate = useNavigate()
  const close = () => setEditing(undefined)

  const open = debts.filter(({ closedOn }) => !closedOn)
  const lines = linesOf(shown, open)
  const net = netOf(open)
  const day = openDay(today(), closings)

  function apply(changes: Change[], text: string) {
    applyWithUndo(userId, changes, { people, debts, closings }, text)
    close()
  }

  const closed = 'Lista cerrada. Quedó en el historial.'

  function savePayment(payment: Payment, personId: string) {
    if (payment.cents === Math.abs(net)) return apply(payAll(open, payment.method, day), closed)
    const own = open.filter((debt) => debt.personId === personId)
    apply(pay(personId, own, payment, day), 'Pago anotado')
  }

  /** Corrige una anotación, o la borra. Si es de un mes cerrado, también corrige los cierres. */
  function changeDebt(old: SavedDebt, next: DebtValues | undefined, text: string) {
    const { method, personId } = old
    const debt = next && { ...next, personId, ...(method && { method }) }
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
    applyChanges(userId, savePerson(person.id, data, people)).catch(warnRejected)
    showNotice({ text: 'Cambios guardados' })
    onDone()
  }

  function cancelEdit() {
    dropDraft(userId, personDraftId(person.id))
    onDone()
  }

  function remove() {
    dropDraft(userId, personDraftId(person.id))
    apply(savePerson(person.id, null, people), `${person.name}: persona borrada`)
    navigate('/personas')
  }

  const message = toMessage(shown, open)

  return (
    <div className={styles.page}>
      {isEditing && (
        <Drafted
          userId={userId}
          id={personDraftId(person.id)}
          original={personValuesOf(person, people)}
        >
          {({ draft, original, onChange, saving }) => (
            <PersonForm
              people={people}
              start={draft ?? original}
              onChange={onChange}
              initial={person}
              onSave={saving(edit)}
              onCancel={cancelEdit}
              // Con anotaciones no se borra: se perdería el historial.
              onRemove={debts.length === 0 ? remove : undefined}
            />
          )}
        </Drafted>
      )}
      <NetFigure
        cents={net}
        labels={
          isTogether
            ? ['Te deben', 'Les debés', 'Están a mano']
            : ['Te debe', 'Le debés', 'Están a mano']
        }
      >
        {/* Una deuda se anota con el + de la barra, que ya abre con esta persona. */}
        {open.length > 0 && (
          <div className={pageStyles.actions}>
            {net !== 0 && <Round Icon={IconCash} label="Pago" onClick={() => setEditing('pay')} />}
            <a
              href={whatsappLink(phoneOf(shown), message)}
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
          </div>
        )}
      </NetFigure>

      {editing === 'pay' && (
        <PaymentForm
          net={net}
          isTogether={isTogether}
          // Un pago por menos es de una de ellas, entre las que deben.
          people={shown.filter(({ id }) => (netByPerson(open).get(id) ?? 0) * net > 0)}
          onSave={savePayment}
          onCancel={close}
        />
      )}
      {open.length === 0 && <Empty>No hay nada pendiente entre ustedes.</Empty>}
      {open.length > 0 && (
        <section>
          <h2>Detalle</h2>
          <ul>
            {lines.toReversed().map((debt) => (
              <li key={debt.id}>
                {debt.id === editing ? (
                  <DebtForm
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

      {open.length > 0 && !isTogether && (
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
                tuyo, en la categoría Ajustes.
              </>
            )}
          </p>
        </div>
      )}
      {open.length > 0 && isTogether && net === 0 && (
        <div className={pageStyles.even}>
          <button
            type="button"
            className={styles.outlined}
            onClick={() => apply(payAll(open, 'bank', day), closed)}
          >
            Cerrar lista
          </button>
          <p>Lo que debe una persona cancela lo de la otra.</p>
        </div>
      )}

      {/* El de cada una está en su cuenta. */}
      {!isTogether && <History debts={debts} />}
    </div>
  )
}

type RoundProps = { Icon: TablerIcon; label: string; onClick: () => void }

/** Un dibujo con su palabra debajo: ocupa poco y no hay que adivinar qué hace. */
function Round({ Icon, label, onClick }: RoundProps) {
  return (
    <button type="button" className={`${pageStyles.round} pressable`} onClick={onClick}>
      <span>
        <Icon aria-hidden="true" />
      </span>
      {label}
    </button>
  )
}
