import { expect, it, vi } from 'vitest'
import { readAccess } from './access.ts'

vi.mock('../firebase.ts', () => ({ db: {} }))

it('deja entrar con la invitación guardada en el dispositivo, aunque no haya conexión', () => {
  expect(readAccess({ exists: true, isAdmin: false, fromCache: true })).toBe('invited')
  expect(readAccess({ exists: true, isAdmin: false, fromCache: false })).toBe('invited')
})

it('reconoce a quien administra', () => {
  expect(readAccess({ exists: true, isAdmin: true, fromCache: true })).toBe('admin')
})

it('solo dice que falta la invitación si lo confirmó el servidor', () => {
  expect(readAccess({ exists: false, isAdmin: false, fromCache: false })).toBe('not-invited')
  expect(readAccess({ exists: false, isAdmin: false, fromCache: true })).toBe('offline')
})
