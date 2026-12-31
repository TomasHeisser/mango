import { useEffect } from 'react'
import { Link, Route } from 'react-router'
import { AnalysisPage } from './analysis/AnalysisPage.tsx'
import { useAccess } from './auth/access.ts'
import { DeleteAccountPage } from './auth/DeleteAccountPage.tsx'
import { NoAccess } from './auth/NoAccess.tsx'
import { SignIn } from './auth/SignIn.tsx'
import { type Session, useSession } from './auth/session.ts'
import { CategoriesPage } from './categories/CategoriesPage.tsx'
import { ClosePage } from './control/ClosePage.tsx'
import { CluesPage } from './control/CluesPage.tsx'
import { StartPage } from './control/StartPage.tsx'
import { DataPage } from './data/DataPage.tsx'
import { GuestsPage } from './guests/GuestsPage.tsx'
import { MonthPage } from './month/MonthPage.tsx'
import { EditMovement } from './movements/EditMovement.tsx'
import { MovementsPage } from './movements/MovementsPage.tsx'
import { NewMovement } from './movements/NewMovement.tsx'
import { SearchPage } from './movements/SearchPage.tsx'
import { SeveralMovements } from './movements/SeveralMovements.tsx'
import { Navigation } from './navigation/Navigation.tsx'
import { Page } from './navigation/Page.tsx'
import { Panes } from './navigation/Panes.tsx'
import { useShortcuts } from './navigation/shortcuts.ts'
import { PeoplePage } from './people/PeoplePage.tsx'
import { PersonPage } from './people/PersonPage.tsx'
import { DollarsPage } from './plans/DollarsPage.tsx'
import { PlanPage } from './plans/PlanPage.tsx'
import { PlansPage } from './plans/PlansPage.tsx'
import { UpdateNotice } from './pwa/UpdateNotice.tsx'
import { EditRecurring } from './recurring/EditRecurring.tsx'
import { RecurringPage } from './recurring/RecurringPage.tsx'
import { SettingsPage } from './settings/SettingsPage.tsx'
import { trackKeyboard } from './shared/keyboard.ts'
import { Loading } from './shared/Loading.tsx'
import noticeStyles from './shared/Notice.module.css'
import { Notice } from './shared/Notice.tsx'
import { keepStorage } from './shared/storage.ts'
import { trackSync } from './shared/sync.ts'
import { FirstUse } from './start/FirstUse.tsx'
import { useFirstUse } from './start/useFirstUse.ts'
import { TagPage } from './tags/TagPage.tsx'
import { TagsPage } from './tags/TagsPage.tsx'

export function App() {
  const session = useSession()

  return (
    <>
      <div className={noticeStyles.stack}>
        <UpdateNotice />
        <Notice />
      </div>
      {session === undefined && <Loading isWhole />}
      {session === null && <SignIn />}
      {session && <Invited session={session} />}
    </>
  )
}

function Invited({ session }: { session: Session }) {
  const access = useAccess(session.email)

  if (access === 'checking') return <Loading isWhole />
  if (access !== 'invited' && access !== 'admin') {
    return <NoAccess reason={access} email={session.email} />
  }
  return <Sections session={session} isAdmin={access === 'admin'} />
}

function Sections({ session, isAdmin }: { session: Session; isAdmin: boolean }) {
  const [isNew, finishFirstUse] = useFirstUse(session.userId)
  // Pueden haber quedado cambios de la última vez que se usó sin conexión.
  useEffect(trackSync, [])
  useEffect(keepStorage, [])
  useEffect(trackKeyboard, [])
  useShortcuts()

  if (isNew === undefined) return <Loading isWhole />
  if (isNew) return <FirstUse userId={session.userId} onFinish={finishFirstUse} />

  return (
    <>
      <Navigation />
      <Panes>
        <Route path="/" element={<MonthPage userId={session.userId} />} />
        <Route path="/cerrar" element={<ClosePage userId={session.userId} />} />
        <Route path="/diferencia" element={<CluesPage userId={session.userId} />} />
        <Route path="/movimientos" element={<MovementsPage userId={session.userId} />} />
        <Route path="/movimientos/buscar" element={<SearchPage userId={session.userId} />} />
        <Route path="/movimientos/:id" element={<EditMovement userId={session.userId} />} />
        <Route path="/personas" element={<PeoplePage userId={session.userId} />} />
        <Route path="/personas/:id" element={<PersonPage userId={session.userId} />} />
        <Route path="/analisis" element={<AnalysisPage userId={session.userId} />} />
        <Route path="/planes" element={<PlansPage userId={session.userId} />} />
        <Route path="/planes/dolares" element={<DollarsPage userId={session.userId} />} />
        <Route path="/planes/:id" element={<PlanPage userId={session.userId} />} />
        <Route path="/ajustes" element={<SettingsPage session={session} isAdmin={isAdmin} />} />
        <Route path="/ajustes/categorias" element={<CategoriesPage userId={session.userId} />} />
        <Route path="/ajustes/datos" element={<DataPage userId={session.userId} />} />
        <Route
          path="/ajustes/eliminar-cuenta"
          element={<DeleteAccountPage session={session} isAdmin={isAdmin} />}
        />
        <Route path="/ajustes/etiquetas" element={<TagsPage userId={session.userId} />} />
        <Route path="/ajustes/etiquetas/:id" element={<TagPage userId={session.userId} />} />
        <Route path="/ajustes/saldo-inicial" element={<StartPage userId={session.userId} />} />
        <Route path="/ajustes/fijos" element={<RecurringPage userId={session.userId} />} />
        <Route path="/ajustes/fijos/nuevo" element={<EditRecurring userId={session.userId} />} />
        <Route path="/ajustes/fijos/:id" element={<EditRecurring userId={session.userId} />} />
        {isAdmin && <Route path="/ajustes/invitados" element={<GuestsPage />} />}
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
      </Panes>
    </>
  )
}
