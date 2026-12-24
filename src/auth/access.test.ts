import { expect, it, vi } from 'vitest'
import { readAccess } from './access.ts'

vi.mock('../firebase.ts', () => ({ db: {} }))

it('deja entrar con la invitación guardada en el dispositivo, aunque no haya conexión', () => {
  expect(readAccess({ exists: true, fromCache: true })).toBe('invited')
  expect(readAccess({ exists: true, fromCache: false })).toBe('invited')
})

it('solo dice que falta la invitación si lo confirmó el servidor', () => {
  expect(readAccess({ exists: false, fromCache: false })).toBe('not-invited')
  expect(readAccess({ exists: false, fromCache: true })).toBe('offline')
})
