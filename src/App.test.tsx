// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { useAccess } from './auth/access.ts'
import { isDeletingAccount, readFarewell } from './auth/account.ts'
import { enterWithGoogle, leave, useSession } from './auth/session.ts'
import { useFirstUse } from './start/useFirstUse.ts'

vi.mock('./auth/session.ts', () => ({
  useSession: vi.fn(() => ({ userId: 'ana', email: 'persona@example.com' })),
  enterWithGoogle: vi.fn(),
  leave: vi.fn(),
}))

vi.mock('./auth/account.ts', () => ({
  isDeletingAccount: vi.fn(() => false),
  readFarewell: vi.fn(() => null),
  forgetFarewell: () => {},
}))
vi.mock('./auth/leftovers.ts', () => ({ hasLeftovers: () => false }))
vi.mock('./shared/sync.ts', () => ({
  isSynced: () => Promise.resolve(true),
  trackSync: () => {},
}))
vi.mock('./auth/access.ts', () => ({ useAccess: vi.fn(() => 'invited') }))
vi.mock('./categories/store.ts', () => ({ watchCategories: () => () => {} }))
vi.mock('./control/store.ts', () => ({
  watchCheck: () => () => {},
  watchMatched: () => () => {},
  watchClosings: () => () => {},
}))
vi.mock('./people/store.ts', () => ({ watchDebts: () => () => {}, watchPeople: () => () => {} }))
vi.mock('./analysis/store.ts', () => ({ watchSalary: () => () => {} }))
vi.mock('./plans/store.ts', () => ({ watchDollars: () => () => {}, watchPlans: () => () => {} }))
vi.mock('./start/useFirstUse.ts', () => ({ useFirstUse: vi.fn(() => [false, () => {}]) }))
vi.mock('./guests/store.ts', () => ({ watchGuests: () => () => {} }))
vi.mock('./tags/store.ts', () => ({ watchTags: () => () => {} }))
vi.mock('./data/changes.ts', () => ({ applyChanges: vi.fn() }))
vi.mock('./data/store.ts', () => ({}))
vi.mock('./recurring/store.ts', () => ({ watchRecurring: () => () => {} }))
vi.mock('./movements/store.ts', () => ({
  addMovement: vi.fn(),
  countUses: () => Promise.resolve(new Map()),
  readHistory: () => Promise.resolve([]),
  downloadHistory: () => Promise.resolve(false),
  watchAll: () => () => {},
  watchDollarMovements: () => () => {},
  watchMonth: () => () => {},
  watchPayments: () => () => {},
  watchSince: () => () => {},
  watchTagged: () => () => {},
  watchUnpaidCredit: () => () => {},
}))

// El tamaño de un teléfono. La computadora se prueba en Panes.
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener: () => {},
  removeEventListener: () => {},
}))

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

describe('ingreso', () => {
  it('sin sesión solo muestra el ingreso, en cualquier dirección', async () => {
    vi.mocked(useSession).mockReturnValueOnce(null)
    render(
      <MemoryRouter initialEntries={['/movimientos']}>
        <App />
      </MemoryRouter>,
    )
    expect(heading()).toBe('Mango')
    expect(screen.queryByRole('navigation')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Entrar con Google' }))
    expect(enterWithGoogle).toHaveBeenCalledOnce()
  })

  it('no muestra nada mientras busca la sesión', () => {
    vi.mocked(useSession).mockReturnValueOnce(undefined)
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('main')).toBeNull()
  })

  it.each([
    ['not-invited', 'Todavía no tenés acceso'],
    ['offline', 'Necesitamos conexión'],
    ['error', 'No pudimos comprobar tu acceso'],
  ] as const)('con acceso "%s" explica qué pasa y permite salir', async (access, title) => {
    vi.mocked(leave).mockClear()
    vi.mocked(useAccess).mockReturnValueOnce(access)
    render(
      <MemoryRouter initialEntries={['/movimientos']}>
        <App />
      </MemoryRouter>,
    )
    expect(heading()).toBe(title)
    expect(screen.queryByRole('navigation')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }))
    expect(leave).toHaveBeenCalledOnce()
  })

  it('muestra la cuenta en Ajustes y permite salir', async () => {
    vi.mocked(leave).mockClear()
    renderAt('/ajustes')
    expect(screen.getByText('persona@example.com')).toBeDefined()
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }))
    expect(leave).toHaveBeenCalledOnce()
  })
})

it('desde Ajustes se llega a los fijos', async () => {
  renderAt('/ajustes')
  await userEvent.click(screen.getByRole('link', { name: /^Fijos/ }))
  expect(heading()).toBe('Fijos')
})

