import { IconChevronDown } from '@tabler/icons-react'
import { type KeyboardEvent, useMemo, useState } from 'react'
import { CategoryOptions } from '../categories/CategoryOptions.tsx'
import { type Category, selectable } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { expectedIn } from '../control/closing.ts'
import { type Locks, useLocks } from '../control/locks.ts'
import { useControl } from '../control/useControl.ts'
import { summarize } from '../month/summary.ts'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { monthOf } from '../shared/dates.ts'
import fieldStyles from '../shared/fields.module.css'
import { Problem } from '../shared/fields.tsx'
import { Loading } from '../shared/Loading.tsx'
import { MoneyInput } from '../shared/MoneyInput.tsx'
import { showNotice } from '../shared/notices.ts'
import { count } from '../shared/text.ts'
import { TagFields } from '../tags/TagFields.tsx'
import { addTag, useOptionalTags } from '../tags/useTags.ts'
import { isBlank, newRow, type Row, readRows } from './batch.ts'
import { MAX_NOTE, type Method, type Movement, methodOptions, type Problems } from './movement.ts'
import styles from './SeveralMovements.module.css'
import { addMovements } from './store.ts'
import { suggestCategory } from './suggest.ts'
import { useHistory } from './useHistory.ts'

// Lo escrito se conserva al pasar a otra pantalla y volver, hasta cerrar Mango.
type Draft = {
  rows: Row[]
  /** Las etiquetas, que se ponen a todas. */
  tagIds: string[]
}
let draft: (Draft & { userId: string }) | undefined

