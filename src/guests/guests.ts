/** Alguien que puede entrar a Mango con su cuenta de Google. */
export type Guest = { email: string; isAdmin: boolean }

/** El mismo límite está en firestore.rules. */
export const MAX_EMAIL = 254

/** Los invitados se guardan en minúsculas, que es como los buscan las reglas. */
export const cleanEmail = (text: string) => text.trim().toLowerCase()

/** Qué impide invitar a un email ya limpio. */
export function findEmailProblem(guests: Guest[], email: string): string | undefined {
  if (!email) return 'Escribí un email'
  if (email.length > MAX_EMAIL || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email)) {
    return 'Escribí un email completo, por ejemplo ana@example.com'
  }
  return guests.some((guest) => guest.email === email) ? 'Ya tiene acceso' : undefined
}
