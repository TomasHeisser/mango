import { expect, it } from 'vitest'
import { signInError } from './signInError.ts'

const failure = (code: string) => Object.assign(new Error('detalle técnico'), { code })

it('no dice nada si la persona cerró la ventana', () => {
  expect(signInError(failure('auth/popup-closed-by-user'))).toBeNull()
})

it('explica cómo seguir si el navegador bloqueó la ventana o no hay conexión', () => {
  expect(signInError(failure('auth/popup-blocked'))).toContain('ventanas emergentes')
  expect(signInError(failure('auth/network-request-failed'))).toContain('internet')
})

it('no muestra detalles técnicos ante un error inesperado', () => {
  for (const error of [failure('auth/internal-error'), new Error('detalle técnico'), 'texto']) {
    expect(signInError(error)).toBe('No pudimos abrir tu cuenta. Probá de nuevo en un rato.')
  }
})
