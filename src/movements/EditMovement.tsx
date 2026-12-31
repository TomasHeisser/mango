import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { setLocked, useLocks } from '../control/locks.ts'
import { applyChanges } from '../data/changes.ts'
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
import { showNotice, warnRejected } from '../shared/notices.ts'
import { addTag, useOptionalTags } from '../tags/useTags.ts'
import { comparedValues, fitDraft, valuesOf } from './draft.ts'
import styles from './EditMovement.module.css'
import { MovementForm, type MovementFormProps } from './MovementForm.tsx'
import type { Movement } from './movement.ts'
import {
  divideAgain,
  divisionOf,
  editShared,
  isShared,
  type Purchase,
  paidFor,
  removePurchase,
  splitOf,
  unpay,
} from './purchase.ts'
import {
  deleteMovement,
  findInstallments,
  findMovement,
  restoreMovement,
  type SavedMovement,
  updateMovement,
} from './store.ts'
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

  function save(saved: SavedMovement, debts: SavedDebt[], purchase: Purchase) {
    const { movement, categoryName } = purchase
    const closings = locks?.closings ?? []
    const division = divisionOf(saved, debts)
    const wasShared = isShared(saved, debts)
    if (division === 'fixed') {
      const changes = editShared(saved, movement, categoryName, debts, closings)
      applyChanges(userId, changes).catch(warnRejected)
      showNotice({ text: 'Cambios guardados' })
    } else if (division === 'mine' || wasShared || purchase.shares) {
      // Si pagó otra persona, el monto que se corrige es mi parte.
      const payerId = debts.find(({ movementId }) => movementId === saved.id)?.personId
      const shares =
        division === 'mine' ? { mine: movement.cents, others: [], payerId } : purchase.shares
      const changes = divideAgain(saved, { ...purchase, shares }, debts, closings)
      // Cambia lo que deben otras personas: conviene poder volver atrás.
      applyWithUndo(userId, changes, { movements: [saved], debts, closings }, 'Cambios guardados')
    } else {
      // Lo que se vació se borra.
      const { usd, tagIds } = movement
      updateMovement(userId, saved.id, { ...movement, usd, tagIds }).catch(warnRejected)
      showNotice({ text: 'Cambios guardados' })
    }
    leave(movement.date)
  }

  function remove(saved: SavedMovement) {
    deleteMovement(userId, saved.id).catch(warnRejected)
    showNotice({
      text: saved.kind === 'expense' ? 'Gasto borrado' : 'Ingreso borrado',
      action: {
        label: 'Deshacer',
        run: () => restoreMovement(userId, saved).catch(warnRejected),
      },
    })
    leave(saved.date)
  }

  /** Algo dividido o en cuotas se borra completo: la compra y lo que se anotó en cada persona. */
  async function removeWhole(saved: SavedMovement, debts: SavedDebt[]) {
    const closings = locks?.closings ?? []
    const installments = saved.purchaseId
      ? await findInstallments(userId, saved.purchaseId)
      : [saved]
    const changes = removePurchase(saved, installments, debts, closings)
    const isPartial = installments.length > changes.filter((one) => one.in === 'movements').length
    applyWithUndo(
      userId,
      changes,
      { movements: installments, debts, closings },
      isPartial ? 'Cuotas sin pagar borradas' : 'Compra borrada',
    )
    leave(saved.date)
  }

  /** Un fijo no se borra del mes: se omite, para no volver a ofrecerlo. */
  function skip(saved: SavedMovement, debts: SavedDebt[]) {
    const text = `${saved.note || 'Fijo'} omitido en este mes`
    if (isShared(saved, debts)) {
      const source =
        Array.isArray(recurring) && recurring.find(({ id }) => id === saved.recurringId)
      const closings = locks?.closings ?? []
      const next = { status: 'skipped' as const, date: saved.date, usual: source || saved }
      const changes = unpay(saved, next, debts, closings)
      applyWithUndo(userId, changes, { movements: [saved], debts, closings }, text)
      return leave(saved.date)
    }
    updateMovement(userId, saved.id, { status: 'skipped' }).catch(warnRejected)
    showNotice({
      text,
      action: {
        label: 'Deshacer',
        run: () => updateMovement(userId, saved.id, { status: saved.status }).catch(warnRejected),
      },
    })
    leave(saved.date)
  }

  let content = <Loading />
  if (movements === 'error' || categories === 'error' || debts === 'error') {
    content = <p>No pudimos leer este movimiento. Cerrá Mango y volvé a abrirlo.</p>
  } else if (movements && categories && uses && locks && debts && recurring) {
    const saved =
      movements === 'offline' ? undefined : movements.find((movement) => movement.id === id)
    const form = saved && divisionProps(saved, debts, Array.isArray(people) ? people : [])
    const paid = saved?.recurringId ? paidFor(saved, debts) : []
    const isWhole = saved && (saved.purchaseId !== undefined || isShared(saved, debts))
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
          {paid.length > 0 ? (
            <CannotSkip paid={paid} people={Array.isArray(people) ? people : []} />
          ) : (
            <button
              type="button"
              className={styles.remove}
              onClick={() => {
                if (saved.recurringId) skip(saved, debts)
                else if (isWhole) removeWhole(saved, debts).catch(warnRejected)
                else remove(saved)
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

type CannotSkipProps = { paid: ReturnType<typeof paidFor>; people: SavedPerson[] }

/** Por qué no se puede omitir algo que otra persona ya pagó, y dónde se resuelve. */
function CannotSkip({ paid, people }: CannotSkipProps) {
  const [first] = paid.toSorted((a, b) => Number(b.isSettled) - Number(a.isSettled))
  const name = people.find(({ id }) => id === first?.personId)?.name ?? 'esa persona'
  return (
    <p className={styles.origin}>
      {first?.isSettled
        ? `La cuenta con ${name} ya se saldó con este gasto incluido, así que no se puede omitir. `
        : `Hay un pago con ${name} posterior a este gasto. Para omitirlo, primero borrá ese pago. `}
      <Link to={`/personas/${first?.personId}`} state={fromHere}>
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
