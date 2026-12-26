import { IconEye, IconEyeOff } from '@tabler/icons-react'
import buttons from './buttons.module.css'
import { toggleHiddenAmounts, useHiddenAmounts } from './hiddenAmounts.ts'

/** Tapa el saldo, los ingresos y los gastos. Va solo donde alguno de ellos está a la vista. */
export function HideButton() {
  const isHidden = useHiddenAmounts()
  const Icon = isHidden ? IconEyeOff : IconEye
  return (
    <button
      type="button"
      className={buttons.icon}
      aria-label={isHidden ? 'Mostrar saldos' : 'Ocultar saldos'}
      onClick={toggleHiddenAmounts}
    >
      <Icon aria-hidden="true" />
    </button>
  )
}
