import { IconChevronRight } from '@tabler/icons-react'
import { type MouseEvent, type ReactNode, useRef } from 'react'
import styles from './Disclosure.module.css'
import { canMove, fold } from './fold.ts'
import { useRemembered } from './remembered.ts'

type DisclosureProps = {
  summary: ReactNode
  /** Si empieza desplegado. Después, solo cambia al tocarlo. */
  startsOpen?: boolean
  /** Menos llamativo, para lo que ya no hay que mirar. */
  isQuiet?: boolean
  onToggle?: (isOpen: boolean) => void
  children: ReactNode
}

/** Uno que al volver a la pantalla sigue como se lo dejó. `name` lo distingue de los demás. */
export function RememberedDisclosure({
  name,
  startsOpen = false,
  ...props
}: DisclosureProps & { name: string }) {
  const [isOpen, setIsOpen] = useRemembered<boolean | undefined>(`disclosure-${name}`, undefined)
  return <Disclosure {...props} startsOpen={isOpen ?? startsOpen} onToggle={setIsOpen} />
}

/** Algo que se despliega y se pliega al tocar su título. */
export function Disclosure(props: DisclosureProps) {
  const { summary, startsOpen, isQuiet, onToggle, children } = props
  const content = useRef<HTMLDivElement>(null)

  /** El navegador abre y cierra de golpe. Se cierra al final, para ver cómo se va. */
  function move(event: MouseEvent<HTMLElement>) {
    const inside = content.current
    const details = event.currentTarget.parentElement as HTMLDetailsElement
    if (!inside || !canMove()) return
    const { dataset } = details
    if (!details.open) {
      // Todavía no se abrió, y hace falta antes del próximo cuadro.
      requestAnimationFrame(() => {
        // Dos toques seguidos: ya se está cerrando.
        if (details.open && !dataset.closing) fold(inside, true)
      })
      return
    }
    event.preventDefault()
    if (dataset.closing) {
      delete dataset.closing
      fold(inside, true)
      return
    }
    dataset.closing = 'true'
    fold(inside, false, () => {
      delete dataset.closing
      details.open = false
    })
  }

  return (
    <details
      className={styles.disclosure}
      open={startsOpen}
      onToggle={(event) => {
        // También avisa al mostrarse ya abierto, sin que nadie lo haya tocado.
        const { open } = event.currentTarget
        if (open !== startsOpen) onToggle?.(open)
      }}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: un `summary` ya es interactivo, también con el teclado. */}
      <summary
        className={`${styles.summary} ${isQuiet ? styles.quiet : ''} pressable-row`}
        onClick={move}
      >
        <IconChevronRight aria-hidden="true" size={20} />
        <span>{summary}</span>
      </summary>
      <div ref={content}>{children}</div>
    </details>
  )
}
