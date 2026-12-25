import { describe, expect, it } from 'vitest'
import {
  lastInflation,
  type Market,
  priceFactor,
  rateOn,
  readInflation,
  readRates,
} from './market.ts'

const blue = (fecha: unknown, venta: unknown, compra: unknown = 990) => ({ fecha, venta, compra })
const market: Market = {
  savedAt: 0,
  rates: readRates([blue('2026-12-04', 1_010), blue('2026-12-01', 1_000.5)]),
  inflation: readInflation([
    { fecha: '2026-10-31', valor: 10 },
    { fecha: '2026-11-30', valor: 20 },
  ]),
}

it('ordena las cotizaciones y descarta lo que no entiende', () => {
  expect(market.rates).toEqual([
    { day: '2026-12-01', sell: 100_050, buy: 99_000 },
    { day: '2026-12-04', sell: 101_000, buy: 99_000 },
  ])
  const wrong = [blue('ayer', 1), blue('2026-12-01', '1000'), blue('2026-12-01', 0), {}]
  expect(readRates([...wrong, blue('2011-01-03', 4)])).toEqual([])
  expect(readRates({ error: 'no disponible' })).toEqual([])
})

it('un fin de semana usa la última cotización anterior', () => {
  expect(rateOn(market, '2026-12-03')?.day).toBe('2026-12-01')
  expect(rateOn(market, '2027-01-01')?.day).toBe('2026-12-04')
  expect(rateOn(market, '2026-11-30')).toBeUndefined()
})

describe('los precios', () => {
  it('acumula la inflación de los meses siguientes', () => {
    expect(lastInflation(market)).toBe('2026-11')
    expect(priceFactor(market, '2026-09')).toBeCloseTo(1.32)
    expect(priceFactor(market, '2026-10')).toBeCloseTo(1.2)
    expect(priceFactor(market, '2026-11')).toBe(1)
  })

  it('sin publicar quedan como están, y antes del primer dato no se puede saber', () => {
    expect(priceFactor(market, '2026-12')).toBe(1)
    expect(priceFactor(market, '2026-08')).toBeUndefined()
  })

  it('no usa lo anterior a un mes que falta', () => {
    const inflation = readInflation([
      { fecha: '2026-08-31', valor: 5 },
      { fecha: '2026-11-30', valor: 20 },
      { fecha: '2026-10-31', valor: 10 },
    ])
    expect(inflation).toEqual([
      ['2026-10', 10],
      ['2026-11', 20],
    ])
  })
})
