import { IconReload, IconTable } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useLocks } from '../control/locks.ts'
import { applyChanges } from '../data/changes.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { usePane } from '../navigation/pane.ts'
import { addPerson } from '../people/addPerson.ts'
import type { Debt } from '../people/debts.ts'
import { countDebts } from '../people/frequent.ts'
import { NewDebt } from '../people/NewDebt.tsx'
import { addDebts } from '../people/settle.ts'
import { useDebts, usePeople } from '../people/usePeople.ts'
import buttons from '../shared/buttons.module.css'
import { addMonths, monthNameOf, monthOf, today } from '../shared/dates.ts'
import { Options } from '../shared/fields.tsx'
import { showNotice } from '../shared/notices.ts'
import { addTag, useOptionalTags } from '../tags/useTags.ts'
import {
  emptyValues,
  type FormValues,
  forgetDraft,
  keepDraft,
  readDraft,
  withKind,
} from './draft.ts'
import { MovementForm } from './MovementForm.tsx'
import { type Kind, kindOptions, type Movement } from './movement.ts'
import { type Purchase, purchaseChanges } from './purchase.ts'
import styles from './SeveralMovements.module.css'
import { addMovement, countUses } from './store.ts'
import { useHistory } from './useHistory.ts'
import { useLastGroup } from './useLastGroup.ts'

/** Siempre la misma, para no volver a buscar el último grupo. */
const NONE: never[] = []

/** Desde cuándo se mira qué es lo habitual: los últimos tres meses, contando el actual. */
const recent = () => `${addMonths(monthOf(today()), -2)}-01`

/** Las categorías que se usaron en ese tiempo. */
function useRecentUses(userId: string) {
  const [uses, setUses] = useState<Map<string, number>>()

  // Se calcula una sola vez al abrir: los botones no cambian de lugar mientras se está por tocar uno.
  useEffect(() => {
    countUses(userId, recent()).then(setUses, () => setUses(new Map()))
  }, [userId])

  return uses
}

