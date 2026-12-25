import { doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase.ts'

/** `admin` puede lo mismo que `invited`, y además decide quién entra. */
export type Access = 'checking' | 'invited' | 'admin' | 'not-invited' | 'offline' | 'error'

type Invite = { exists: boolean; isAdmin: boolean; fromCache: boolean }

export function readAccess({ exists, isAdmin, fromCache }: Invite): Access {
  if (exists) return isAdmin ? 'admin' : 'invited'
  // Sin respuesta del servidor no se sabe si falta la invitación o la conexión.
  return fromCache ? 'offline' : 'not-invited'
}

/**
 * Sigue la invitación en vivo: si se quita, la app se cierra sola.
 * Es solo para mostrar la pantalla correcta. Los datos los protegen las reglas del servidor.
 */
export function useAccess(email: string): Access {
  const [access, setAccess] = useState<Access>('checking')

  useEffect(() => {
    return onSnapshot(
      doc(db, 'invites', email.toLowerCase()),
      // Avisa también cuando solo cambia el origen, del dispositivo al servidor.
      { includeMetadataChanges: true },
      (invite) =>
        setAccess(
          readAccess({
            exists: invite.exists(),
            isAdmin: invite.get('role') === 'admin',
            fromCache: invite.metadata.fromCache,
          }),
        ),
      () => setAccess('error'),
    )
  }, [email])

  return access
}
