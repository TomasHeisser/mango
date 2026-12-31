import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { setLocked, useLocks } from '../control/locks.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { useSelectedMonth } from '../month/MonthPicker.tsx'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { addPerson } from '../people/addPerson.ts'
import type { SavedDebt, SavedPerson } from '../people/debts.ts'
import { useDebts, usePeople } from '../people/usePeople.ts'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Amount } from '../shared/Amount.tsx'
import { Drafted } from '../shared/Drafted.tsx'
import { type Day, formatMonth, formatShortDay, type Month, monthOf } from '../shared/dates.ts'
import { dropDraft, hasDraft } from '../shared/drafts.ts'
import { Loading } from '../shared/Loading.tsx'
import { warnRejected } from '../shared/notices.ts'
import { addTag, useOptionalTags } from '../tags/useTags.ts'
import {
  type Action,
  edit,
  type Known,
  type Obstacle,
  obstacleTo,
  remove,
  skip,
} from './actions.ts'
import { comparedValues, fitDraft, valuesOf } from './draft.ts'
import styles from './EditMovement.module.css'
import { MovementForm, type MovementFormProps } from './MovementForm.tsx'
import type { Movement } from './movement.ts'
import { divisionOf, isShared, type Purchase, splitOf } from './purchase.ts'
import { findInstallments, findMovement, type SavedMovement } from './store.ts'
import { useLastGroup } from './useLastGroup.ts'
import { useMonth } from './useMonth.ts'
import { useRecentUses } from './useRecentUses.ts'

/** Siempre la misma, para no volver a buscar el último grupo. */
const NONE: never[] = []

const draftId = (id = '') => `movimiento/${id}`

export function EditMovement({ userId }: { userId: string }) {
  const { id } = useParams()
  const month = useSelectedMonth()
  const { movements } = useMonth(userId, month)
  const categories = useCategories(userId)
  const uses = useRecentUses(userId)
  const locks = useLocks(userId)
  const debts = useDebts(userId)
  const people = usePeople(userId)
  const recurring = useRecurring(userId)
  const lastGroup = useLastGroup(userId, Array.isArray(debts) ? debts : NONE)
  const tags = useOptionalTags(userId)
  const navigate = useNavigate()
  const { state } = useLocation()

  /** Vuelve al lugar de la lista donde se estaba. Si cambió de mes, va al mes nuevo. */
  function leave(date: Day) {
    dropDraft(userId, draftId(id))
    if (state?.isResult || (state?.cameFromApp && monthOf(date) === month)) navigate(-1)
    else navigate(`/movimientos?mes=${monthOf(date)}`)
  }

  const knownFor = ({ recurringId }: SavedMovement, debts: SavedDebt[]): Known => ({
    debts,
    closings: locks?.closings ?? [],
    source: Array.isArray(recurring) ? recurring.find(({ id }) => id === recurringId) : undefined,
  })

  function apply({ changes, before }: Action, text: string, date: Day) {
    applyWithUndo(userId, changes, before, text)
    leave(date)
  }

  function save(saved: SavedMovement, debts: SavedDebt[], purchase: Purchase) {
    apply(
      edit(saved, purchase, knownFor(saved, debts)),
      'Cambios guardados',
      purchase.movement.date,
    )
  }

  /** Lo que está en cuotas se borra completo: hay que buscar las de los otros meses. */
  async function removeAll(saved: SavedMovement, debts: SavedDebt[]) {
    const { purchaseId } = saved
    const installments = purchaseId ? await findInstallments(userId, purchaseId) : [saved]
    const action = remove(saved, installments, knownFor(saved, debts))
    const isWhole = purchaseId !== undefined || isShared(saved, debts)
    const text = action.isPartial
      ? 'Cuotas sin pagar borradas'
      : isWhole
        ? 'Compra borrada'
        : saved.kind === 'expense'
          ? 'Gasto borrado'
          : 'Ingreso borrado'
    apply(action, text, saved.date)
  }

  function omit(saved: SavedMovement, debts: SavedDebt[]) {
    const text = `${saved.note || 'Fijo'} omitido en este mes`
    apply(skip(saved, knownFor(saved, debts)), text, saved.date)
  }

  let content = <Loading />
  if (movements === 'error' || categories === 'error' || debts === 'error') {
    content = <p>No pudimos leer este movimiento. Cerrá Mango y volvé a abrirlo.</p>
  } else if (movements && categories && uses && locks && debts && recurring) {
    const saved =
      movements === 'offline' ? undefined : movements.find((movement) => movement.id === id)
    const form = saved && divisionProps(saved, debts, Array.isArray(people) ? people : [])
    const obstacle = saved?.recurringId ? obstacleTo(saved, debts) : undefined
    content =
      !saved || !form ? (
        <Elsewhere key={id} userId={userId} id={id ?? ''} month={month} />
      ) : locks.isLocked(month) ? (
        <div className={styles.locked}>
          <p>{formatMonth(month)} está cerrado, para no cambiarlo sin querer.</p>
          <p>El saldo con el que cerró no cambia: se corrige lo que quedó sin identificar.</p>
          <button type="button" className={styles.unlock} onClick={() => setLocked(month, false)}>
            Corregir igual
          </button>
        </div>
      ) : (
        <>
          <Drafted
            key={id}
            userId={userId}
            id={draftId(id)}
            original={valuesOf(form.initial, form.initialSplit)}
            compared={comparedValues}
          >
            {({ draft, original, onChange, saving }) => (
              <MovementForm
                categories={categories}
                uses={uses}
                defaultDate={saved.date}
                isLocked={locks.isLocked}
                {...form}
                draft={draft && fitDraft(draft, original, form.lock === 'amount')}
                onChange={onChange}
                debts={debts}
                onAddPerson={(name) => addPerson(userId, name)}
                lastGroup={lastGroup}
                tags={tags}
                onAddTag={(name) => addTag(userId, name)}
                onSave={saving((movement, rest) => save(saved, debts, { ...rest, movement }))}
              />
            )}
          </Drafted>
          {saved.purchasedOn && (
            <p className={styles.origin}>
              Compra del {formatShortDay(saved.purchasedOn)}
              {saved.installments && ` · Cuota ${saved.installment} de ${saved.installments}`}
            </p>
          )}
          {obstacle ? (
            <CannotSkip obstacle={obstacle} people={Array.isArray(people) ? people : []} />
          ) : (
            <button
              type="button"
              className={styles.remove}
              onClick={() => {
                if (saved.recurringId) omit(saved, debts)
                else removeAll(saved, debts).catch(warnRejected)
              }}
            >
              {saved.recurringId
                ? 'Omitir este mes'
                : saved.purchaseId
                  ? 'Borrar las cuotas sin pagar'
                  : 'Borrar'}
            </button>
          )}
        </>
      )
  }

  return (
    <Page title="Editar movimiento" back={`/movimientos?mes=${month}`}>
      {content}
    </Page>
  )
}

