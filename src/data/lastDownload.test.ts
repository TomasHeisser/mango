// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { forgetDownload, rememberDownload, remindDownload } from './lastDownload.ts'

const suggestion = 'Conviene descargar una copia por mes y guardarla fuera de Mango.'

beforeEach(() => localStorage.clear())

it('sugiere descargar una copia, y otra a los 30 días', () => {
  expect(remindDownload('ana')).toBe(suggestion)
  rememberDownload('ana', '2027-01-05')
  expect(remindDownload('ana', '2027-02-04')).toMatch(/^Última copia .*: 5 ene 2027\.$/)
  expect(remindDownload('ana', '2027-02-05')).toMatch(
    /5 ene 2027\. Conviene descargar una nueva\.$/,
  )
})

it('no mezcla cuentas, se olvida al salir y tolera algo dañado', () => {
  rememberDownload('ana', '2027-01-05')
  expect(remindDownload('beto', '2027-01-06')).toBe(suggestion)
  forgetDownload()
  expect(remindDownload('ana', '2027-01-06')).toBe(suggestion)
  localStorage.setItem('mango-copia', '{')
  expect(remindDownload('ana')).toBe(suggestion)
})
