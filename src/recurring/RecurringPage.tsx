import { IconArrowUp } from '@tabler/icons-react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { warnRejected } from '../shared/notices.ts'
import styles from './RecurringPage.module.css'
import { frequencyName, type SavedRecurring } from './recurring.ts'
import { swapRecurring, updateRecurring } from './store.ts'
import { useRecurring } from './useRecurring.ts'

export function RecurringPage({ userId }: { userId: string }) {
  const recurring = useRecurring(userId)

  return (
    <Page title="Fijos" back="/ajustes">
      {recurring === 'error' ? (
        <p>No pudimos leer tus fijos. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        recurring && (
          <div className={styles.page}>
            <p className={styles.intro}>
              {recurring.length > 0
                ? 'Se copian a cada mes que abrís, en este orden.'
                : 'Son los gastos e ingresos que se repiten, como el alquiler o el sueldo. Se cargan una vez y aparecen en cada mes que abrís.'}
            </p>
            {recurring.length > 0 && <List userId={userId} recurring={recurring} />}
            <Link to="/ajustes/fijos/nuevo" state={fromHere} className={`${styles.add} pressable`}>
              Agregar fijo
            </Link>
          </div>
        )
      )}
    </Page>
  )
}

function List({ userId, recurring }: { userId: string; recurring: SavedRecurring[] }) {
  return (
    <ul className={styles.list}>
      {recurring.map((item, index) => {
        const previous = recurring[index - 1]
        return (
          <li key={item.id}>
            <Link
              to={`/ajustes/fijos/${item.id}`}
              state={fromHere}
              className={`${styles.item} pressable-row`}
            >
              <span>{item.name}</span>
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
            </Link>
            {previous && (
              <button
                type="button"
                className={styles.up}
                aria-label={`Subir ${item.name}`}
                onClick={() => swapRecurring(userId, previous, item).catch(warnRejected)}
              >
                <IconArrowUp aria-hidden="true" size={20} />
              </button>
            )}
            <button
              type="button"
              className={styles.pause}
              aria-label={`${item.paused ? 'Reanudar' : 'Pausar'} ${item.name}`}
              onClick={() =>
                updateRecurring(userId, item.id, { paused: !item.paused }).catch(warnRejected)
              }
            >
              {item.paused ? 'Reanudar' : 'Pausar'}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