/**
 * Busca en los demás meses uno que no está en el que dice la dirección: una compra con crédito está en
 * el mes en que se paga, y la deuda que se anotó con ella, en el de la compra.
 */
function Elsewhere({ userId, id, month }: { userId: string; id: string; month: Month }) {
  const { state } = useLocation()
  const [found, setFound] = useState<Month | 'none'>()

  useEffect(() => {
    let isCurrent = true
    const show = (saved?: SavedMovement) =>
      isCurrent && setFound(saved && monthOf(saved.date) !== month ? monthOf(saved.date) : 'none')
    findMovement(userId, id).then(show, () => show())
    return () => {
      isCurrent = false
    }
  }, [userId, id, month])

  if (!found) return <Loading />
  if (found !== 'none') {
    return <Navigate to={`/movimientos/${id}?mes=${found}`} replace state={state} />
  }
  return (
    <p>
      Este movimiento ya no está.{' '}
      {hasDraft(userId, draftId(id)) && 'Lo que habías cambiado no se guardó. '}
      <Link to="/movimientos">Ver los movimientos</Link>
    </p>
  )
}

type CannotSkipProps = { obstacle: Obstacle; people: SavedPerson[] }

/** Por qué no se puede omitir algo dividido, y dónde se resuelve. */
function CannotSkip({ obstacle, people }: CannotSkipProps) {
  if (obstacle.reason === 'card') {
    return (
      <p className={styles.origin}>Está dividido y es con crédito, así que no se puede omitir.</p>
    )
  }
  const { reason, personId } = obstacle
  const name = people.find(({ id }) => id === personId)?.name ?? 'esa persona'
  return (
    <p className={styles.origin}>
      {reason === 'settled'
        ? `La cuenta con ${name} ya se saldó con este gasto incluido, así que no se puede omitir. Si esa plata se devolvió, cargá tu parte como ingreso y anotá en su cuenta lo que falte devolver. `
        : `Hay un pago con ${name} posterior a este gasto. Para omitirlo, primero borrá ese pago. `}
      <Link to={`/personas/${personId}`} state={fromHere}>
        Ver su cuenta
      </Link>
    </p>
  )
}

/** Qué se ve y qué se puede cambiar, según cómo esté dividido. */
function divisionProps(
  saved: SavedMovement,
  debts: SavedDebt[],
  people: SavedPerson[],
): Pick<MovementFormProps, 'initialSplit' | 'people' | 'lock' | 'hint'> & { initial: Movement } {
  const division = divisionOf(saved, debts)
  if (division === 'free') {
    const { others: _, ...movement } = saved
    const { total, split } = splitOf(saved, debts)
    return { initial: { ...movement, cents: total }, initialSplit: split, people }
  }
  if (division === 'mine') {
    const payer = debts.find(({ movementId }) => movementId === saved.id)?.personId
    const name = people.find(({ id }) => id === payer)?.name ?? 'otra persona'
    const hint = `Pagó ${name}. El monto es solo tu parte, que es lo que le debés.`
    return { initial: saved, lock: 'payer', hint }
  }
  if (division === 'fixed') {
    const hint = (
      <>
        Tu parte es <Amount cents={saved.cents} />.{' '}
        {saved.method === 'credit'
          ? 'Para cambiar el monto o la división, borralo y cargalo de nuevo.'
          : 'Alguien ya saldó la suya, así que el monto y la división no cambian.'}
      </>
    )
    return { initial: saved, lock: 'amount', hint }
  }
  return { initial: saved }
}
