import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useLocks } from '../control/locks.ts'
import { newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { NewDebt } from '../people/NewDebt.tsx'
import type { DebtValues } from '../people/PersonForm.tsx'
import { addDebt } from '../people/settle.ts'
import { usePeople } from '../people/usePeople.ts'
import { addMonths, monthNameOf, monthOf, today } from '../shared/dates.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { addTag, useOptionalTags } from '../tags/useTags.ts'
import { emptyValues, forgetDraft, keepDraft, readDraft } from './draft.ts'
import { MovementForm } from './MovementForm.tsx'
import type { Kind, Movement } from './movement.ts'
import { type Purchase, purchaseChanges } from './purchase.ts'
import styles from './SeveralMovements.module.css'
import { addMovement, countUses } from './store.ts'
import { useHistory } from './useHistory.ts'

/** Las categorías que se usaron en los últimos tres meses, contando el actual. */
function useRecentUses(userId: string) {
  const [uses, setUses] = useState<Map<string, number>>()

  // Se calcula una sola vez al abrir: los botones no cambian de lugar mientras se está por tocar uno.
  useEffect(() => {
    countUses(userId, `${addMonths(monthOf(today()), -2)}-01`).then(setUses, () =>
      setUses(new Map()),
    )
  }, [userId])

  return uses
}

export function NewMovement({ userId }: { userId: string }) {
  const categories = useCategories(userId)
  const uses = useRecentUses(userId)
  const history = useHistory(userId)
  const locks = useLocks(userId)
  const people = usePeople(userId)
  const tags = useOptionalTags(userId)
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => readDraft(userId))
  const [isRestored, setIsRestored] = useState(draft !== undefined)
  const [isDebt, setIsDebt] = useState(false)

  function startOver() {
    forgetDraft()
    setDraft(undefined)
    setIsRestored(false)
  }

  /** De una deuda a un gasto o un ingreso, con lo que ya se había escrito de él. */
  function leaveDebt(kind: Kind) {
    const values = { ...(readDraft(userId) ?? emptyValues), kind, categoryId: '' }
    keepDraft(userId, values)
    setDraft(values)
    setIsDebt(false)
  }

  function saveDebt(personId: string, values: DebtValues) {
    forgetDraft()
    applyChanges(userId, addDebt(personId, values, locks?.closings ?? [])).catch(warnRejected)
    showNotice({ text: 'Deuda anotada' })
    navigate(`/personas/${personId}`)
  }

  function addPerson(name: string) {
    const id = newId()
    applyChanges(userId, [{ in: 'people', id, data: { name } }]).catch(warnRejected)
    return id
  }

  function save(movement: Movement, purchase: Omit<Purchase, 'movement'>) {
    forgetDraft()
    const { shares, credit } = purchase
    const saved =
      shares || credit
        ? applyChanges(userId, purchaseChanges({ movement, ...purchase }, locks?.closings ?? []))
        : addMovement(userId, movement)
    // No se espera al servidor: sin conexión tardaría hasta que vuelva.
    saved.catch(() =>
      showNotice({
        text: 'El último movimiento no se pudo guardar. Cargalo de nuevo.',
        isError: true,
      }),
    )
    showNotice({
      text: credit
        ? `Compra guardada. Se paga en ${monthNameOf(credit.firstMonth)}.`
        : movement.kind === 'expense'
          ? 'Gasto guardado'
          : 'Ingreso guardado',
    })
    // Si es de otro mes, muestra ese: si no, parecería que no se guardó.
    const month = monthOf(movement.date)
    navigate(month === monthOf(today()) ? '/' : `/?mes=${month}`)
  }

  return (
    <Page title="Nuevo movimiento" back="/">
      <Link to="/nuevo/varios" state={fromHere} className={styles.link}>
        Cargar varios en una tabla
      </Link>
      {categories === 'error' ? (
        <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        categories &&
        uses &&
        locks && (
          <>
            {isRestored && !isDebt && (
              <p className={styles.draft}>
                Recuperamos lo que habías escrito.
                <button type="button" className={styles.startOver} onClick={startOver}>
                  Empezar de nuevo
                </button>
              </p>
            )}
            {isDebt ? (
              <NewDebt
                people={Array.isArray(people) ? people : []}
                onAddPerson={addPerson}
                start={readDraft(userId) ?? emptyValues}
                defaultDate={locks.openDay}
                onKind={leaveDebt}
                onSave={saveDebt}
              />
            ) : (
              <MovementForm
                key={draft ? 'draft' : 'empty'}
                categories={categories}
                uses={uses}
                history={history}
                defaultDate={locks.openDay}
                isLocked={locks.isLocked}
                draft={draft}
                onChange={(values) => keepDraft(userId, values)}
                // Si no se pudieron leer, se puede cargar igual sin dividir.
                people={Array.isArray(people) ? people : []}
                onAddPerson={addPerson}
                tags={tags}
                onAddTag={(name) => addTag(userId, name)}
                onDebt={() => setIsDebt(true)}
                onSave={save}
              />
            )}
          </>
        )
      )}
    </Page>
  )
}
