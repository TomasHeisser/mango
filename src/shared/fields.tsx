import { IconChevronDown } from '@tabler/icons-react'
import { type InputHTMLAttributes, type ReactNode, useId } from 'react'
import styles from './fields.module.css'
import { MoneyInput } from './MoneyInput.tsx'

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  problem?: string
  /** Textos para completar lo que se escribe. */
  completions?: string[]
}

type MoneyFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  problem?: string
}

/** Un monto del tamaño de los demás campos, para cuando no es lo principal de la pantalla. */
export function MoneyField({ label, value, onChange, problem }: MoneyFieldProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <MoneyInput
        id={id}
        className={styles.input}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}-problem`}
      />
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  )
}

/** Un dato para escribir, con su nombre arriba y lo que falta corregir abajo. */
export function Field({ label, problem, completions, id: givenId, ...input }: FieldProps) {
  const ownId = useId()
  const id = givenId ?? ownId
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={styles.input}
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}-problem`}
        list={completions && `${id}-completions`}
        {...input}
      />
      {completions && (
        <datalist id={`${id}-completions`}>
          {completions.map((text) => (
            <option key={text} value={text} />
          ))}
        </datalist>
      )}
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  )
}

type SelectFieldProps = {
  label: string
  options: (readonly [value: string, label: string])[]
  value: string
  onChange: (value: string) => void
  problem?: string
  /** Más opciones, para agruparlas. */
  children?: ReactNode
}

/** Una lista desplegable, para cuando hay muchas opciones o casi nunca se cambian. */
export function SelectField({
  label,
  options,
  value,
  onChange,
  problem,
  children,
}: SelectFieldProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.select}>
        <select
          id={id}
          className={styles.input}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(problem)}
          aria-describedby={`${id}-problem`}
        >
          {options.map(([option, text]) => (
            <option key={option} value={option}>
              {text}
            </option>
          ))}
          {children}
        </select>
        <IconChevronDown aria-hidden="true" size={20} />
      </div>
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  )
}

type AmountFieldProps = {
  id: string
  value: string
  onChange: (value: string) => void
  problem?: string
  autoFocus?: boolean
}

export function AmountField({ id, value, onChange, problem, autoFocus }: AmountFieldProps) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        Monto
      </label>
      <div className={styles.amount}>
        <span aria-hidden="true">$</span>
        <MoneyInput
          id={id}
          placeholder="0"
          autoFocus={autoFocus}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(problem)}
          aria-describedby={`${id}-problem`}
        />
      </div>
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  )
}

type OptionsProps<Value extends string> = {
  legend: string
  options: [Value, string][]
  value: Value | ''
  onChange: (value: Value) => void
  /** Para que varios grupos de botones funcionen como una sola elección. */
  name?: string
  problem?: string
  /** Una aclaración junto al título. */
  hint?: string | undefined
}

/** Botones donde se elige uno solo. Son radios, así funcionan con las flechas del teclado. */
export function Options<Value extends string>({
  legend,
  options,
  value,
  onChange,
  name: sharedName,
  problem,
  hint,
}: OptionsProps<Value>) {
  const ownName = useId()
  const name = sharedName ?? ownName
  return (
    <fieldset className={styles.options} aria-describedby={`${ownName}-problem`}>
      <legend className={styles.label}>
        {legend}
        {hint && ` · ${hint}`}
      </legend>
      {/* Antes de los botones: después de una lista larga quedaría fuera de la vista. */}
      <Problem id={`${ownName}-problem`}>{problem}</Problem>
      {options.map(([option, label]) => (
        <label key={option} className={`${styles.option} pressable`}>
          <input
            className={styles.radio}
            type="radio"
            name={name}
            checked={option === value}
            onChange={() => onChange(option)}
            // Tocar la que ya está marcada la confirma: el navegador no lo avisa como un cambio.
            onClick={() => option === value && onChange(option)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

/**
 * Lleva al primer dato que falta corregir. Se llama después de mostrar los problemas.
 * En los botones, el foco va al primero: ahí funcionan las flechas del teclado.
 */
export function focusFirstProblem(form: HTMLFormElement) {
  form.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] input')?.focus()
}

export function Problem({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className={styles.problem} role="alert">
      {children}
    </p>
  )
}
