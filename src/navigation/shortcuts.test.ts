// @vitest-environment jsdom
import type { Location } from 'react-router'
import { expect, it } from 'vitest'
import { startNew } from './shortcuts.ts'

const from = (pathname: string, search = '') =>
  startNew({ pathname, search, state: null } as Location)

it('en Personas anota una deuda, con la persona que se está mirando', () => {
  expect(from('/movimientos')).toEqual({ isDebt: false, state: { cameFromApp: true } })
  expect(from('/personas').state).toMatchObject({ debt: { personId: '' } })
  expect(from('/personas/ana').state).toMatchObject({ debt: { personId: 'ana' } })
})

it('con dos personas a la vista no elige a ninguna', () => {
  expect(from('/personas/ana', '?ver=juntos').state).toMatchObject({
    debt: { personId: '', isTogether: true },
  })
})
