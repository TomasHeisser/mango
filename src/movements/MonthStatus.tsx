import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { Empty } from '../shared/Empty.tsx'
import { Loading } from '../shared/Loading.tsx'
import styles from './MonthStatus.module.css'
import type { MonthMovements } from './useMonth.ts'

/** Explica por qué no hay movimientos para mostrar: cargando, vacío, sin conexión o con error. */
export function MonthStatus({ movements }: { movements: MonthMovements }) {
  if (movements === 'error') {
    return <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
  }
  if (movements === 'offline') {
    return (
      <p className={styles.late}>
        Sin conexión no podemos saber si hay movimientos en este mes. Los que cargues ahora se
        guardan igual.{' '}
        <Link to="/nuevo" state={fromHere}>
          Cargar uno
        </Link>
      </p>
    )
  }
  if (movements === undefined || movements.length > 0) {
    return <Loading />
  }
  return (
    <Empty>
      Todavía no hay movimientos en este mes.{' '}
      <Link to="/nuevo" state={fromHere}>
        Cargar uno
      </Link>
    </Empty>
  )
}
