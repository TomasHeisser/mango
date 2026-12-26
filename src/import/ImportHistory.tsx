import { type FormEvent, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { CategoryOptions } from '../categories/CategoryOptions.tsx'
import { type Category, selectable } from '../categories/category.ts'
import { DownloadButton } from '../data/DownloadButton.tsx'
import { createCategories, importClosings, replaceMovements } from '../data/store.ts'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { formatMonth, formatShortDay } from '../shared/dates.ts'
import fieldStyles from '../shared/fields.module.css'
import { focusFirstProblem, SelectField } from '../shared/fields.tsx'
import { showNotice } from '../shared/notices.ts'
import { count } from '../shared/text.ts'
import { type Doubt, findCategory, findDoubts, type History, isImported } from './history.ts'
import styles from './ImportHistory.module.css'

type ImportHistoryProps = {
  userId: string
  categories: Category[]
  /** De esas, las que todavía hay que crear. */
  missing: Category[]
  history: History
  /** Los movimientos que ya hay en Mango. */
  savedIds: string[]
  onCancel: () => void
}

/** La vista previa: qué se va a importar, qué se corrigió y qué falta decidir. */
export function ImportHistory({
  userId,
  categories,
  missing,
  history,
  savedIds,
  onCancel,
}: ImportHistoryProps) {
  const { entries, months, closings, skipped } = history
  const [choices, setChoices] = useState(new Map<string, string>())
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const navigate = useNavigate()

  const doubts = useMemo(() => findDoubts(history, categories), [history, categories])
  const undecided = doubts.flatMap((doubt) => doubt.entries).filter(({ id }) => !choices.has(id))
  const replaced = savedIds.filter(isImported).length
  const own = savedIds.length - replaced
  // Reemplazar no se puede deshacer: antes hay que descargar lo actual.
  const [isSafe, setIsSafe] = useState(replaced === 0)
  const dates = entries.filter(({ isDateFixed }) => isDateFixed).length
  const pending = entries.filter(({ movement }) => movement.status === 'pending').length

  function choose(ids: string[], categoryId: string) {
    const next = new Map(choices)
    for (const id of ids) {
      if (categoryId) next.set(id, categoryId)
      else next.delete(id)
    }
    setChoices(next)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (undecided.length > 0) {
      focusFirstProblem(form)
      return
    }
    setIsSaving(true)
    try {
      await createCategories(userId, missing)
      await replaceMovements(
        userId,
        entries.map((entry) => ({
          ...entry.movement,
          id: entry.id,
          createdAt: entry.createdAt,
          categoryId:
            choices.get(entry.id) ?? findCategory(entry, categories, history.equivalences) ?? '',
        })),
        isImported,
      )
      await importClosings(userId, closings)
      showNotice({
        text: count(entries.length, 'movimiento importado', 'movimientos importados'),
      })
      navigate('/')
    } catch {
      setIsSaving(false)
      showNotice({ text: 'No se terminó de importar. Volvé a intentarlo.', isError: true })
    }
  }

  return (
    <form className={styles.page} onSubmit={save} noValidate>
      <section>
        <h2>{count(entries.length, 'movimiento', 'movimientos')}</h2>
        <p>
          De {count(months.length, 'mes', 'meses')}. Los totales de cada mes coinciden con los de la
          planilla.
        </p>
        <ul>
          {dates > 0 && (
            <li>
              {count(dates, 'fecha corregida', 'fechas corregidas')}, por faltar o ser de otro mes.
              Vale el mes de la hoja, y la original queda anotada.
            </li>
          )}
          {pending > 0 && (
            <li>{count(pending, 'precarga queda pendiente', 'precargas quedan pendientes')}.</li>
          )}
          {closings.length > 0 && (
            <li>
              {count(closings.length, 'control mensual', 'controles mensuales')}, con lo que había
              en efectivo, banco y deudas.
            </li>
          )}
          {skipped > 0 && (
            <li>{count(skipped, 'fila sin monto', 'filas sin monto')}: no se importan.</li>
          )}
        </ul>
        <Disclosure summary="Totales de cada mes" isQuiet>
          <table className={styles.totals}>
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col">Gastos</th>
                <th scope="col">Ingresos</th>
              </tr>
            </thead>
            <tbody>
              {months.toReversed().map(({ month, expense, income }) => (
                <tr key={month}>
                  <th scope="row">{formatMonth(month)}</th>
                  <td>
                    <Amount cents={expense} />
                  </td>
                  <td>
                    <Amount cents={income} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Disclosure>
      </section>

      {doubts.length > 0 && (
        <section>
          <h2>Elegí la categoría</h2>
          <p>
            {undecided.length > 0
              ? `Falta decidir ${count(undecided.length, 'movimiento', 'movimientos')}.`
              : 'Listo, no falta ninguna.'}
          </p>
          {doubts.map((doubt) => (
            <DoubtFields
              key={doubt.key}
              doubt={doubt}
              categories={selectable(categories, doubt.kind)}
              choices={choices}
              onChoose={choose}
              showsProblem={wasSubmitted}
            />
          ))}
        </section>
      )}

      {(replaced > 0 || own > 0) && (
        <section>
          <h2>Lo que ya tenés en Mango</h2>
          {replaced > 0 && (
            <p>
              Se {replaced === 1 ? 'reemplaza' : 'reemplazan'}{' '}
              {count(replaced, 'movimiento', 'movimientos')} de la importación anterior. Si
              corregiste alguno en Mango, ese cambio se pierde: descargá primero lo actual.
            </p>
          )}
          {replaced > 0 && (
            <DownloadButton userId={userId} onDone={() => setIsSafe(true)}>
              Descargar lo actual
            </DownloadButton>
          )}
          {own > 0 && (
            <p>
              {count(own, 'movimiento cargado', 'movimientos cargados')} en Mango: no se{' '}
              {own === 1 ? 'toca' : 'tocan'}. Si también {own === 1 ? 'está' : 'están'} en la
              planilla, {own === 1 ? 'va' : 'van'} a quedar dos veces.
            </p>
          )}
        </section>
      )}

      <div className={styles.buttons}>
        <button type="submit" className={styles.save} disabled={!isSafe || isSaving}>
          {isSaving ? 'Importando…' : replaced > 0 ? 'Reemplazar e importar' : 'Importar'}
        </button>
        <button type="button" className={styles.cancel} onClick={onCancel} disabled={isSaving}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

type DoubtFieldsProps = {
  doubt: Doubt
  /** Las que se pueden elegir. */
  categories: Category[]
  choices: Map<string, string>
  onChoose: (ids: string[], categoryId: string) => void
  showsProblem: boolean
}

/** Una categoría vieja sin equivalencia: se elige una para todos sus movimientos, o una por una. */
function DoubtFields({ doubt, categories, choices, onChoose, showsProblem }: DoubtFieldsProps) {
  const { category, kind, entries } = doubt
  const ids = entries.map(({ id }) => id)
  const chosen = new Set(ids.map((id) => choices.get(id) ?? ''))
  const [shared = ''] = chosen
  const isMixed = chosen.size > 1
  const amount =
    kind === 'expense'
      ? count(entries.length, 'gasto', 'gastos')
      : count(entries.length, 'ingreso', 'ingresos')

  return (
    <div className={styles.doubt}>
      <SelectField
        label={`${category || 'Sin categoría'} · ${amount}`}
        options={isMixed ? [['mixed', 'Varias']] : [['', 'Elegir']]}
        value={isMixed ? 'mixed' : shared}
        onChange={(categoryId) => onChoose(ids, categoryId)}
        problem={showsProblem && chosen.has('') ? 'Elegí una categoría' : undefined}
      >
        <CategoryOptions categories={categories} />
      </SelectField>
      <Disclosure summary={entries.length === 1 ? 'Ver cuál es' : 'Elegir de a uno'} isQuiet>
        <ul className={styles.entries}>
          {entries.map(({ id, movement: { note, date, cents } }) => (
            <li key={id}>
              <span>
                {note || 'Sin descripción'}
                <span className={styles.details}>
                  {formatShortDay(date)} · <Amount cents={cents} />
                </span>
              </span>
              <select
                className={fieldStyles.input}
                aria-label={`Categoría de ${note || 'sin descripción'}, ${formatShortDay(date)}`}
                value={choices.get(id) ?? ''}
                onChange={(event) => onChoose([id], event.target.value)}
              >
                <option value="">Elegir</option>
                <CategoryOptions categories={categories} />
              </select>
            </li>
          ))}
        </ul>
      </Disclosure>
    </div>
  )
}
