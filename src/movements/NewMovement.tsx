import { useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { Page } from '../navigation/Page.tsx'
import { today } from '../shared/dates.ts'
import { showNotice } from '../shared/notices.ts'
import { MovementForm } from './MovementForm.tsx'
import type { Movement } from './movement.ts'
import { addMovement } from './store.ts'

export function NewMovement({ userId }: { userId: string }) {
  const categories = useCategories(userId)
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
      {categories === 'error' ? (
        <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        categories && <MovementForm categories={categories} defaultDate={today()} onSave={save} />
      )}
    </Page>
  )
}
