// @vitest-environment jsdom

import { expect, it } from 'vitest'
import { toSerial } from '../shared/serial.ts'
import { readWorkbook, toDay } from './read.ts'

// Una planilla inventada y comprimida, con dos hojas, textos compartidos, una fórmula y un error.
const example = Uint8Array.from(
  atob(
    [
      'UEsDBBQAAAAIAJummF17JKTgowAAABEBAAAPAAAAeGwvd29ya2Jvb2sueG1sjZBLDoIwEIav0vQADnShCQE2ioYNnq',
      'HCYBvoI50aPb4IkuDO1by+fH8y+dOF4ebcwF5mtFRwFaPPAKhVaCTtnEc7XXoXjIzTGO5APqDsSCFGM4JIkj0YqS1f',
      'DFn4x+H6Xrd4cu3DoI2LJOAoo3aWlPbEy3xOoG9lVhoseNVU4sDZvKq7gqechUxPTai7lMMvfLw25/qyocWGFh8a1g',
      'xY31C+AVBLAwQUAAAACACbpphdpY/kx4AAAADYAAAAGgAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzbY9NCoMw',
      'EIWvEuYAjmbRRTHu3ZZeIOjUiPljJqDHbyiU2tLV4/H4Pnj9jbwta4ri1izqCD6KAVdKviLK5ChYaVKmWJdH4mBLrb',
      'xgttNmF0LdthfkswOG/uxU42yAx7kDdbe8UDGwJ97EERXBV3RNlQP+5/SHw8PjL6vfLH4dGZ5QSwMEFAAAAAgAm6aY',
      'XVLrc/WBAAAAnQAAABQAAAB4bC9zaGFyZWRTdHJpbmdzLnhtbD2OMQ7CMAxFrxJ1YMQVAwOESAiBGLmC1bqkUp1Gtg',
      'euxMApejESQAx/+O/pS9+rmnvwlPTQRLO8A9AuEqOu50ypmGEWRitV7qBZCHuNRMYTbNp2C4xjaoLXMXgLl/PpevRg',
      'wUMFNVL5DRP2JMsL3dfKT6yQ8951OCzPv/hMofwKb1BLAwQUAAAACACbpphdhj1g1LUAAABJAQAAGAAAAHhsL3dvcm',
      'tzaGVldHMvc2hlZXQxLnhtbF2Q0QqDIBSGXyXc5aCT2SKGCY52u3eQZmssK1Rqjz+zIdWF4Dn/9/+cc+g86I9ppbTR',
      'V3W9KVFr7XgFMHUrlTDxMMreKc2glbCu1C8wo5bi6U2qgzRJclDi3SNGfa8SVjCqhznSJcKuWy8fjlFkS2RcPbGEws',
      'Qo1O45LsAkwMRjWU6KIqBeuZFNDN5r1erCKcniy17i/O+z2jENqwiFZoFLfD6k3FdS+qzTA/hhVtgsCeF67AdQSwME',
      'FAAAAAgAm6aYXbEFEFeGAAAAswAAABgAAAB4bC93b3Jrc2hlZXRzL3NoZWV0Mi54bWxNjksOwjAMRK9S5QC4ZcECOV',
      'kgbsAJotSQiPzkWCrHx+0CsbA186wZGbfG7xGJZPqUXIc1UaRfAUaIVPw4tU5VL8/GxYtafsHoTH49QiXDeZ4vUHyq',
      'xuHB7l68Q27bxNYsSsMubouZxJpUc6r0EFaehkNxK1XhhiAOYScQdDSt+68Ofn+6L1BLAQIUAxQAAAAIAJummF17JK',
      'TgowAAABEBAAAPAAAAAAAAAAAAAACAAQAAAAB4bC93b3JrYm9vay54bWxQSwECFAMUAAAACACbpphdpY/kx4AAAADY',
      'AAAAGgAAAAAAAAAAAAAAgAHQAAAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHNQSwECFAMUAAAACACbpphdUutz9Y',
      'EAAACdAAAAFAAAAAAAAAAAAAAAgAGIAQAAeGwvc2hhcmVkU3RyaW5ncy54bWxQSwECFAMUAAAACACbpphdhj1g1LUA',
      'AABJAQAAGAAAAAAAAAAAAAAAgAE7AgAAeGwvd29ya3NoZWV0cy9zaGVldDEueG1sUEsBAhQDFAAAAAgAm6aYXbEFEF',
      'eGAAAAswAAABgAAAAAAAAAAAAAAIABJgMAAHhsL3dvcmtzaGVldHMvc2hlZXQyLnhtbFBLBQYAAAAABQAFAFMBAADi',
      'AwAAAAA=',
    ].join(''),
  ),
  (letter) => letter.charCodeAt(0),
)

it('lee los valores de cada hoja, y de una fórmula solo su resultado', async () => {
  const [january, config] = await readWorkbook(example)
  expect(january?.name).toBe('ENE27')
  expect(january?.rows[0]).toEqual(['FECHA'])
  expect(january?.rows[1]).toEqual([])
  expect(january?.rows[2]?.[1]).toBe('Panadería & café')
  expect(january?.rows[2]?.[3]).toBe(1234.5)
  expect(january?.rows[2]?.[4]).toBeUndefined()
  expect(january?.rows[2]?.[26]).toBe('=1+1')
  expect(config?.rows[0]?.[1]).toBe('dentro')
})

it('rechaza lo que no es una planilla o está cortado', async () => {
  await expect(readWorkbook(new TextEncoder().encode('hola'))).rejects.toThrow('No es un archivo')
  await expect(readWorkbook(example.slice(200))).rejects.toThrow(/dañado|No es/)
  await expect(readWorkbook(new Uint8Array(10_000_001))).rejects.toThrow('demasiado grande')
})

it('convierte los días de Excel en los dos sentidos', () => {
  expect(toDay(46388)).toBe('2027-01-01')
  expect(toDay(46388.75)).toBe('2027-01-01')
  expect(toSerial('2027-01-01')).toBe(46388)
  expect(toDay('ayer')).toBeUndefined()
  expect(toDay(20)).toBeUndefined()
})
