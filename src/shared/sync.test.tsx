// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { waitForPendingWrites } from 'firebase/firestore'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Page } from '../navigation/Page.tsx'
import { trackSync } from './sync.ts'

vi.mock('../firebase.ts', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({ waitForPendingWrites: vi.fn() }))

let answers: (() => void)[] = []

beforeEach(() => {
  vi.useFakeTimers()
  answers = []
  vi.mocked(waitForPendingWrites).mockImplementation(
    () => new Promise((resolve) => answers.push(resolve)),
  )
  render(
    <MemoryRouter>
      <Page title="Mes">Contenido</Page>
    </MemoryRouter>,
  )
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const answer = (index: number) => act(async () => answers[index]?.())
const notice = () => screen.queryByText(/Hay cambios sin sincronizar/)

it('con conexión no avisa nada: la respuesta llega enseguida', async () => {
  trackSync()
  await wait(200)
  await answer(0)
  await wait(5000)
  expect(notice()).toBeNull()
})

it('avisa si la respuesta tarda, hasta que llega la del último cambio', async () => {
  trackSync()
  await wait(1500)
  expect(notice()).not.toBeNull()

  trackSync()
  await answer(0)
  expect(notice()).not.toBeNull()

  await answer(1)
  expect(notice()).toBeNull()
})
