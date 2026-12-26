import { IconChevronRight } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import styles from './Disclosure.module.css'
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
      <summary className={`${styles.summary} ${isQuiet ? styles.quiet : ''} pressable-row`}>
        <IconChevronRight aria-hidden="true" size={20} />
        <span>{summary}</span>
      </summary>
      {children}
    </details>
  )
}
