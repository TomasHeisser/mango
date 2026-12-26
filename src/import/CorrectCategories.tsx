import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Category } from '../categories/category.ts'
import { correctCategories, createCategories } from '../data/store.ts'
import checkStyles from '../movements/ChangeResults.module.css'
import listStyles from '../movements/MovementsPage.module.css'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay } from '../shared/dates.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { count } from '../shared/text.ts'
import type { Correction } from './history.ts'
import styles from './ImportHistory.module.css'

type CorrectCategoriesProps = {
  userId: string
  corrections: Correction[]
  /** Las que hay que crear si algún movimiento las usa. */
  missing: Category[]
  onReplaceAll: () => void
  onCancel: () => void
}

/**
 * Lo que se ofrece al elegir otra vez la planilla: cambiar solo las categorías. Reemplazar todo
 * volvería a dejar pendiente lo que ya se pagó, así que queda aparte.
 */
export function CorrectCategories({
  userId,
  corrections,
  missing,
  onReplaceAll,
  onCancel,
}: CorrectCategoriesProps) {
  const [left, setLeft] = useState(new Set<string>())
  const [isSaving, setIsSaving] = useState(false)
  const navigate = useNavigate()
  const chosen = corrections.filter(({ entry }) => !left.has(entry.id))

  function toggle(id: string) {
    const next = new Set(left)
    if (!next.delete(id)) next.add(id)
    setLeft(next)
  }

  async function save() {
    setIsSaving(true)
    const used = new Set(chosen.map(({ to }) => to.id))
    try {
      await createCategories(
        userId,
        missing.filter(({ id }) => used.has(id)),
      )
      await correctCategories(userId, new Map(chosen.map(({ entry, to }) => [entry.id, to.id])))
    } catch {
      setIsSaving(false)
      showNotice({ text: 'No se terminó de corregir. Volvé a intentarlo.', isError: true })
      return
    }
    const before = new Map(chosen.map(({ entry, from }) => [entry.id, from.id]))
    showNotice({
      text: count(chosen.length, 'categoría corregida', 'categorías corregidas'),
      action: {
        label: 'Deshacer',
        run: () => correctCategories(userId, before).catch(warnRejected),
      },
    })
    navigate('/')
  }

  return (
    <div className={styles.page}>
      <section>
        <h2>Corregir categorías</h2>
        {corrections.length === 0 ? (
          <p>Las categorías de lo importado ya coinciden con esta copia.</p>
        ) : (
          <>
            <p>
              Cambia solo la categoría. Los montos, las fechas y lo que ya pagaste quedan como están
              en Mango. Desmarcá los que no quieras cambiar.
            </p>
            <div className={listStyles.days}>
              <ul className={styles.corrections}>
                {corrections.map(({ entry: { id, movement }, from, to }) => (
                  <li key={id}>
                    <label className={`${checkStyles.check} pressable-row`}>
                      <input type="checkbox" checked={!left.has(id)} onChange={() => toggle(id)} />
                      <span className={checkStyles.name}>
                        {movement.note || 'Sin descripción'}
                        <span className={checkStyles.details}>
                          {formatShortDay(movement.date)} · {from.name} → {to.name}
                        </span>
                      </span>
                      <Amount cents={movement.cents} />
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>
      <div className={styles.buttons}>
        {corrections.length > 0 && (
          <button
            type="button"
            className={styles.save}
            onClick={save}
            disabled={isSaving || chosen.length === 0}
          >
            {isSaving
              ? 'Corrigiendo…'
              : `Corregir ${count(chosen.length, 'categoría', 'categorías')}`}
          </button>
        )}
        <button type="button" className={styles.cancel} onClick={onCancel} disabled={isSaving}>
          Cancelar
        </button>
      </div>
      <section>
        <h2>Importar todo de nuevo</h2>
        <p>
          Reemplaza lo importado por lo que dice la copia. Se pierde lo que hayas corregido o pagado
          en Mango sobre esos movimientos.
        </p>
        <button type="button" className={styles.cancel} onClick={onReplaceAll} disabled={isSaving}>
          Ver qué se reemplaza
        </button>
      </section>
    </div>
  )
}
