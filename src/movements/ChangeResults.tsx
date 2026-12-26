import { useState } from 'react'
import { CategoryOptions } from '../categories/CategoryOptions.tsx'
import type { Category } from '../categories/category.ts'
import { AddByName } from '../shared/AddByName.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay } from '../shared/dates.ts'
import { Options, Problem, SelectField } from '../shared/fields.tsx'
import ledger from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { count } from '../shared/text.ts'
import { findTagProblem, MAX_TAG_NAME, type SavedTag } from '../tags/tags.ts'
import { addTag } from '../tags/useTags.ts'
import styles from './ChangeResults.module.css'
import listStyles from './MovementsPage.module.css'
import { type SavedMovement, updateMovements } from './store.ts'
import { MAX_AT_ONCE, movingChanges, taggingChanges } from './together.ts'

export type Change = 'tag' | 'category'

type ChangeResultsProps = {
  userId: string
  /** Qué se cambia. */
  what: Change
  /** Los resultados de la búsqueda. */
  movements: SavedMovement[]
  categories: Category[]
  tags: SavedTag[]
  onClose: () => void
}

/** Les pone una etiqueta a varios resultados, o los pasa a otra categoría. Empiezan todos marcados. */
export function ChangeResults(props: ChangeResultsProps) {
  const { userId, what, movements, categories, tags, onClose } = props
  const isTag = what === 'tag'
  /** La etiqueta o la categoría elegida. */
  const [chosenId, setChosenId] = useState('')
  const [left, setLeft] = useState<Set<string>>(new Set())
  const [problem, setProblem] = useState<string>()
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  const chosen = movements.filter(({ id }) => !left.has(id))
  const kinds = new Set(movements.map(({ kind }) => kind))

  function toggle(id: string) {
    const next = new Set(left)
    if (!next.delete(id)) next.add(id)
    setLeft(next)
  }

  function choose(id: string) {
    setChosenId(id)
    setProblem(undefined)
  }

  function apply() {
    if (!chosenId) return setProblem(isTag ? 'Elegí una etiqueta' : 'Elegí una categoría')
    const { changes, before } = (isTag ? taggingChanges : movingChanges)(chosen, chosenId)
    const name = isTag ? tags.find(({ id }) => id === chosenId)?.name : names.get(chosenId)
    if (changes.size === 0) {
      showNotice({ text: `Los elegidos ya están en ${name}` })
      return
    }
    updateMovements(userId, changes).catch(warnRejected)
    showNotice({
      text: `${name}: ${count(changes.size, 'movimiento cambiado', 'movimientos cambiados')}`,
      action: {
        label: 'Deshacer',
        run: () => updateMovements(userId, before).catch(warnRejected),
      },
    })
    onClose()
  }

  const limit =
    movements.length > MAX_AT_ONCE
      ? `Se pueden cambiar hasta ${MAX_AT_ONCE} juntos. Agregá algún filtro para ver menos.`
      : // Las categorías de gastos y de ingresos son distintas.
        !isTag && kinds.size > 1 && 'Elegí primero Gastos o Ingresos: sus categorías son distintas.'
  if (limit) {
    return (
      <div className={styles.panel}>
        <p>{limit}</p>
        <div className={`${ledger.buttons} ${ledger.aligned}`}>
          <button type="button" className={ledger.action} onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.panel}>
      {isTag ? (
        <>
          <Options
            legend="Qué etiqueta"
            options={tags
              .filter(({ archived }) => !archived)
              .map(({ id, name }): [string, string] => [id, name])}
            value={chosenId}
            onChange={choose}
          />
          <AddByName
            label="Nueva etiqueta"
            maxLength={MAX_TAG_NAME}
            findProblem={(name) => findTagProblem(tags, name)}
            onAdd={(name) => choose(addTag(userId, name))}
          />
        </>
      ) : (
        <SelectField
          label="A qué categoría"
          options={[['', 'Elegir']]}
          value={chosenId}
          onChange={choose}
        >
          <CategoryOptions
            categories={categories.filter(({ kind, archived }) => kinds.has(kind) && !archived)}
          />
        </SelectField>
      )}
      <Problem>{problem}</Problem>
      <div className={ledger.buttons}>
        <button
          type="button"
          className={ledger.save}
          disabled={chosen.length === 0}
          onClick={apply}
        >
          {isTag ? 'Etiquetar' : 'Cambiar'} {count(chosen.length, 'movimiento', 'movimientos')}
        </button>
        <button type="button" className={ledger.action} onClick={onClose}>
          Cancelar
        </button>
      </div>
      <div className={listStyles.days}>
        <ul>
          {movements.map(({ id, note, categoryId, date, kind, cents }) => {
            const category = names.get(categoryId) ?? 'Sin categoría'
            return (
              <li key={id}>
                <label className={`${styles.check} pressable-row`}>
                  <input type="checkbox" checked={!left.has(id)} onChange={() => toggle(id)} />
                  <span className={styles.name}>
                    {note || category}
                    <span className={styles.details}>
                      {[formatShortDay(date), note && category].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <Amount cents={cents} sign={kind === 'expense' ? '−' : '+'} />
                </label>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
