const messages: Record<string, string | null> = {
  // La persona cerró la ventana: no es un error.
  'auth/popup-closed-by-user': null,
  'auth/cancelled-popup-request': null,
  'auth/popup-blocked':
    'El navegador bloqueó la ventana de Google. Permití las ventanas emergentes y probá de nuevo.',
  'auth/user-mismatch': 'Elegiste otra cuenta. Tiene que ser la misma que usás en Mango.',
  'auth/network-request-failed': 'No hay conexión. Conectate a internet y probá de nuevo.',
}

/** Qué decir cuando falla el ingreso, o `null` si no hace falta decir nada. */
export function signInError(error: unknown): string | null {
  const code = error instanceof Error && 'code' in error ? String(error.code) : ''
  const message = messages[code]
  return message === undefined ? 'No pudimos abrir tu cuenta. Probá de nuevo en un rato.' : message
}