describe('pantallas internas', () => {
  it.each([
    ['/movimientos/buscar', 'Movimientos', 'Movimientos'],
    ['/nuevo/varios', 'Nuevo movimiento', 'Nuevo movimiento'],
    ['/ajustes/fijos', 'Ajustes', 'Ajustes'],
    ['/ajustes/categorias', 'Ajustes', 'Ajustes'],
    ['/ajustes/etiquetas', 'Ajustes', 'Ajustes'],
    ['/ajustes/fijos/nuevo', 'Ajustes', 'Fijos'],
  ])('%s marca %s en el menú y permite volver', async (path, section, parent) => {
    const nav = renderAt(path)
    expect(nav.getAllByRole('link', { current: 'page' }).map((a) => a.textContent)).toEqual([
      section,
    ])
    await userEvent.click(screen.getByRole('link', { name: 'Volver' }))
    expect(heading()).toBe(parent)
  })

  it('Volver regresa a la pantalla anterior, con el mes que se estaba viendo', async () => {
    renderAt('/movimientos?mes=2026-03')
    await userEvent.click(screen.getByRole('link', { name: /Buscar/ }))
    await userEvent.click(screen.getByRole('link', { name: 'Volver' }))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Marzo 2026')
  })
})

describe('Volver a donde se estaba', () => {
  const back = () => screen.queryByRole('link', { name: 'Volver' })

  it('desde el botón + regresa a la sección anterior', async () => {
    const nav = renderAt('/personas')
    expect(back()).toBeNull()
    // Ahí lo que se anota es una deuda.
    await userEvent.click(nav.getByRole('link', { name: 'Nueva deuda' }))
    // Tocarlo de nuevo no cambia a dónde se vuelve.
    await userEvent.click(nav.getByRole('link', { name: 'Nuevo movimiento' }))
    await userEvent.click(screen.getByRole('link', { name: 'Cerrar' }))
    expect(heading()).toBe('Personas')
  })

  it('una sección lo muestra si se llegó desde otra pantalla, y no desde la barra', async () => {
    const nav = renderAt('/')
    // En la computadora está oculto: ahí Ajustes va en el menú.
    await userEvent.click(screen.getByLabelText('Abrir ajustes'))
    expect(back()).not.toBeNull()
    await userEvent.click(nav.getByRole('link', { name: 'Personas' }))
    expect(back()).toBeNull()
  })

  it('cambiar de mes no lo aleja', async () => {
    render(
      <MemoryRouter
        initialEntries={['/analisis', { pathname: '/', state: { cameFromApp: true } }]}
        initialIndex={1}
      >
        <App />
      </MemoryRouter>,
    )
    const [previous] = screen.getAllByRole('link', { name: /^Ir a / })
    await userEvent.click(previous as HTMLElement)
    await userEvent.click(screen.getByRole('link', { name: 'Volver' }))
    expect(heading()).toBe('Análisis')
  })
})

