import { deleteUser, GoogleAuthProvider, reauthenticateWithPopup, signOut } from 'firebase/auth'
import { deleteEverything } from '../data/store.ts'
import { auth } from '../firebase.ts'
import { isSynced } from '../shared/sync.ts'

const FAREWELL_KEY = 'mango-despedida'
type Farewell = 'complete' | 'partial'

let isDeleting = false

/** Mientras se borra, la app se queda sin acceso: no hay que explicarlo como un problema. */
export const isDeletingAccount = () => isDeleting

/** Cómo terminó el borrado, para contarlo después de volver al ingreso. */
export const readFarewell = () => sessionStorage.getItem(FAREWELL_KEY) as Farewell | null
export const forgetFarewell = () => sessionStorage.removeItem(FAREWELL_KEY)

/** Pide entrar otra vez con la misma cuenta. Protege un dispositivo que quedó desbloqueado. */
export async function confirmIdentity(email: string) {
  if (!auth.currentUser) throw new Error('No hay una sesión')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ login_hint: email })
  await reauthenticateWithPopup(auth.currentUser, provider)
}

/**
 * Borra los datos, el acceso y la cuenta, en ese orden: sin acceso ya no se podrían borrar los
 * datos. Al terminar se cierra la sesión, y eso borra también la copia del dispositivo.
 */
export async function deleteAccount(userId: string, email: string) {
  // Sin conexión, el borrado quedaría esperando sin avisar.
  if (!(await isSynced())) throw new Error('Sin conexión')
  isDeleting = true
  try {
    await deleteEverything(userId, email)
  } catch (error) {
    isDeleting = false
    throw error
  }
  // Se anota antes, porque al borrar la cuenta la página se recarga.
  sessionStorage.setItem(FAREWELL_KEY, 'complete')
  try {
    if (auth.currentUser) await deleteUser(auth.currentUser)
  } catch {
    // Los datos ya no están. Solo queda el email en la lista de cuentas de Firebase.
    sessionStorage.setItem(FAREWELL_KEY, 'partial')
    await signOut(auth)
  }
}
