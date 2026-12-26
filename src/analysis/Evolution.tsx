import { useState } from 'react'
import { Link } from 'react-router'
import { balanceOf, type SavedClosing } from '../control/closing.ts'
import type { Market } from '../market/market.ts'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { dayIn, formatMonth, monthNameOf } from '../shared/dates.ts'
import { Options } from '../shared/fields.tsx'
import { HideButton } from '../shared/HideButton.tsx'
import ledger from '../shared/ledger.module.css'
import styles from './Analysis.module.css'
import { LineChart } from './LineChart.tsx'
import { type Convert, converter, currencyOf, explain, unitOptions } from './units.ts'
import { useUnit } from './useUnit.ts'

type EvolutionProps = { closings: SavedClosing[]; market: Market | undefined }

/** Con cuánta plata terminó cada mes. */
export function Evolution({ closings, market }: EvolutionProps) {
  const [unit, setUnit] = useUnit()
  const currency = currencyOf(unit)
  const note = explain(unit, market)
  const points = balancesOf(closings, converter(unit, market))
  // Mientras no se toque nada, se ve el último.
  const [picked, setPicked] = useState<number>()
  const selected = Math.min(picked ?? points.length - 1, points.length - 1)
  const [at, before] = [points[selected], points[selected - 1]]

  if (closings.length < 2) {
    return (
      <p className={styles.note}>
        Acá vas a ver cómo cambia tu plata de un mes a otro. Hacen falta por lo menos dos meses
        cerrados: se cierran desde <Link to="/">Mes</Link>.
      </p>
    )
  }

  return (
    <div className={ledger.page}>
      <div className={styles.controls}>
        <Options legend="Mostrar en" options={unitOptions} value={unit} onChange={setUnit} />
        {note && <p className={styles.note}>{note}</p>}
      </div>
      {at && (
        <section className={styles.section}>
          <h2>Ahorro por mes</h2>
          <div className={ledger.figure}>
            <div className={ledger.corner}>
              <HideButton />
            </div>
            <div aria-live="polite">
              {formatMonth(at.month)}
              <strong>
                <Amount cents={at.cents} currency={currency} isPrivate />
              </strong>
              {before ? (
                <>
                  <Amount cents={Math.abs(at.cents - before.cents)} currency={currency} isPrivate />{' '}
                  {at.cents >= before.cents ? 'más' : 'menos'} que en {monthNameOf(before.month)}
                </>
              ) : (
                'Tu primer cierre'
              )}
            </div>
            <LineChart
              label="Mes"
              points={points}
              currency={currency}
              selected={selected}
              onSelect={setPicked}
            />
          </div>
          <p className={styles.note}>
            Efectivo, banco y lo que te deben o debés. No incluye los dólares ahorrados.
          </p>
          <Disclosure summary="Ver todos los meses" isQuiet>
            <ul>
              {points.toReversed().map(({ month, cents }) => (
                <li key={month} className={ledger.row}>
                  <span className={ledger.name}>{formatMonth(month)}</span>
                  <Amount cents={cents} currency={currency} isPrivate />
                </li>
              ))}
            </ul>
          </Disclosure>
        </section>
      )}
    </div>
  )
}

/** Del más viejo al más nuevo, cada uno con el valor del último día de su mes. */
export function balancesOf(closings: SavedClosing[], convert: Convert) {
  return closings
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .flatMap((closing) => {
      const cents = convert(balanceOf(closing), dayIn(closing.id, 31))
      return cents === undefined ? [] : [{ month: closing.id, cents }]
    })
}
