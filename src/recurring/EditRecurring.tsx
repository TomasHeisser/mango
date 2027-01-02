import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useLastGroup } from '../movements/useLastGroup.ts'
import { useRecentUses } from '../movements/useRecentUses.ts'
import { useUsualSplits } from '../movements/useUsualSplits.ts'
import { Page } from '../navigation/Page.tsx'
import { addPerson } from '../people/addPerson.ts'
import type { SavedDebt } from '../people/debts.ts'
import { useDebts, usePeople } from '../people/usePeople.ts'
import { Drafted } from '../shared/Drafted.tsx'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { dropDraft, hasDraft } from '../shared/drafts.ts'
import { Loading } from '../shared/Loading.tsx'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { emptyRecurring, recurringValuesOf } from './draft.ts'
import styles from './EditRecurring.module.css'
import { offerToUpdatePending } from './offerToUpdatePending.ts'
import { RecurringForm } from './RecurringForm.tsx'
import type { Recurring, SavedRecurring } from './recurring.ts'
import { addRecurring, deleteRecurring, restoreRecurring, updateRecurring } from './store.ts'
import { useRecurring } from './useRecurring.ts'

const LIST = '/ajustes/fijos'
/** Siempre las mismas mientras cargan: otras nuevas volverían a consultar. */
const noDebts: SavedDebt[] = []
const noRecurring: SavedRecurring[] = []

const isReady = <Item,>(list: Item[] | 'error' | undefined): list is Item[] => Array.isArray(list)

/** Agrega un fijo, o cambia el que indica la dirección. */
export function EditRecurring({ userId }: { userId: string }) {
  const { id } = useParams()
  const recurring = useRecurring(userId)
  const categories = useCategories(userId)
  const uses = useRecentUses(userId)
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const knownDebts = Array.isArray(debts) ? debts : noDebts
  const lastGroup = useLastGroup(userId, knownDebts)
  // También cuenta si ya se pagó este mes.
  const usualSplitOf = useUsualSplits(
    userId,
    addMonths(monthOf(today()), 1),
    Array.isArray(recurring) ? recurring : noRecurring,
    knownDebts,
  )
  const navigate = useNavigate()
  const { state } = useLocation()
  const draftId = `fijo/${id ?? 'nuevo'}`

  /** Vuelve al lugar de la lista donde se estaba. */
  function leave() {
    if (state?.cameFromApp) navigate(-1)
    else navigate(LIST)
  }

  function save(next: Recurring) {
    const saving = id ? updateRecurring(userId, id, next) : addRecurring(userId, next)
    saving.catch(warnRejected)
    showNotice({ text: 'Fijo guardado' })
    // Si no se pudo averiguar, el fijo ya quedó guardado y el pendiente se puede ajustar a mano.
    if (id) offerToUpdatePending(userId, { ...next, id }).catch(() => {})
    leave()
  }

  function setPaused(saved: SavedRecurring, paused: boolean) {
    updateRecurring(userId, saved.id, { paused }).catch(warnRejected)
    showNotice({
      text: paused ? `${saved.name} en pausa` : `${saved.name} ya no está en pausa`,
      action: {
        label: 'Deshacer',
        run: () => updateRecurring(userId, saved.id, { paused: !paused }).catch(warnRejected),
      },
    })
    leave()
  }

  function remove(saved: SavedRecurring) {
    dropDraft(userId, draftId)
    deleteRecurring(userId, saved.id).catch(warnRejected)
    showNotice({
      text: `${saved.name} dado de baja`,
      action: {
        label: 'Deshacer',
        run: () => restoreRecurring(userId, saved).catch(warnRejected),
      },
    })
    leave()
  }

  let content = <Loading />
  if ([recurring, categories, people, debts].includes('error')) {
    content = <p>No pudimos leer tus fijos. Cerrá Mango y volvé a abrirlo.</p>
  } else if (isReady(recurring) && isReady(categories) && isReady(people) && debts && uses) {
    const saved = recurring.find((item) => item.id === id)
    content =
      id && !saved ? (
        <p>
          Este fijo ya no está.{' '}
          {hasDraft(userId, draftId) && 'Lo que habías cambiado no se guardó. '}
          <Link to={LIST}>Ver los fijos</Link>
        </p>
      ) : (
        <>
          <Drafted
            key={draftId}
            userId={userId}
            id={draftId}
            original={saved ? recurringValuesOf(saved) : emptyRecurring}
            isNew={!saved}
          >
            {({ draft, original, onChange, saving }) => (
              <RecurringForm
                categories={categories}
                uses={uses}
                people={people}
                debts={knownDebts}
                onAddPerson={(name) => addPerson(userId, name)}
                usualSplit={usualSplitOf(saved)}
                lastGroup={lastGroup}
                start={draft ?? original}
                onChange={onChange}
                initial={saved}
                order={Math.max(-1, ...recurring.map(({ order }) => order)) + 1}
                onSave={saving(save)}
              />
            )}
          </Drafted>
          {saved && (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.pause}
                onClick={() => setPaused(saved, !saved.paused)}
              >
                {saved.paused ? 'Reanudar' : 'Pausar'}
              </button>
              <button type="button" className={styles.remove} onClick={() => remove(saved)}>
                Dar de baja
              </button>
            </div>
          )}
        </>
      )
  }

  return (
    <Page title={id ? 'Editar fijo' : 'Nuevo fijo'} back={LIST}>
      {content}
    </Page>
  )
}
