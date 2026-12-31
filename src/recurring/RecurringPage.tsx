import { IconArrowDown, IconArrowUp, IconChevronRight } from '@tabler/icons-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { Loading } from '../shared/Loading.tsx'
import { warnRejected } from '../shared/notices.ts'
import styles from './RecurringPage.module.css'
import { frequencyName, type SavedRecurring } from './recurring.ts'
import { swapRecurring } from './store.ts'
import { useRecurring } from './useRecurring.ts'

export function RecurringPage({ userId }: { userId: string }) {
  const recurring = useRecurring(userId)

  return (
    <Page title="Fijos" back="/ajustes">
      {recurring === 'error' ? (
        <p>No pudimos leer tus fijos. Cerrá Mango y volvé a abrirlo.</p>
      ) : recurring ? (
        <Manager userId={userId} recurring={recurring} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

type ListProps = { userId: string; recurring: SavedRecurring[] }

function Manager({ userId, recurring }: ListProps) {
  const [isSorting, setIsSorting] = useState(false)

  return (
    <div className={styles.page}>
      {recurring.length > 0 ? (
        <div className={styles.top}>
          <p className={styles.intro}>Se copian a cada mes que abrís, en este orden.</p>
          {recurring.length > 1 && (
            <button type="button" className={styles.sort} onClick={() => setIsSorting(!isSorting)}>
              {isSorting ? 'Listo' : 'Ordenar'}
            </button>
          )}
        </div>
      ) : (
        <p className={styles.intro}>
          Son los gastos e ingresos que se repiten, como el alquiler o el sueldo. Se cargan una vez
          y aparecen en cada mes que abrís.
        </p>
      )}
      {isSorting ? (
        <SortableList userId={userId} recurring={recurring} />
      ) : (
        <>
          {recurring.length > 0 && <List recurring={recurring} />}
          <Link to="/ajustes/fijos/nuevo" state={fromHere} className={`${styles.add} pressable`}>
            Agregar fijo
          </Link>
        </>
      )}
    </div>
  )
}

function List({ recurring }: Pick<ListProps, 'recurring'>) {
  return (
    <ul className={styles.list}>
      {recurring.map((item) => (
        <li key={item.id}>
          <Link
            to={`/ajustes/fijos/${item.id}`}
            state={fromHere}
            className={`${styles.item} pressable-row`}
          >
            <span>
              {item.name}
              <span className={styles.details}>
                {item.paused ? (
                  'En pausa'
                ) : (
                  <>
                    <Amount cents={item.cents} sign={item.kind === 'expense' ? '−' : '+'} /> ·{' '}
                    {frequencyName(item.every)}
                    {item.day && ` · día ${item.day}`}
                  </>
                )}
              </span>
            </span>
            <IconChevronRight aria-hidden="true" size={20} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Con botones y no arrastrando: funciona igual con el dedo, el teclado y un lector de pantalla. */
function SortableList({ userId, recurring }: ListProps) {
  const list = useRef<HTMLUListElement>(null)
  const [moved, setMoved] = useState<{ item: SavedRecurring; step: -1 | 1 }>()
  const position = recurring.findIndex(({ id }) => id === moved?.item.id)

  // Al cambiar de lugar, la fila puede perder el foco: se lo devuelve para poder seguir moviéndola.
  useLayoutEffect(() => {
    if (!moved || position < 0) return
    const [up, down] = list.current?.children[position]?.querySelectorAll('button') ?? []
    const [same, other] = moved.step === -1 ? [up, down] : [down, up]
    ;(same?.disabled ? other : same)?.focus()
  }, [moved, position])

  function move(index: number, step: -1 | 1) {
    const item = recurring[index]
    const other = recurring[index + step]
    if (!item || !other) return
    setMoved({ item, step })
    swapRecurring(userId, item, other).catch(warnRejected)
  }

  return (
    <>
      <ul className={styles.list} ref={list}>
        {recurring.map(({ id, name }, index) => (
          <li key={id} className={styles.sortable}>
            <span>{name}</span>
            <button
              type="button"
              className={styles.move}
              aria-label={`Subir ${name}`}
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              <IconArrowUp aria-hidden="true" size={20} />
            </button>
            <button
              type="button"
              className={styles.move}
              aria-label={`Bajar ${name}`}
              disabled={index === recurring.length - 1}
              onClick={() => move(index, 1)}
            >
              <IconArrowDown aria-hidden="true" size={20} />
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="visually-hidden">
        {moved && position >= 0 && `${moved.item.name}, ${position + 1} de ${recurring.length}`}
      </p>
    </>
  )
}
