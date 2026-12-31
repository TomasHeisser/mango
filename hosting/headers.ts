/** Encabezados que recibe cada archivo publicado. `authDomain` es el dominio de ingreso de Firebase. */
export function securityHeaders(authDomain: string): Record<string, string> {
  // Todo lo que no figura acá queda bloqueado por el navegador.
  const policy = {
    'default-src': ["'none'"],
    // apis.google.com abre la ventana de ingreso de Google.
    'script-src': ["'self'", 'https://apis.google.com'],
    'style-src': ["'self'"],
    'img-src': ["'self'"],
    'font-src': ["'self'"],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'"],
    'connect-src': [
      "'self'",
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://firestore.googleapis.com',
      // El dólar blue y la inflación. Solo se leen: no se le manda nada.
      'https://api.argentinadatos.com',
    ],
    'frame-src': [`https://${authDomain}`],
    // Nadie puede mostrar Mango dentro de otra página para engañar a quien la usa.
    'frame-ancestors': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
  }

  return {
    'Content-Security-Policy': Object.entries(policy)
      .map(([name, sources]) => `${name} ${sources.join(' ')}`)
      .join('; '),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Aísla la app de otras ventanas, menos la de ingreso, que tiene que poder responder.
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  }
}

/** Los archivos de `assets` cambian de nombre con su contenido. Los demás se consultan siempre. */
export function cacheHeader(path: string): string {
  return path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
}
