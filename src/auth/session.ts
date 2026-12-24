import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { auth } from '../firebase.ts'

export type Session = { email: string }

/** `undefined` mientras se averigua si hay una sesión guardada; `null` si no hay. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null>()

  useEffect(
    () => onAuthStateChanged(auth, (user) => setSession(user && { email: user.email ?? '' })),
    [],
  )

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
