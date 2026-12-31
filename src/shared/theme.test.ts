// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import page from '../../index.html?raw'
import early from '../../public/theme.js?raw'

const metas = page.match(/<meta name="theme-color"[^>]*>/g)?.join('') ?? ''
const look = () => ({
  theme: document.documentElement.dataset.theme,
  bars: [...document.querySelectorAll('meta')].map(({ media }) => media),
})

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
  delete document.documentElement.dataset.theme
  document.head.innerHTML = metas
})

it('elige el modo antes de dibujar: su archivo es lo primero de la página, sin esperar al resto', () => {
  const body = new DOMParser().parseFromString(page, 'text/html').body
  expect(body.firstElementChild?.outerHTML).toBe('<script src="/theme.js"></script>')
})

it.each([null, 'light', 'dark', 'otro'])(
  'con «%s» guardado abre igual que la app',
  async (saved) => {
    if (saved) localStorage.setItem('mango:tema', saved)
    new Function(early)()
    const first = look()
    expect(first.theme).toBe(saved === 'light' || saved === 'dark' ? saved : undefined)
    expect(first.bars).toHaveLength(2)

    const { applyTheme } = await import('./theme.ts')
    applyTheme()
    expect(look()).toEqual(first)
  },
)
