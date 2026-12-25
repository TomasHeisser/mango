import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useLocks } from '../control/locks.ts'
import { newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { usePeople } from '../people/usePeople.ts'
import { addMonths, monthNameOf, monthOf, today } from '../shared/dates.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { addTag, useOptionalTags } from '../tags/useTags.ts'
import { forgetDraft, keepDraft, readDraft } from './draft.ts'
import { MovementForm } from './MovementForm.tsx'
import type { Movement } from './movement.ts'
import { type Purchase, purchaseChanges } from './purchase.ts'
import styles from './SeveralMovements.module.css'
import { addMovement, countUses, downloadHistory, readHistory } from './store.ts'
import type { Past } from './suggest.ts'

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

/** El último año, para sugerir. El formulario no lo espera: sin esto se puede cargar igual. */
function useHistory(userId: string) {
  const [history, setHistory] = useState<Past[]>([])

  useEffect(() => {
    const from = `${addMonths(monthOf(today()), -11)}-01`
    const read = async () => setHistory(await readHistory(userId, from))
    // En un dispositivo nuevo hay que traerlo primero. Sin conexión, prueba la próxima vez.
    read()
      .then(() => downloadHistory(userId, from))
      .then((isNew) => (isNew ? read() : undefined))
      .catch(() => {})
  }, [userId])

  return history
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

  function startOver() {
    forgetDraft()
    setDraft(undefined)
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
    <Page title="Nuevo movimiento">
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
            {draft && (
              <p className={styles.draft}>
                Recuperamos lo que habías escrito.
                <button type="button" className={styles.startOver} onClick={startOver}>
                  Empezar de nuevo
                </button>
              </p>
            )}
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
              onSave={save}
            />
          </>
        )
      )}
    </Page>
  )
}
