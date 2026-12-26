import type { Category } from '../categories/category.ts'
import type { Market } from '../market/market.ts'
import type { SavedMovement } from '../movements/store.ts'
import { Amount } from '../shared/Amount.tsx'
import { RememberedDisclosure } from '../shared/Disclosure.tsx'
import { formatMonth, formatShortDay } from '../shared/dates.ts'
import { SelectField } from '../shared/fields.tsx'
import ledger from '../shared/ledger.module.css'
import { warnRejected } from '../shared/notices.ts'
import { useRemembered } from '../shared/remembered.ts'
import { useWatched } from '../shared/useWatched.ts'
import styles from './Analysis.module.css'
import { LineChart } from './LineChart.tsx'
import {
  compareSalary,
  incomesOf,
  MAX_EXCLUDED,
  type SalaryPoint,
  type SalarySettings,
  salariesOf,
  sinceOf,
} from './salary.ts'
import { saveSalary, watchSalary } from './store.ts'

type SalaryProps = {
  userId: string
  movements: SavedMovement[]
  categories: Category[]
  market: Market | undefined
}

/** Si el sueldo le gana o le pierde a los precios. */
export function Salary({ userId, movements, categories, market }: SalaryProps) {
  const settings = useWatched(watchSalary, userId)
  const [picked, setPicked] = useRemembered<number | undefined>('salary', undefined)
  // Es una comparación aparte: si no se puede leer, el resto se ve igual.
  if (!settings || settings === 'error') return null

  const salaries = salariesOf(movements, settings)
  const since = sinceOf(salaries, settings)
  const points = since && market ? compareSalary(salaries, since, market) : []
  const selected = Math.min(picked ?? points.length - 1, points.length - 1)
  const at = points[selected]

  function change(changes: Partial<SalarySettings>) {
    saveSalary(userId, { ...(settings as SalarySettings), ...changes }).catch(warnRejected)
    setPicked(undefined)
  }

  return (
    <div className={ledger.page}>
      <section className={styles.section}>
        <h2>Sueldo e inflación</h2>
        {at && since && points.length > 1 ? (
          <div className={`${ledger.figure} ${ledger.boxed}`}>
            <Result point={at} since={points[0] as SalaryPoint} />
            <LineChart
              label="Mes del sueldo"
              points={points}
              currency="ARS"
              selected={selected}
              onSelect={setPicked}
            />
            <div className={styles.legend}>
              <span>Lo que cobraste</span>
              <span className={styles.needed}>Lo que hacía falta para comprar lo mismo</span>
            </div>
          </div>
        ) : (
          <p className={styles.note}>
            {salaries.length < 2
              ? 'Hacen falta al menos dos meses con sueldo para comparar.'
              : market
                ? 'No hay datos de inflación desde ese mes. Elegí uno más nuevo.'
                : 'Todavía no pudimos traer la inflación. Conectate a internet y volvé a entrar.'}
          </p>
        )}
        <RememberedDisclosure name="salary" summary="Qué se cuenta como sueldo" isQuiet>
          <Settings
            settings={settings}
            since={since}
            months={salaries.map(([month]) => month)}
            incomes={incomesOf(movements, settings)}
            categories={categories}
            onChange={change}
          />
        </RememberedDisclosure>
      </section>
    </div>
  )
}

const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 })

function Result({ point, since }: { point: SalaryPoint; since: SalaryPoint }) {
  const { month, cents, reference, variation, isProvisional } = point
  if (cents === undefined || variation === undefined) {
    return (
      <div aria-live="polite">
        {formatMonth(month)}
        <strong>Sin sueldo</strong>
      </div>
    )
  }
  const amount = percent.format(Math.abs(variation))
  const isSame = amount === percent.format(0)
  return (
    <div aria-live="polite">
      {formatMonth(month)}
      <strong>{isSame ? 'Empató' : `${variation > 0 ? 'Ganó' : 'Perdió'} ${amount}`}</strong>
      {month === since.month ? (
        <>
          Es el mes de referencia: cobraste <Amount cents={cents} isPrivate />
        </>
      ) : (
        <>
          Cobraste <Amount cents={cents} isPrivate />. Para comprar lo mismo que en{' '}
          {formatMonth(since.month).toLowerCase()} hacían falta{' '}
          <Amount cents={reference} isPrivate />.
        </>
      )}
      {isProvisional && (
        <p className={styles.note}>
          Provisorio: falta que se publique la inflación de este mes, y el resultado puede bajar.
        </p>
      )}
    </div>
  )
}

type SettingsProps = {
  settings: SalarySettings
  since: string | undefined
  months: string[]
  incomes: SavedMovement[]
  categories: Category[]
  onChange: (changes: Partial<SalarySettings>) => void
}

const SHOWN_INCOMES = 24

function Settings(props: SettingsProps) {
  const { settings, since, months, incomes, categories, onChange } = props
  const { categoryIds, excluded } = settings
  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((one) => one !== id) : [...list, id]

  return (
    <div className={ledger.form}>
      <fieldset className={styles.checks}>
        <legend>Categorías</legend>
        {categories
          .filter(
            ({ id, kind, archived }) =>
              kind === 'income' && (!archived || categoryIds.includes(id)),
          )
          .map(({ id, name }) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={categoryIds.includes(id)}
                onChange={() => onChange({ categoryIds: toggle(categoryIds, id) })}
              />
              <span>{name}</span>
            </label>
          ))}
      </fieldset>
      {since && (
        <SelectField
          label="Comparar desde"
          options={months.toReversed().map((month) => [month, formatMonth(month)] as const)}
          value={since}
          onChange={(month) => onChange({ since: month })}
        />
      )}
      {incomes.length > 0 && (
        <fieldset className={styles.checks}>
          <legend>Desmarcá los extraordinarios, como un aguinaldo</legend>
          {incomes.slice(0, SHOWN_INCOMES).map(({ id, date, cents, note }) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={!excluded.includes(id)}
                disabled={!excluded.includes(id) && excluded.length >= MAX_EXCLUDED}
                onChange={() => onChange({ excluded: toggle(excluded, id) })}
              />
              <span>
                {formatShortDay(date)}
                {note && ` · ${note}`}
              </span>
              <Amount cents={cents} />
            </label>
          ))}
        </fieldset>
      )}
    </div>
  )
}
