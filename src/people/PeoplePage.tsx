import { IconChevronRight, IconUserPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { previousDebt, type SavedClosing } from '../control/closing.ts'
import { useClosings } from '../control/useClosings.ts'
import { type Change, newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { useRow } from '../navigation/pane.ts'
import { Amount } from '../shared/Amount.tsx'
import { Badge } from '../shared/Badge.tsx'
import buttons from '../shared/buttons.module.css'
import { today } from '../shared/dates.ts'
import { Empty } from '../shared/Empty.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { byNet, netByPerson, type Person, type SavedPerson } from './debts.ts'
import { NetFigure } from './NetFigure.tsx'
import pageStyles from './PeoplePage.module.css'
import { type DebtValues, PersonForm } from './PersonForm.tsx'
import { firstDebt } from './settle.ts'
import { useDebts, usePeople } from './usePeople.ts'

export function PeoplePage({ userId }: { userId: string }) {
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const closings = useClosings(userId)
  const navigate = useNavigate()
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
  const netOfPerson = ({ id }: SavedPerson) => nets.get(id) ?? 0
  const sorted = people.toSorted(
    (a, b) => byNet(netOfPerson(a), netOfPerson(b)) || a.name.localeCompare(b.name, 'es'),
  )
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
          <PersonForm
            people={people}
            defaultDate={defaultDate}
            onSave={(person, debt) => add(person, debt, closings)}
            onCancel={() => setIsAdding(false)}
          />
        )}
        {nets.size > 0 && (
          <NetFigure
            cents={total}
            labels={['En total te deben', 'En total debés', 'En total, están a mano']}
          >
            <Sides nets={[...nets.values()]} />
          </NetFigure>
        )}
        {people.length === 0 && !isAdding && (
          <Empty>
            Acá llevás lo que te deben y lo que debés. Empezá agregando a cada persona, con el botón
            de arriba y la cuenta que tengan hoy: el total entra solo en la cuenta del mes.
          </Empty>
        )}
        {people.length > 0 && nets.size === 0 && <Empty>Estás a mano con todos.</Empty>}
        <People title="Con deudas" people={sorted.filter(({ id }) => nets.has(id))} nets={nets} />
        <People title="A mano" people={sorted.filter(({ id }) => !nets.has(id))} nets={nets} />
      </div>
    </Page>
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

type PeopleProps = { title: string; people: SavedPerson[]; nets: Map<string, number> }

function People({ title, people, nets }: PeopleProps) {
  if (people.length === 0) return null
  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {people.map((person) => (
          <li key={person.id}>
            <PersonRow person={person} net={nets.get(person.id) ?? 0} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function PersonRow({ person: { id, name }, net }: { person: SavedPerson; net: number }) {
  return (
    <Link
      {...useRow(`/personas/${id}`)}
      to={`/personas/${id}`}
      state={fromHere}
      className={`${styles.row} pressable-row`}
    >
      <Badge tone="persona">{name.charAt(0).toUpperCase()}</Badge>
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
  )
}
