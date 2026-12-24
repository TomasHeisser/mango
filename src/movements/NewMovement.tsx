import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { showNotice } from '../shared/notices.ts'
import { forgetDraft, keepDraft, readDraft } from './draft.ts'
import { MovementForm } from './MovementForm.tsx'
import type { Movement } from './movement.ts'
import styles from './SeveralMovements.module.css'
import { addMovement, countUses } from './store.ts'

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
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => readDraft(userId))

  function startOver() {
    forgetDraft()
    setDraft(undefined)
  }

  function save(movement: Movement) {
    forgetDraft()
    // No se espera al servidor: sin conexión tardaría hasta que vuelva.
    addMovement(userId, movement).catch(() =>
      showNotice({
        text: 'El último movimiento no se pudo guardar. Cargalo de nuevo.',
        isError: true,
      }),
    )
    showNotice({ text: movement.kind === 'expense' ? 'Gasto guardado' : 'Ingreso guardado' })
    navigate('/')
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
        uses && (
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
              defaultDate={today()}
              draft={draft}
              onChange={(values) => keepDraft(userId, values)}
              onSave={save}
            />
          </>
        )
      )}
    </Page>
  )
}
