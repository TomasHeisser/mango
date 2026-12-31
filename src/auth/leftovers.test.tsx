// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearUnusedData } from '../firebase.ts'
import { clearLeftovers } from './leftovers.ts'
import { SignIn } from './SignIn.tsx'

vi.mock('../firebase.ts', () => ({ LOCAL_COPY: 'copia', clearUnusedData: vi.fn(async () => {}) }))
vi.mock('./session.ts', () => ({ enterWithGoogle: vi.fn() }))

const later = (run: () => void) => queueMicrotask(run)
const abort = vi.fn()
const close = vi.fn()

/** Simula la copia de Firestore: con cuántos cambios sin enviar, o cómo no se la puede leer. */
function stubCopy(found: number | 'no existe' | 'otra forma' | 'no abre' | 'no contesta') {
  const count = () => {
    const request = { result: found, onsuccess: () => {} }
    later(() => request.onsuccess())
    return request
  }
  const transaction = () => {
    if (found === 'otra forma') throw new Error('NotFoundError')
    return { objectStore: () => ({ count }) }
  }
  const open = () => {
    const request = {
      result: { transaction, close },
      transaction: { abort },
      error: new Error('UnknownError'),
      onupgradeneeded: () => {},
      onsuccess: () => {},
      onerror: () => {},
    }
    later(() => {
      if (found === 'no contesta') return
      if (found === 'no existe') request.onupgradeneeded()
      if (found === 'no existe' || found === 'no abre') request.onerror()
      else request.onsuccess()
    })
    return request
  }
  vi.stubGlobal('indexedDB', { open })
}

const warning = () => screen.queryByText(/puede haber cambios sin sincronizar/)

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function openWithoutSession() {
  const clearing = clearLeftovers()
  await vi.advanceTimersByTimeAsync(2000)
  await clearing
  render(<SignIn />)
}

it('borra lo que quedó si el servidor ya tenía todo', async () => {
  stubCopy(0)
  await openWithoutSession()
  expect(close).toHaveBeenCalledBefore(vi.mocked(clearUnusedData))
  expect(clearUnusedData).toHaveBeenCalledOnce()
  expect(warning()).toBeNull()
})

it('en un dispositivo nuevo no deja una copia vacía ni avisa nada', async () => {
  stubCopy('no existe')
  await openWithoutSession()
  expect(abort).toHaveBeenCalledOnce()
  expect(warning()).toBeNull()
})

it.each([1, 'otra forma', 'no abre', 'no contesta'] as const)(
  'conserva todo y avisa si hay cambios sin enviar o no se puede saber: %s',
  async (found) => {
    stubCopy(found)
    await openWithoutSession()
    expect(clearUnusedData).not.toHaveBeenCalled()
    expect(warning()).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Entrar con Google' })).toBeDefined()
  },
)

it('si no se pudo borrar, también avisa', async () => {
  stubCopy(0)
  vi.mocked(clearUnusedData).mockRejectedValueOnce(new Error('sin permiso'))
  await openWithoutSession()
  expect(warning()).not.toBeNull()
})
