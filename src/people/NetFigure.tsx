import { Amount } from '../shared/Amount.tsx'
import styles from '../shared/ledger.module.css'

type NetFigureProps = {
  cents: number
  /** Cómo se dice si me deben, si debo y si no hay diferencia. */
  labels: [owed: string, owing: string, even: string]
}

/** Un saldo con palabras en lugar de signo: quién le debe a quién se entiende sin pensarlo. */
export function NetFigure({ cents, labels: [owed, owing, even] }: NetFigureProps) {
  return (
    <p className={styles.figure}>
      {cents > 0 ? owed : cents < 0 ? owing : even}
      <strong>
        <Amount cents={Math.abs(cents)} />
      </strong>
    </p>
  )
}
