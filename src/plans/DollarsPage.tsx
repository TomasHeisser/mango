import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { type Locks, useLocks } from '../control/locks.ts'
import { type Change, newId } from '../data/change.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { rateOn } from '../market/market.ts'
import { useMarket } from '../market/useMarket.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay, monthOf, today } from '../shared/dates.ts'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import planStyles from './Plans.module.css'
import { savedDollars } from './plans.ts'
import { TotalForm, TradeForm } from './TradeForm.tsx'
import { tradeDollars } from './trade.ts'
import { type Plans, usePlans } from './usePlans.ts'

export function DollarsPage({ userId }: { userId: string }) {
  const all = usePlans(userId)
  const categories = useCategories(userId)
  const locks = useLocks(userId)

  return (
    <Page title="Dólares" back="/planes">
      {all === 'error' || categories === 'error' ? (
        <p>No pudimos leer tus dólares. Cerrá Mango y volvé a abrirlo.</p>
      ) : all && categories && locks ? (
        <Savings userId={userId} all={all} categories={categories} locks={locks} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

type SavingsProps = { userId: string; all: Plans; categories: Category[]; locks: Locks }

function Savings({ userId, all, categories, locks }: SavingsProps) {
  const [editing, setEditing] = useState<'buy' | 'sell' | 'total'>()
  const close = () => setEditing(undefined)
  const market = useMarket()
  const { trades, entries } = all
  const savings = savedDollars(trades, entries)
  const blue = market && rateOn(market, today())?.buy

  function apply(changes: Change[], text: string) {
    applyWithUndo(userId, changes, { dollars: entries, movements: [] }, text)
    close()
  }

  function correct(usd: number) {
    const isFirst = trades.length === 0 && entries.length === 0
    const note = isFirst ? 'Los que ya tenías' : 'Corrección'
    const data = { date: today(), usd: usd - savings, note }
    apply([{ in: 'dollars', id: newId(), data }], 'Total corregido')
  }

  return (
    <div className={styles.page}>
      <div className={styles.figure}>
        Tenés ahorrados
        <strong>
          <Amount cents={savings} currency="USD" />
        </strong>
        {blue && savings > 0 && (
          <>
            Al blue de hoy, <Amount cents={Math.round((savings * blue) / 100)} />
          </>
        )}
      </div>

      {editing === 'buy' || editing === 'sell' ? (
        <TradeForm
          key={editing}
          kind={editing === 'buy' ? 'expense' : 'income'}
          savings={savings}
          defaultDate={locks.openDay}
          isLocked={locks.isLocked}
          onSave={(trade) =>
            apply(
              tradeDollars(trade, categories),
              trade.kind === 'expense' ? 'Compra guardada' : 'Venta guardada',
            )
          }
          onCancel={close}
        />
      ) : editing === 'total' ? (
        <TotalForm savings={savings} onSave={correct} onCancel={close} />
      ) : (
        <div className={styles.buttons}>
          <button type="button" className={styles.save} onClick={() => setEditing('buy')}>
            Comprar
          </button>
          {savings > 0 && (
            <button type="button" className={styles.outlined} onClick={() => setEditing('sell')}>
              Vender
            </button>
          )}
          <button type="button" className={styles.outlined} onClick={() => setEditing('total')}>
            Corregir total
          </button>
        </div>
      )}

      <History
        all={all}
        onRemove={(id) => apply([{ in: 'dollars', id, data: null }], 'Anotación borrada')}
      />
    </div>
  )
}

/** Todo lo que cambió el ahorro, de lo más nuevo a lo más viejo. */
function History({ all, onRemove }: { all: Plans; onRemove: (id: string) => void }) {
  const rows = [
    ...all.trades
      .filter(({ planId, status }) => !planId && status === 'confirmed')
      .map(({ id, date, kind, cents, usd = 0, note }) => ({
        id,
        date,
        cents,
        usd: kind === 'expense' ? usd : -usd,
        text: note || (kind === 'expense' ? 'Compra' : 'Venta'),
      })),
    ...all.entries.map(({ id, date, usd, note }) => ({ id, date, usd, text: note, cents: 0 })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  if (rows.length === 0) return null

  return (
    <section>
      <h2>Historial</h2>
      <ul>
        {rows.map(({ id, date, usd, text, cents }) => {
          const content = (
            <>
              <span className={styles.name}>
                {text || 'Sin descripción'}
                <span className={styles.details}>
                  {formatShortDay(date)}
                  {cents > 0 && (
                    <>
                      {' · '}
                      <Amount cents={cents} />
                    </>
                  )}
                </span>
              </span>
              <strong>
                <Amount cents={Math.abs(usd)} sign={usd > 0 ? '+' : '−'} currency="USD" />
              </strong>
            </>
          )
          return (
            <li key={id}>
              {cents > 0 ? (
                <Link
                  to={`/movimientos/${id}?mes=${monthOf(date)}`}
                  state={{ ...fromHere, isResult: true }}
                  className={`${styles.row} pressable-row`}
                >
                  {content}
                  <IconChevronRight aria-hidden="true" size={20} />
                </Link>
              ) : (
                <div className={`${styles.row} ${planStyles.wrapping}`}>
                  {content}
                  <button
                    type="button"
                    className={`${styles.action} ${styles.danger}`}
                    aria-label={`Borrar: ${text}`}
                    onClick={() => onRemove(id)}
                  >
                    Borrar
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
