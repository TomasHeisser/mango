import { useState } from 'react'
import { AddByName } from '../shared/AddByName.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay } from '../shared/dates.ts'
import { Options, Problem } from '../shared/fields.tsx'
import ledger from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { count } from '../shared/text.ts'
import { findTagProblem, MAX_TAG_NAME, type SavedTag } from '../tags/tags.ts'
import { addTag } from '../tags/useTags.ts'
import listStyles from './MovementsPage.module.css'
import { type SavedMovement, updateMovements } from './store.ts'
import styles from './TagResults.module.css'
import { MAX_AT_ONCE, taggingChanges } from './tagging.ts'

type TagResultsProps = {
  userId: string
  /** Los resultados de la búsqueda. */
  movements: SavedMovement[]
  names: Map<string, string>
  tags: SavedTag[]
  onClose: () => void
}

/** Pone una etiqueta a varios resultados juntos. Empiezan todos marcados. */
export function TagResults({ userId, movements, names, tags, onClose }: TagResultsProps) {
  const [tagId, setTagId] = useState('')
  const [left, setLeft] = useState<Set<string>>(new Set())
  const [problem, setProblem] = useState<string>()
  const chosen = movements.filter(({ id }) => !left.has(id))

  function toggle(id: string) {
    const next = new Set(left)
    if (!next.delete(id)) next.add(id)
    setLeft(next)
  }

  function apply() {
    if (!tagId) return setProblem('Elegí una etiqueta')
    const { changes, before } = taggingChanges(chosen, tagId)
    const name = tags.find(({ id }) => id === tagId)?.name
    if (changes.size === 0) {
      showNotice({ text: `Los elegidos ya tienen la etiqueta ${name}` })
      return
    }
    updateMovements(userId, changes).catch(warnRejected)
    showNotice({
      text: `${name}: ${count(changes.size, 'movimiento etiquetado', 'movimientos etiquetados')}`,
      action: {
        label: 'Deshacer',
        run: () => updateMovements(userId, before).catch(warnRejected),
      },
    })
    onClose()
  }

  if (movements.length > MAX_AT_ONCE) {
    return (
      <div className={styles.panel}>
        <p>Se pueden etiquetar hasta {MAX_AT_ONCE} juntos. Agregá algún filtro para ver menos.</p>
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
      <Options
        legend="Qué etiqueta"
        options={tags
          .filter(({ archived }) => !archived)
          .map(({ id, name }): [string, string] => [id, name])}
        value={tagId}
        onChange={(id) => {
          setTagId(id)
          setProblem(undefined)
        }}
      />
      <AddByName
        label="Nueva etiqueta"
        maxLength={MAX_TAG_NAME}
        findProblem={(name) => findTagProblem(tags, name)}
        onAdd={(name) => {
          setTagId(addTag(userId, name))
          setProblem(undefined)
        }}
      />
      <Problem>{problem}</Problem>
      <div className={ledger.buttons}>
        <button
          type="button"
          className={ledger.save}
          disabled={chosen.length === 0}
          onClick={apply}
        >
          Etiquetar {count(chosen.length, 'movimiento', 'movimientos')}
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
