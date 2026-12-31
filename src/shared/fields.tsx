import { IconChevronDown, IconPlus } from '@tabler/icons-react'
import {
  type ComponentProps,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  useId,
} from 'react'
import styles from './fields.module.css'
import { Glide } from './Glide.tsx'
import { MoneyInput } from './MoneyInput.tsx'
import { formatMoney, isSum, parseMoney } from './money.ts'

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  problem?: string
  /** Textos para completar lo que se escribe. */
  completions?: string[]
}

type MoneyFieldProps = Omit<ComponentProps<typeof MoneyInput>, 'id' | 'className'> & {
  label: string
  problem?: string
}

/** Un monto del tamaño de los demás campos, para cuando no es lo principal de la pantalla. */
export function MoneyField({ label, problem, ...input }: MoneyFieldProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <MoneyInput
        id={id}
        className={styles.input}
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}-problem`}
        {...input}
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
  /** Dentro de una frase va a la izquierda, como el resto del texto. */
  isInPhrase?: boolean
}

/** Cuánto ocupa el monto con su signo, en veces el tamaño de la letra. Un punto mide menos que un número. */
const widthOf = (text: string) =>
  [...text].reduce((sum, letter) => sum + (/[.,]/.test(letter) ? 0.3 : 0.64), 0.8)

/** El monto principal de una pantalla. También suma: `4.500+1.200`. */
export function AmountField(props: AmountFieldProps) {
  const { id, value, onChange, problem, autoFocus, isInPhrase } = props
  const total = isSum(value) ? parseMoney(value) : null

  function addAnother() {
    onChange(`${value}+`)
    const input = document.getElementById(id) as HTMLInputElement | null
    input?.focus()
    // Se sigue escribiendo al final, aunque el cursor estuviera en el medio.
    requestAnimationFrame(() => input?.setSelectionRange(input.value.length, input.value.length))
  }

  return (
    <div className={styles.main} data-phrase={isInPhrase || undefined}>
      <div
        className={styles.amount}
        style={{ '--width': widthOf(value || '0') } as CSSProperties}
        data-empty={!value || undefined}
      >
        {/* Un número tan grande con su signo se entiende sin el nombre a la vista. Ocupa todo el
            renglón, así tocar en cualquier parte lleva al monto. */}
        <label className={styles.whole} htmlFor={id}>
          <span className="visually-hidden">Monto</span>
        </label>
        <span aria-hidden="true">$</span>
        {/* El campo mide lo que su texto, así el conjunto queda al centro. */}
        <span className={styles.number} data-text={value || '0'}>
          <MoneyInput
            id={id}
            placeholder="0"
            autoFocus={autoFocus}
            value={value}
            onChange={onChange}
            aria-invalid={Boolean(problem)}
            aria-describedby={`${id}-problem ${id}-total`}
          />
        </span>
        {/* El teclado numérico del teléfono no trae el +. */}
        <button
          type="button"
          className={`${styles.plus} pressable`}
          aria-label="Sumar otro monto"
          disabled={!/\d$/.test(value)}
          // Sin sacar el cursor del monto: si no, el teclado se cerraría y volvería a abrirse.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={addAnother}
        >
          <IconPlus aria-hidden="true" size={20} />
        </button>
      </div>
      <p id={`${id}-total`} className={styles.total} aria-live="polite">
        {total !== null && `= ${formatMoney(total)}`}
      </p>
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  )
}

type OptionsProps<Value extends string> = {
  legend: ReactNode
  options: [Value, ReactNode][]
  value: Value | ''
  onChange: (value: Value) => void
  /** Para que varios grupos de botones funcionen como una sola elección. */
  name?: string
  problem?: string
  /** Una aclaración junto al título. */
  hint?: string | undefined
  /** Unidos en un selector: para dos o tres opciones cortas, siempre a la vista. */
  isJoined?: boolean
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
  isJoined = false,
}: OptionsProps<Value>) {
  const ownName = useId()
  const name = sharedName ?? ownName
  const all = options.map(([option, label]) => (
    <label key={option} className={`${isJoined ? styles.segment : styles.option} pressable`}>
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
  ))
  return (
    <fieldset
      className={isJoined ? styles.joined : styles.options}
      aria-describedby={`${ownName}-problem`}
    >
      <legend className={styles.label}>
        {legend}
        {hint && ` · ${hint}`}
      </legend>
      {/* Antes de los botones: después de una lista larga quedaría fuera de la vista. */}
      <Problem id={`${ownName}-problem`}>{problem}</Problem>
      {isJoined ? (
        <div className={styles.track}>
          <Glide on={value} className={styles.glide} />
          {all}
        </div>
      ) : (
        all
      )}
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
