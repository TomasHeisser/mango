// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App.tsx'

afterEach(cleanup)

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return within(screen.getByRole('navigation', { name: 'Principal' }))
}

const heading = () => screen.getByRole('heading', { level: 1 }).textContent

describe('navegación principal', () => {
  it('empieza en el mes', () => {
    renderAt('/')
    expect(heading()).toBe('Mes')
  })

  it.each(['Mes', 'Movimientos', 'Personas', 'Análisis', 'Ajustes', 'Nuevo movimiento'])(
    'abre %s y la marca como sección actual',
    async (name) => {
      const nav = renderAt('/ruta-inexistente')
      await userEvent.click(nav.getByRole('link', { name }))

      expect(heading()).toBe(name)
      expect(document.title).toBe(`${name} · Mango`)
      expect(nav.getAllByRole('link', { current: 'page' }).map((a) => a.textContent)).toEqual([
        name,
      ])
    },
  )

  it('se puede recorrer con el teclado', async () => {
    renderAt('/')
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    expect(heading()).toBe('Nuevo movimiento')
  })

  it('avisa si la dirección no existe y permite volver', async () => {
    renderAt('/ruta-inexistente')
    await userEvent.click(screen.getByRole('link', { name: 'Volver al mes' }))
    expect(heading()).toBe('Mes')
  })
})
