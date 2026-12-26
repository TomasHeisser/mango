import { IconAdjustmentsHorizontal } from '@tabler/icons-react'
import buttons from '../shared/buttons.module.css'
import { Options } from '../shared/fields.tsx'
import styles from './Analysis.module.css'
import type { Basis } from './spending.ts'
import { unitOptions } from './units.ts'
import { useBasis, useUnit } from './useUnit.ts'

const basisOptions: [Basis, string][] = [
  ['paid', 'Cuando se paga'],
  ['bought', 'Cuando se compra'],
]

type ViewButtonProps = { isOpen: boolean; onToggle: () => void }

/** Va en el encabezado, y muestra u oculta las opciones. */
export function ViewButton({ isOpen, onToggle }: ViewButtonProps) {
  const [unit] = useUnit()
  const [basis] = useBasis()
  return (
    <button
      type="button"
      className={`${buttons.icon} ${styles.viewButton} pressable`}
      aria-label="Cómo mostrar los montos"
      aria-expanded={isOpen}
      // Se marca si los montos no son los de siempre, para que no sorprendan.
      data-changed={unit !== 'pesos' || basis !== 'paid'}
      onClick={onToggle}
    >
      <IconAdjustmentsHorizontal aria-hidden="true" />
    </button>
  )
}

/** En qué moneda se ven los montos y, si hay compras con crédito, cuándo se cuentan. */
export function ViewOptions({ hasCredit }: { hasCredit: boolean }) {
  const [unit, setUnit] = useUnit()
  const [basis, setBasis] = useBasis()
  return (
    <div className={styles.options}>
      <Options isJoined legend="Mostrar en" options={unitOptions} value={unit} onChange={setUnit} />
      {hasCredit && (
        <Options
          isJoined
          legend="Contar las compras con crédito"
          options={basisOptions}
          value={basis}
          onChange={setBasis}
        />
      )}
    </div>
  )
}
