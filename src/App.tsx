import { useEffect } from 'react'
import { Link, Route, Routes } from 'react-router'
import { useAccess } from './auth/access.ts'
import { NoAccess } from './auth/NoAccess.tsx'
import { SignIn } from './auth/SignIn.tsx'
import { type Session, useSession } from './auth/session.ts'
import { CategoriesPage } from './categories/CategoriesPage.tsx'
import { ClosePage } from './control/ClosePage.tsx'
import { ControlPage } from './control/ControlPage.tsx'
import { DataPage } from './data/DataPage.tsx'
import { MonthPage } from './month/MonthPage.tsx'
import { EditMovement } from './movements/EditMovement.tsx'
import { MovementsPage } from './movements/MovementsPage.tsx'
import { NewMovement } from './movements/NewMovement.tsx'
import { SearchPage } from './movements/SearchPage.tsx'
import { SeveralMovements } from './movements/SeveralMovements.tsx'
import { Navigation } from './navigation/Navigation.tsx'
import { Page } from './navigation/Page.tsx'
import { PeoplePage } from './people/PeoplePage.tsx'
import { PersonPage } from './people/PersonPage.tsx'
import { DollarsPage } from './plans/DollarsPage.tsx'
import { PlanPage } from './plans/PlanPage.tsx'
import { PlansPage } from './plans/PlansPage.tsx'
import { UpdateNotice } from './pwa/UpdateNotice.tsx'
import { EditRecurring } from './recurring/EditRecurring.tsx'
import { RecurringPage } from './recurring/RecurringPage.tsx'
import { SettingsPage } from './settings/SettingsPage.tsx'
import noticeStyles from './shared/Notice.module.css'
import { Notice } from './shared/Notice.tsx'
import { trackSync } from './shared/sync.ts'

// Pantallas vacías: cada una se reemplaza al programar sus casos de uso.
const pages = [
  {
    path: '/analisis',
    title: 'Análisis',
    text: 'Todavía no está lista. Acá vas a comparar tus gastos en el tiempo.',
  },
]

export function App() {
  const session = useSession()

  return (
    <>
      <div className={noticeStyles.stack}>
        <UpdateNotice />
        <Notice />
      </div>
      {/* Mientras se busca la sesión no se muestra nada: tarda un instante. */}
      {session === null && <SignIn />}
      {session && <Invited session={session} />}
    </>
  )
}

function Invited({ session }: { session: Session }) {
  const access = useAccess(session.email)

  if (access === 'checking') return null
  if (access !== 'invited') return <NoAccess reason={access} email={session.email} />
  return <Sections session={session} />
}

function Sections({ session }: { session: Session }) {
  // Pueden haber quedado cambios de la última vez que se usó sin conexión.
  useEffect(trackSync, [])

  return (
    <>
      <Navigation />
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
        <Route path="/" element={<MonthPage userId={session.userId} />} />
        <Route path="/cerrar" element={<ClosePage userId={session.userId} />} />
        <Route path="/control" element={<ControlPage userId={session.userId} />} />
        <Route path="/movimientos" element={<MovementsPage userId={session.userId} />} />
        <Route path="/movimientos/buscar" element={<SearchPage userId={session.userId} />} />
        <Route path="/movimientos/:id" element={<EditMovement userId={session.userId} />} />
        <Route path="/personas" element={<PeoplePage userId={session.userId} />} />
        <Route path="/personas/:id" element={<PersonPage userId={session.userId} />} />
        <Route path="/planes" element={<PlansPage userId={session.userId} />} />
        <Route path="/planes/dolares" element={<DollarsPage userId={session.userId} />} />
        <Route path="/planes/:id" element={<PlanPage userId={session.userId} />} />
        <Route path="/ajustes" element={<SettingsPage session={session} />} />
        <Route path="/ajustes/categorias" element={<CategoriesPage userId={session.userId} />} />
        <Route path="/ajustes/datos" element={<DataPage userId={session.userId} />} />
        <Route path="/ajustes/fijos" element={<RecurringPage userId={session.userId} />} />
        <Route path="/ajustes/fijos/nuevo" element={<EditRecurring userId={session.userId} />} />
        <Route path="/ajustes/fijos/:id" element={<EditRecurring userId={session.userId} />} />
        <Route path="/nuevo/varios" element={<SeveralMovements userId={session.userId} />} />
        <Route path="/nuevo" element={<NewMovement userId={session.userId} />} />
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