describe('navegación principal', () => {
  it('al cambiar de sección lleva el foco al título', async () => {
    const nav = renderAt('/')
    await userEvent.click(nav.getByRole('link', { name: 'Personas' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
  })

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
    // El foco quedó en el título: se empieza desde el principio, como al abrir la app.
    screen.getByRole('heading', { level: 1 }).blur()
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

describe('el mes elegido', () => {
  const shown = () => screen.getAllByRole('heading', { level: 2 })[0]?.textContent

  it('sigue al pasar por las otras secciones', async () => {
    const nav = renderAt('/?mes=2026-03')
    const visit = (name: string) => userEvent.click(nav.getByRole('link', { name }))
    for (const name of ['Movimientos', 'Análisis', 'Mes']) {
      await visit(name)
      expect(heading()).toBe(name)
      expect(shown()).toBe('Marzo 2026')
    }

    // Personas no es de ningún mes.
    await visit('Personas')
    await visit('Movimientos')
    expect(shown()).toBe('Marzo 2026')
  })

  it('es el último que se miró, también si se cambió en Análisis', async () => {
    const nav = renderAt('/?mes=2026-03')
    await userEvent.click(nav.getByRole('link', { name: 'Análisis' }))
    await userEvent.click(screen.getByRole('link', { name: 'Ir a Abril de 2026' }))
    await userEvent.click(nav.getByRole('link', { name: 'Mes' }))
    expect(shown()).toBe('Abril 2026')
    await userEvent.click(screen.getByRole('link', { name: 'Ir a Mayo de 2026' }))
    await userEvent.click(nav.getByRole('link', { name: 'Análisis' }))
    expect(shown()).toBe('Mayo 2026')
  })

  it('sigue al pasar por las vistas de Análisis', async () => {
    const nav = renderAt('/analisis?mes=2026-03')
    await userEvent.click(screen.getByRole('link', { name: 'Evolución' }))
    await userEvent.click(screen.getByRole('link', { name: 'Año' }))
    await userEvent.click(nav.getByRole('link', { name: 'Movimientos' }))
    expect(shown()).toBe('Marzo 2026')
    await userEvent.click(nav.getByRole('link', { name: 'Análisis' }))
    await userEvent.click(screen.getByRole('link', { name: 'Meses' }))
    expect(shown()).toBe('Marzo 2026')
  })

  it('tocar la sección donde ya se está vuelve al actual, en todas', async () => {
    renderAt('/')
    const now = shown()
    cleanup()
    const nav = renderAt('/movimientos?mes=2026-03')
    await userEvent.click(nav.getByRole('link', { name: 'Movimientos' }))
    expect(shown()).toBe(now)
    await userEvent.click(nav.getByRole('link', { name: 'Mes' }))
    expect(shown()).toBe(now)
    await userEvent.click(nav.getByRole('link', { name: 'Análisis' }))
    expect(shown()).toBe(now)
  })
})

it('quien entra por primera vez empieza por la bienvenida, en cualquier dirección', () => {
  vi.mocked(useFirstUse).mockReturnValueOnce([true, () => {}])
  render(
    <MemoryRouter initialEntries={['/analisis']}>
      <App />
    </MemoryRouter>,
  )
  expect(heading()).toBe('Te damos la bienvenida a Mango')
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('los invitados los ve solo quien administra', () => {
  renderAt('/ajustes')
  expect(screen.queryByRole('link', { name: /Invitados/ })).toBeNull()
  cleanup()
  renderAt('/ajustes/invitados')
  expect(heading()).toBe('No encontramos esta página')
  cleanup()

  vi.mocked(useAccess).mockReturnValue('admin')
  renderAt('/ajustes')
  expect(screen.getByRole('link', { name: /Invitados/ })).toBeDefined()
  cleanup()
  renderAt('/ajustes/invitados')
  expect(heading()).toBe('Invitados')
  vi.mocked(useAccess).mockReturnValue('invited')
})

it('al eliminar la cuenta no dice que falta el acceso, y al terminar lo confirma', () => {
  const show = () =>
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )
  vi.mocked(isDeletingAccount).mockReturnValueOnce(true)
  vi.mocked(useAccess).mockReturnValueOnce('not-invited')
  show()
  expect(screen.getByText('Eliminando tu cuenta…')).toBeDefined()
  expect(screen.queryByText('Todavía no tenés acceso')).toBeNull()
  cleanup()

  vi.mocked(useSession).mockReturnValueOnce(null)
  vi.mocked(readFarewell).mockReturnValueOnce('complete')
  show()
  expect(screen.getByText('Se borraron tus datos y tu acceso.')).toBeDefined()
  expect(screen.getByRole('button', { name: 'Entrar con Google' })).toBeDefined()
})

describe('si los datos tardan', () => {
  // Que no cuente como la misma espera de la prueba anterior.
  beforeAll(() => new Promise((resolve) => setTimeout(resolve, 150)))
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
  })
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

  it.each([
    '/',
    '/cerrar',
    '/diferencia',
    '/movimientos',
    '/movimientos/pizza',
    '/movimientos/buscar',
    '/personas',
    '/personas/ana',
    '/analisis',
    '/analisis?vista=evolucion',
    '/analisis?vista=anual',
    '/planes',
    '/planes/moto',
    '/planes/dolares',
    '/ajustes/categorias',
    '/ajustes/datos',
    '/ajustes/etiquetas',
    '/ajustes/etiquetas/viaje',
    '/ajustes/fijos',
    '/ajustes/fijos/nuevo',
    '/ajustes/fijos/internet',
    '/ajustes/saldo-inicial',
    '/nuevo',
    '/nuevo/varios',
  ])('%s lo dice después de un segundo', async (path) => {
    renderAt(path)
    await wait(900)
    expect(screen.queryByText('Cargando…')).toBeNull()
    await wait(100)
    expect(screen.getByText('Cargando…')).toBeDefined()
  })

  it('también antes de saber quién es, y cuenta como una sola espera', async () => {
    vi.mocked(useSession).mockReturnValue(undefined)
    const app = () => (
      <MemoryRouter>
        <App />
      </MemoryRouter>
    )
    const { rerender } = render(app())
    await wait(600)
    vi.mocked(useSession).mockReturnValue({ userId: 'ana', email: 'persona@example.com' })
    vi.mocked(useAccess).mockReturnValueOnce('checking')
    rerender(app())
    await wait(400)
    expect(screen.getByText('Cargando…')).toBeDefined()
  })
})