export function NewMovement({ userId }: { userId: string }) {
  const categories = useCategories(userId)
  const uses = useRecentUses(userId)
  const history = useHistory(userId)
  const locks = useLocks(userId)
  const people = usePeople(userId)
  const debts = useDebts(userId)
  const lastGroup = useLastGroup(userId, Array.isArray(debts) ? debts : NONE)
  const tags = useOptionalTags(userId)
  const navigate = useNavigate()
  const { state } = useLocation()
  /** Lo que ya venía elegido desde otra pantalla. */
  const start: FormValues | undefined = state?.start && { ...emptyValues, ...state.start }
  // Algo a medio cargar no se pisa: se puede descartar con Empezar de nuevo.
  const [kept] = useState(() => {
    const found = readDraft(userId)
    return start && !found?.amount && !found?.note ? undefined : found
  })
  const [draft, setDraft] = useState(kept ?? start)
  // Lo último que se escribió, para seguir con eso al cambiar de tipo.
  const written = useRef(draft ?? emptyValues)
  /** Cambia cuando el formulario tiene que volver a empezar con otros datos. */
  const [version, setVersion] = useState(0)
  /** En cuál de esas veces se escribe directo en el monto. */
  const [focused, setFocused] = useState(0)
  const isBeside = usePane().place === 'detail'
  const [isRestored, setIsRestored] = useState(kept !== undefined)
  // Desde Personas, lo que se anota casi siempre es una deuda.
  const [isDebt, setIsDebt] = useState((state?.debt ?? kept?.debt) !== undefined)

  function startOver() {
    forgetDraft()
    written.current = start ?? emptyValues
    setDraft(start)
    setVersion(version + 1)
    setIsRestored(false)
  }

  /** Un símbolo se puede tocar sin querer: lo borrado se recupera. */
  function discard() {
    const before = written.current
    startOver()
    showNotice({
      text: 'Se borró lo escrito',
      action: {
        label: 'Deshacer',
        run: () => {
          keep(before)
          setDraft(before)
          setIsDebt(isDebt)
          setVersion((version) => version + 1)
          setIsRestored(true)
        },
      },
    })
  }

  function keep(values: FormValues) {
    written.current = values
    keepDraft(userId, values)
  }

  function changeKind(next: Kind | 'debt') {
    setIsDebt(next === 'debt')
    if (next === 'debt') return keep({ ...written.current, debt: {} })
    const values = withKind(written.current, next)
    keep(values)
    setDraft(values)
    setVersion(version + 1)
  }

  function startOfDebt() {
    const { amount, note, debt } = written.current
    // La persona que se está mirando va antes que la de un borrador: es a quien se le quiere anotar.
    const seen: string | undefined = state?.debt?.personId || undefined
    const isMissing = seen !== undefined && !debt?.personIds?.includes(seen)
    return { amount, note, ...debt, ...(isMissing && { personIds: [seen] }) }
  }

  function saveDebts(added: Debt[]) {
    forgetDraft()
    const closings = locks?.closings ?? []
    const text = added.length > 1 ? `${added.length} deudas anotadas` : 'Deuda anotada'
    applyWithUndo(userId, addDebts(added, closings), { closings }, text)
    // Desde una de esas personas, se sigue con lo que se estaba mirando.
    const { cameFromApp, debt } = state ?? {}
    const isBack = debt?.isTogether || added.some(({ personId }) => personId === debt?.personId)
    if (cameFromApp && isBack) navigate(-1)
    else navigate(added.length > 1 ? '/personas' : `/personas/${added[0]?.personId}`)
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
    if (start) {
      navigate(-1)
      return
    }
    if (isBeside) {
      // En la computadora sigue lista para el próximo, con lo que se miraba al lado.
      startOver()
      setFocused(version + 1)
      return
    }
    // Si es de otro mes, muestra ese: si no, parecería que no se guardó.
    const month = monthOf(movement.date)
    navigate(month === monthOf(today()) ? '/' : `/?mes=${month}`)
  }

  return (
    <Page
      title="Nuevo movimiento"
      back="/"
      isTask
      lead={
        <Options<Kind | 'debt'>
          isJoined
          legend={<span className="visually-hidden">Tipo</span>}
          options={[...kindOptions, ['debt', 'Deuda']]}
          value={isDebt ? 'debt' : (draft?.kind ?? 'expense')}
          onChange={changeKind}
        />
      }
      actions={
        <>
          {isRestored && (
            <button
              type="button"
              className={buttons.icon}
              aria-label="Empezar de nuevo"
              title="Empezar de nuevo"
              onClick={discard}
            >
              <IconReload aria-hidden="true" />
            </button>
          )}
          <Link
            to="/nuevo/varios"
            state={fromHere}
            className={`${styles.several} pressable`}
            aria-label="Cargar varios en una tabla"
            title="Cargar varios en una tabla"
          >
            <IconTable aria-hidden="true" />
          </Link>
        </>
      }
    >
      {categories === 'error' ? (
        <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        categories &&
        uses &&
        locks &&
        (isDebt ? (
          // Sin las deudas todavía no se sabe a quiénes mostrar primero.
          debts && (
            <NewDebt
              key={version}
              people={Array.isArray(people) ? people : []}
              uses={countDebts(Array.isArray(debts) ? debts : NONE, recent())}
              onAddPerson={(name) => addPerson(userId, name)}
              start={startOfDebt()}
              onChange={({ amount, note, ...debt }) =>
                keep({ ...written.current, amount, note, debt })
              }
              defaultDate={locks.openDay}
              autoFocus={state?.debt !== undefined && version === 0}
              onSave={saveDebts}
            />
          )
        ) : (
          <MovementForm
            key={version}
            categories={categories}
            uses={uses}
            history={history}
            defaultDate={locks.openDay}
            isLocked={locks.isLocked}
            draft={draft}
            onChange={keep}
            // Al cambiar de tipo no: el teclado taparía lo que se acaba de elegir.
            autoFocus={version === focused}
            // Si no se pudieron leer, se puede cargar igual sin dividir.
            people={Array.isArray(people) ? people : []}
            onAddPerson={(name) => addPerson(userId, name)}
            lastGroup={lastGroup}
            tags={tags}
            onAddTag={(name) => addTag(userId, name)}
            onSave={save}
          />
        ))
      )}
    </Page>
  )
}
