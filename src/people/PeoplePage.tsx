import { IconChevronRight, IconUserPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { previousDebt, type SavedClosing } from '../control/closing.ts'
import { useClosings } from '../control/useClosings.ts'
import { type Change, newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { usePane, useRow } from '../navigation/pane.ts'
import { Amount } from '../shared/Amount.tsx'
import { Badge } from '../shared/Badge.tsx'
import buttons from '../shared/buttons.module.css'
import { Drafted } from '../shared/Drafted.tsx'
import { today } from '../shared/dates.ts'
import { dropDraft, hasDraft } from '../shared/drafts.ts'
import { Empty } from '../shared/Empty.tsx'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { listed } from '../shared/text.ts'
import { useWatched } from '../shared/useWatched.ts'
import { byNet, netByPerson, type Person, type SavedPerson } from './debts.ts'
import { emptyPerson, NEW_PERSON } from './draft.ts'
import { initialOf } from './initial.ts'
import { NetFigure } from './NetFigure.tsx'
import pageStyles from './PeoplePage.module.css'
import { type DebtValues, PersonForm } from './PersonForm.tsx'
import { accountsOf, TOGETHER } from './partners.ts'
import { firstDebt } from './settle.ts'
import { watchConfirmed } from './store.ts'
import { useDebts, usePeople } from './usePeople.ts'

export function PeoplePage({ userId }: { userId: string }) {
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const closings = useClosings(userId)
  const navigate = useNavigate()
  // Lo que quedó sin guardar se ve al volver.
  const [isAdding, setIsAdding] = useState(() => hasDraft(userId, NEW_PERSON))

  if (people === 'error' || debts === 'error' || closings === 'error') {
    return (
      <Page title="Personas">
        <p>No pudimos leer tus personas. Cerrá Mango y volvé a abrirlo.</p>
      </Page>
    )
  }
  if (!people || !debts || !closings)
    return (
      <Page title="Personas">
        <Loading />
      </Page>
    )

  const nets = netByPerson(debts)
  const total = [...nets.values()].reduce((sum, cents) => sum + cents, 0)
  const accounts = accountsOf(people)
    .map((account) => ({
      account,
      net: account.reduce((sum, { id }) => sum + (nets.get(id) ?? 0), 0),
      isOpen: account.some(({ id }) => nets.has(id)),
    }))
    .toSorted((a, b) => byNet(a.net, b.net))
  // Quien recién empieza anota lo que ya le debían: propone una fecha anterior a su punto de partida.
  const { date: defaultDate } = previousDebt(0, today(), closings)
  function add(person: Person, debt: DebtValues | undefined, closings: SavedClosing[]) {
    const id = newId()
    const changes: Change[] = [{ in: 'people', id, data: person }]
    if (debt) changes.push(...firstDebt(id, debt, today(), closings))
    applyChanges(userId, changes).catch(warnRejected)
    showNotice({ text: `${person.name}: persona agregada` })
    // Ahí se siguen anotando las demás.
    navigate(`/personas/${id}`, { state: fromHere })
  }

  return (
    <Page
      title="Personas"
      actions={
        <button
          type="button"
          className={`${buttons.icon} pressable`}
          aria-label="Agregar persona"
          aria-expanded={isAdding}
          onClick={() => setIsAdding(!isAdding)}
        >
          <IconUserPlus aria-hidden="true" />
        </button>
      }
    >
      <div className={styles.page}>
        {isAdding && (
          <Drafted userId={userId} id={NEW_PERSON} original={emptyPerson} isNew>
            {({ draft, original, onChange, saving }) => (
              <PersonForm
                people={people}
                start={draft ?? original}
                onChange={onChange}
                // Si se está recuperando algo no: el teclado taparía lo escrito.
                autoFocus={!draft}
                defaultDate={defaultDate}
                onSave={saving((person, debt) => add(person, debt, closings))}
                onCancel={() => {
                  dropDraft(userId, NEW_PERSON)
                  setIsAdding(false)
                }}
              />
            )}
          </Drafted>
        )}
        {nets.size > 0 && (
          <NetFigure
            cents={total}
            labels={['En total te deben', 'En total debés', 'En total, están a mano']}
          >
            <Sides nets={accounts.map(({ net }) => net)} />
          </NetFigure>
        )}
        {people.length === 0 && !isAdding && <Nobody userId={userId} />}
        {people.length > 0 && nets.size === 0 && <Empty>Estás a mano con todos.</Empty>}
        <Accounts title="Te deben" accounts={accounts.filter(({ net }) => net > 0)} />
        <Accounts title="Debés" accounts={accounts.filter(({ net }) => net < 0)} />
        {/* Con anotaciones sin cerrar que se compensan: no es lo mismo que no tener nada. */}
        <Accounts
          title="Se compensan"
          accounts={accounts.filter(({ net, isOpen }) => net === 0 && isOpen)}
        />
        <Accounts title="A mano" accounts={accounts.filter(({ isOpen }) => !isOpen)} />
      </div>
    </Page>
  )
}

/** Invita a empezar solo si es seguro que no hay nadie. */
function Nobody({ userId }: { userId: string }) {
  const isConfirmed = useWatched(watchConfirmed, userId)
  if (isConfirmed === undefined) return <Loading />
  if (isConfirmed !== true) {
    return (
      <p className={styles.late}>
        Sin conexión no podemos saber si ya agregaste personas. Las que agregues ahora se guardan
        igual.
      </p>
    )
  }
  return (
    <Empty>
      Acá llevás lo que te deben y lo que debés. Empezá agregando a cada persona, con el botón de
      arriba y la cuenta que tengan hoy: el total entra solo en la cuenta del mes.
    </Empty>
  )
}

/** Lo que te deben contra lo que debés. Si es todo de un lado, ya lo dice el total. */
function Sides({ nets }: { nets: number[] }) {
  const sum = (some: number[]) => some.reduce((total, cents) => total + Math.abs(cents), 0)
  const owed = sum(nets.filter((cents) => cents > 0))
  const owing = sum(nets.filter((cents) => cents < 0))
  if (owed === 0 || owing === 0) return null
  return (
    <div className={pageStyles.sides}>
      <div className={pageStyles.bar} aria-hidden="true">
        <span style={{ flexGrow: owed }} />
        <span style={{ flexGrow: owing }} />
      </div>
      <dl>
        <div>
          <dt>Te deben</dt>
          <dd>
            <Amount cents={owed} />
          </dd>
        </div>
        <div>
          <dt>Debés</dt>
          <dd>
            <Amount cents={owing} />
          </dd>
        </div>
      </dl>
    </div>
  )
}

/** Una persona, o dos que pagan juntas. */
type Account = { account: SavedPerson[]; net: number }

function Accounts({ title, accounts }: { title: string; accounts: Account[] }) {
  if (accounts.length === 0) return null
  return (
    <section className={pageStyles.list}>
      <h2>{title}</h2>
      <ul>
        {accounts.map((one) => (
          <li key={one.account[0]?.id}>
            <AccountRow {...one} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function AccountRow({ account, net }: Account) {
  const { openPath } = usePane()
  const isTogether = account.length > 1
  const paths = account.map(({ id }) => `/personas/${id}`)
  // Al lado puede estar abierta la cuenta de cualquiera de las dos.
  const path = paths.find((one) => one === openPath) ?? paths[0] ?? ''
  return (
    <Link
      {...useRow(path)}
      to={isTogether ? `${path}?ver=${TOGETHER}` : path}
      state={fromHere}
      className={`${styles.row} pressable-row`}
    >
      <Badge tone="persona">{account.map(({ name }) => initialOf(name)).join('')}</Badge>
      <span className={styles.name}>{listed(account.map(({ name }) => name))}</span>
      {net !== 0 && (
        // Quién le debe a quién ya lo dice el título de la tarjeta.
        <strong className={pageStyles.net}>
          <Amount cents={Math.abs(net)} />
        </strong>
      )}
      <IconChevronRight aria-hidden="true" size={20} />
    </Link>
  )
}
