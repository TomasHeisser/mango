import { Amount } from '../shared/Amount.tsx'
import { addMonths, formatMonth, type Month, monthNameOf } from '../shared/dates.ts'
import { SelectField } from '../shared/fields.tsx'
import styles from './CreditFields.module.css'

// Todas, y no solo las habituales: así también se carga lo que falta de una compra ya empezada.
const counts = Array.from({ length: 24 }, (_, index) => `${index + 1}`)

type CreditFieldsProps = {
  total: number
  installments: number
  onInstallments: (count: number) => void
  /** El primer mes que se puede elegir. */
  from: Month
  firstMonth: Month
  onFirstMonth: (month: Month) => void
}

/** En cuántas cuotas y cuándo se empieza a pagar. */
export function CreditFields(props: CreditFieldsProps) {
  const { total, installments, onInstallments, from, firstMonth, onFirstMonth } = props
  const months = [0, 1, 2, 3, 4].map((index) => addMonths(from, index))
  return (
    <>
      <div className={styles.pair}>
        <SelectField
          label="Cuotas"
          options={counts.map((count) => [count, count] as const)}
          value={`${installments}`}
          onChange={(count) => onInstallments(Number(count))}
        />
        <SelectField
          label="Primer pago"
          options={months.map((month) => [month, formatMonth(month)] as const)}
          value={firstMonth}
          onChange={onFirstMonth}
        />
      </div>
      <p className={styles.hint}>
        {installments > 1 ? (
          <>
            {installments} cuotas de <Amount cents={Math.floor(total / installments)} />. Cada una
            cuenta como gasto al pagarla.
          </>
        ) : (
          `Cuenta como gasto en ${monthNameOf(firstMonth)}, al pagar el resumen.`
        )}
      </p>
    </>
  )
}
