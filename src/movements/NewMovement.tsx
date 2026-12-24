import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { showNotice } from '../shared/notices.ts'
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

  function save(movement: Movement) {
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
          <MovementForm categories={categories} uses={uses} defaultDate={today()} onSave={save} />
        )
      )}
    </Page>
  )
}
