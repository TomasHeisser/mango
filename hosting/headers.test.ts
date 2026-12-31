import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { cacheHeader, securityHeaders } from './headers.ts'

const policy = securityHeaders('mango.example.com')['Content-Security-Policy'] ?? ''

it('no permite código escrito en la página ni armado a partir de texto', () => {
  expect(policy).toContain("default-src 'none'")
  expect(policy).not.toMatch(/unsafe-|data:|\*/)
})

it('solo permite el dominio de ingreso de este proyecto', () => {
  expect(policy).toContain('frame-src https://mango.example.com;')
})

it('la letra sale solo de Mango, y se publica con su licencia', () => {
  expect(policy).toContain("font-src 'self';")
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  // Si la página adelanta un archivo que ya no existe, la letra llegaría tarde o no llegaría.
  const preloaded = read('../index.html').match(/rel="preload" href="\/([^"]+\.woff2)"/)?.[1]
  expect(preloaded).toBeDefined()
  expect(existsSync(new URL(`../${preloaded}`, import.meta.url))).toBe(true)
  expect(read('../public/figtree-licencia.txt')).toContain('SIL Open Font License')
})

it('index.html no tiene código ni estilos que la política bloquearía', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  expect(html).not.toMatch(/<style|\sstyle=|\son\w+=|<script(?![^>]*\ssrc=)/)
})

it('siempre consulta si hay una versión nueva', () => {
  expect(cacheHeader('/sw.js')).toBe('no-cache')
  expect(cacheHeader('/index.html')).toBe('no-cache')
  expect(cacheHeader('/assets/index-abc.js')).toContain('immutable')
})
