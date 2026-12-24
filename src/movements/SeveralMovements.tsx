import { type KeyboardEvent, useState } from 'react'
import { CategoryOptions } from '../categories/CategoryOptions.tsx'
import { type Category, selectable } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { Page } from '../navigation/Page.tsx'
import { today } from '../shared/dates.ts'
import fieldStyles from '../shared/fields.module.css'
import { Problem } from '../shared/fields.tsx'
import { showNotice } from '../shared/notices.ts'
import { isBlank, newRow, type Row, readRows } from './batch.ts'
import { MAX_NOTE, type Method, methodOptions, type Problems } from './movement.ts'
import styles from './SeveralMovements.module.css'
import { addMovements } from './store.ts'

// Lo escrito se conserva al pasar a otra pantalla y volver, hasta cerrar Mango.
let draft: { userId: string; rows: Row[] } | undefined

export function SeveralMovements({ userId }: { userId: string }) {
  const categories = useCategories(userId)

  return (
    <Page title="Cargar varios" back="/nuevo">
      {categories === 'error' ? (
        <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        categories && <Table userId={userId} categories={categories} />
      )}
    </Page>
  )
}

const count = (amount: number, one: string, many: string) =>
  `${amount} ${amount === 1 ? one : many}`
const amountId = (row: Row) => `${row.id}-amount`

function Table({ userId, categories }: { userId: string; categories: Category[] }) {
  const [rows, setRows] = useState(() =>
    draft?.userId === userId ? draft.rows : [newRow(today())],
  )
  const [problems, setProblems] = useState(new Map<string, Problems>())
  const offered = [...selectable(categories, 'expense'), ...selectable(categories, 'income')]

  function update(next: Row[]) {
    setRows(next)
    draft = { userId, rows: next }
  }

  function change(id: string, next: Partial<Row>) {
    update(rows.map((row) => (row.id === id ? { ...row, ...next } : row)))
    // Lo que se está corrigiendo deja de marcarse, hasta volver a guardar.
    setProblems(new Map([...problems].filter(([withProblem]) => withProblem !== id)))
  }

  const addRow = () => update([...rows, newRow(rows.at(-1)?.date || today())])

  /** Enter pasa a la fila siguiente, y desde la última agrega otra. */
  function goToNext(event: KeyboardEvent, index: number) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    const next = rows[index + 1]
    if (next) document.getElementById(amountId(next))?.focus()
    else addRow()
  }

  function save() {
    const { ready, problems: found } = readRows(rows, categories)
    setProblems(found)
    if (ready.size === 0 && found.size === 0) {
      showNotice({ text: 'Completá al menos una fila.' })
      return
    }
    const last = rows.at(-1)?.date || today()
    const left = rows.filter(({ id }) => found.has(id))
    update(left.length > 0 ? left : [newRow(last)])
    if (ready.size > 0) {
      const saved = rows.filter(({ id }) => ready.has(id))
      addMovements(userId, ready).catch(() => {
        // Se guardan todos o ninguno: si el servidor los rechaza, vuelven a la tabla.
        const current = draft?.userId === userId ? draft.rows : []
        update([...saved, ...current.filter((row) => !isBlank(row))])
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
            <th scope="col">Categoría</th>
            <th scope="col">Descripción</th>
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
                  <input
                    id={amountId(row)}
                    className={fieldStyles.input}
                    inputMode="decimal"
                    autoComplete="off"
                    // biome-ignore lint/a11y/noAutofocus: es lo primero que se escribe en cada fila nueva.
                    autoFocus
                    aria-label={label('Monto')}
                    aria-invalid={Boolean(cents)}
                    value={row.amount}
                    onChange={(event) => change(row.id, { amount: event.target.value })}
                  />
                  <Problem>{cents}</Problem>
                </td>
                <td>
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
                  <Problem>{categoryId}</Problem>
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
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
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
