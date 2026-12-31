import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { auth, clearLocalData } from '../firebase.ts'
import { clearLeftovers } from './leftovers.ts'

export type Session = { userId: string; email: string }

/** `undefined` mientras se averigua si hay una sesión guardada; `null` si no hay. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null>()

  useEffect(() => {
    let wasInside = false
    return onAuthStateChanged(auth, async (user) => {
      if (user) {
        wasInside = true
        setSession({ userId: user.uid, email: user.email ?? '' })
      } else if (wasInside) {
        // Corre en cada pestaña abierta: la última en cerrarse es la que logra borrar.
        await clearLocalData().catch(() => {})
        location.assign('/')
      } else {
        await clearLeftovers()
        // Mientras tanto se pudo haber entrado desde otra pestaña.
        if (!wasInside) setSession(null)
      }
    })
  }, [])

  return session
}

export async function enterWithGoogle() {
  const provider = new GoogleAuthProvider()
  // Deja elegir la cuenta siempre, aunque el navegador ya tenga una abierta.
  provider.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(auth, provider)
}

export function leave() {
  return signOut(auth)
}
