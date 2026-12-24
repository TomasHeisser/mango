import { Link, Route, Routes } from 'react-router'
import { Navigation } from './navigation/Navigation.tsx'
import { Page } from './navigation/Page.tsx'
import { UpdateNotice } from './pwa/UpdateNotice.tsx'

// Pantallas vacías: cada una se reemplaza al programar sus casos de uso.
const pages = [
  { path: '/', title: 'Mes', text: 'Acá vas a ver cómo venís y qué te falta pagar.' },
  { path: '/movimientos', title: 'Movimientos', text: 'Acá van a estar tus gastos e ingresos.' },
  { path: '/personas', title: 'Personas', text: 'Acá vas a ver quién te debe y a quién le debés.' },
  { path: '/analisis', title: 'Análisis', text: 'Acá vas a comparar tus gastos en el tiempo.' },
  { path: '/ajustes', title: 'Ajustes', text: 'Acá vas a administrar fijos, categorías y datos.' },
  { path: '/nuevo', title: 'Nuevo movimiento', text: 'Acá vas a cargar un gasto o un ingreso.' },
]

export function App() {
  return (
    <>
      <Navigation />
      <UpdateNotice />
      <Routes>
        {pages.map(({ path, title, text }) => (
          <Route
            key={path}
            path={path}
            element={
              <Page title={title}>
                <p>{text}</p>
              </Page>
            }
          />
        ))}
        <Route
          path="*"
          element={
            <Page title="No encontramos esta página">
              <p>
                Puede que el enlace esté mal escrito. <Link to="/">Volver al mes</Link>
              </p>
            </Page>
          }
        />
      </Routes>
    </>
  )
}