export function SeveralMovements({ userId }: { userId: string }) {
  const categories = useCategories(userId)
  const locks = useLocks(userId)

  return (
    <Page title="Cargar varios" back="/nuevo">
      {categories === 'error' ? (
        <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
      ) : categories && locks ? (
        <Table userId={userId} categories={categories} locks={locks} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

const amountId = (row: Row) => `${row.id}-amount`

type TableProps = { userId: string; categories: Category[]; locks: Locks }

function Table({ userId, categories, locks }: TableProps) {
  const history = useHistory(userId)
  const tags = useOptionalTags(userId)
  const [{ rows: written, tagIds }, setTable] = useState<Draft>(() =>
    draft?.userId === userId ? draft : { rows: [newRow(locks.openDay)], tagIds: [] },
  )
  const [problems, setProblems] = useState(new Map<string, Problems>())
  const offered = useMemo(
    () => [...selectable(categories, 'expense'), ...selectable(categories, 'income')],
    [categories],
  )
  // Igual que al cargar de a uno, lo elegido nunca se cambia.
  const rows = useMemo(
    () =>
      written.map((row) => ({
        ...row,
        categoryId: row.categoryId || suggestCategory(row.note, history, offered) || '',
      })),
    [written, history, offered],
  )
  const isSuggested = (index: number) => !written[index]?.categoryId && rows[index]?.categoryId

  function update(next: Row[], nextTagIds = tagIds) {
    const table = { rows: next, tagIds: nextTagIds }
    setTable(table)
    draft = { userId, ...table }
  }

  function change(id: string, next: Partial<Row>) {
    update(written.map((row) => (row.id === id ? { ...row, ...next } : row)))
    // Lo que se está corrigiendo deja de marcarse, hasta volver a guardar.
    setProblems(new Map([...problems].filter(([withProblem]) => withProblem !== id)))
  }

  const addRow = () => update([...written, newRow(rows.at(-1)?.date || locks.openDay)])

  const { ready, problems: found } = readRows(rows, categories, locks.isLocked)

  /** Enter pasa a la fila siguiente, y desde la última agrega otra. */
  function goToNext(event: KeyboardEvent, index: number) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    const next = rows[index + 1]
    if (next) document.getElementById(amountId(next))?.focus()
    else addRow()
  }

  function save() {
    setProblems(found)
    if (ready.size === 0 && found.size === 0) {
      showNotice({ text: 'Completá al menos una fila.' })
      return
    }
    const last = rows.at(-1)?.date || locks.openDay
    const left = written.filter(({ id }) => found.has(id))
    if (left.length > 0) update(left)
    else update([newRow(last)], [])
    if (ready.size > 0) {
      const saved = rows.filter(({ id }) => ready.has(id))
      const tagged = tagIds.length > 0 ? { tagIds } : {}
      const movements = new Map([...ready].map(([id, one]) => [id, { ...one, ...tagged }]))
      addMovements(userId, movements).catch(() => {
        // Se guardan todos o ninguno: si el servidor los rechaza, vuelven a la tabla.
        const current = draft?.userId === userId ? draft.rows : []
        update([...saved, ...current.filter((row) => !isBlank(row))], tagIds)
        showNotice({ text: 'No se pudieron guardar. Volvieron a la tabla.', isError: true })
      })
    }
    const texts = [
      ready.size > 0 && count(ready.size, 'movimiento guardado', 'movimientos guardados'),
      found.size > 0 && count(found.size, 'fila para corregir', 'filas para corregir'),
    ]
    showNotice({ text: texts.filter(Boolean).join(' · ') })
  }

  return (
    <div className={styles.page}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Monto</th>
            <th scope="col">Descripción</th>
            <th scope="col">Categoría</th>
            <th scope="col">Medio</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const { date, cents, categoryId, note } = problems.get(row.id) ?? {}
            const label = (name: string) => `${name}, fila ${index + 1}`
            return (
              <tr key={row.id} onKeyDown={(event) => goToNext(event, index)}>
                <td>
                  <input
                    className={fieldStyles.input}
                    type="date"
                    aria-label={label('Fecha')}
                    aria-invalid={Boolean(date)}
                    value={row.date}
                    onChange={(event) => change(row.id, { date: event.target.value })}
                  />
                  <Problem>{date}</Problem>
                </td>
                <td>
                  <MoneyInput
                    id={amountId(row)}
                    className={fieldStyles.input}
                    autoFocus
                    aria-label={label('Monto')}
                    aria-invalid={Boolean(cents)}
                    value={row.amount}
                    onChange={(amount) => change(row.id, { amount })}
                  />
                  <Problem>{cents}</Problem>
                </td>
                <td>
                  <input
                    className={fieldStyles.input}
                    autoComplete="off"
                    maxLength={MAX_NOTE}
                    aria-label={label('Descripción')}
                    value={row.note}
                    onChange={(event) => change(row.id, { note: event.target.value })}
                  />
                  <Problem>{note}</Problem>
                </td>
                <td>
                  <div className={fieldStyles.select}>
                    <select
                      className={fieldStyles.input}
                      aria-label={label('Categoría')}
                      aria-invalid={Boolean(categoryId)}
                      value={row.categoryId}
                      onChange={(event) => change(row.id, { categoryId: event.target.value })}
                    >
                      <option value="">Elegir</option>
                      <CategoryOptions categories={offered} />
                    </select>
                    <IconChevronDown aria-hidden="true" size={20} />
                  </div>
                  {isSuggested(index) && !categoryId && <p className={styles.hint}>Sugerida</p>}
                  <Problem>{categoryId}</Problem>
                </td>
                <td>
                  <div className={fieldStyles.select}>
                    <select
                      className={fieldStyles.input}
                      aria-label={label('Medio')}
                      value={row.method}
                      onChange={(event) => change(row.id, { method: event.target.value as Method })}
                    >
                      {methodOptions.map(([method, name]) => (
                        <option key={method} value={method}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <IconChevronDown aria-hidden="true" size={20} />
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className={styles.tags}>
        <TagFields
          tags={tags}
          value={tagIds}
          onChange={(next) => update(written, next)}
          onAddTag={(name) => addTag(userId, name)}
        />
        {tagIds.length > 0 && <p className={styles.hint}>Se ponen a todas las filas.</p>}
      </div>
      <Totals userId={userId} locks={locks} movements={[...ready.values()]} />
      <div className={styles.buttons}>
        <button type="button" className={styles.save} onClick={save}>
          Guardar
        </button>
        <button type="button" className={styles.add} onClick={addRow}>
          Agregar fila
        </button>
      </div>
    </div>
  )
}

type TotalsProps = {
  userId: string
  locks: Locks
  /** Los de las filas completas, que son los que se guardarían. */
  movements: Movement[]
}

/** Cómo queda la cuenta con lo que hay en la tabla, antes de guardarlo. */
function Totals({ userId, locks, movements }: TotalsProps) {
  const control = useControl(userId)
  if (movements.length === 0) return null
  const { income, expenses } = summarize(movements)
  const expected =
    control && control !== 'error'
      ? expectedIn(monthOf(locks.openDay), control.closings, [...control.movements, ...movements])
      : undefined
  const totals = [
    ['Gastos', expenses],
    ['Ingresos', income],
    ['Al guardar, deberías tener', expected],
  ] as const

  return (
    <dl className={styles.totals}>
      {totals.map(
        ([name, cents], index) =>
          cents !== undefined &&
          // Un cero en gastos o ingresos no dice nada. En lo que debería haber, sí.
          (cents !== 0 || index === 2) && (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                <Amount cents={cents} />
              </dd>
            </div>
          ),
      )}
    </dl>
  )
}
