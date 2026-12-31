import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { MovementRow } from '../movements/MovementRow.tsx'
import listStyles from '../movements/MovementsPage.module.css'
import { totalsOf } from '../movements/search.ts'
import { type SavedMovement, watchTagged } from '../movements/store.ts'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay } from '../shared/dates.ts'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { count } from '../shared/text.ts'
import { TagForm } from './TagForm.tsx'
import type { Tag } from './tags.ts'
import { type SavedTag, spendingByCategory } from './tags.ts'
import { useTags } from './useTags.ts'

type Tagged = { movements: SavedMovement[]; fromServer: boolean }

/** Los movimientos que tienen una etiqueta, en vivo. */
function useTagged(userId: string, tagId: string) {
  const [tagged, setTagged] = useState<Tagged | 'error'>()

  useEffect(
    () =>
      watchTagged(
        userId,
        tagId,
        (movements, fromServer) => setTagged({ movements, fromServer }),
        () => setTagged('error'),
      ),
    [userId, tagId],
  )

  return tagged
}

export function TagPage({ userId }: { userId: string }) {
  const { id = '' } = useParams()
  const tags = useTags(userId)
  const categories = useCategories(userId)
  const tagged = useTagged(userId, id)
  const tag = Array.isArray(tags) ? tags.find((one) => one.id === id) : undefined

  let content = <Loading />
  if (tags === 'error' || categories === 'error' || tagged === 'error') {
    content = <p>No pudimos leer esta etiqueta. Cerrá Mango y volvé a abrirlo.</p>
  } else if (tags && !tag) {
    content = (
      <p>
        Esta etiqueta ya no está. <Link to="/ajustes/etiquetas">Ver las etiquetas</Link>
      </p>
    )
  } else if (tags && tag && categories && tagged) {
    content = <Detail {...tagged} userId={userId} tag={tag} tags={tags} categories={categories} />
  }

  return (
    <Page title={tag?.name ?? 'Etiqueta'} back="/ajustes/etiquetas">
      {content}
    </Page>
  )
}

type DetailProps = Tagged & {
  userId: string
  tag: SavedTag
  tags: SavedTag[]
  categories: Category[]
}

function Detail({ userId, tag, tags, categories, movements, fromServer }: DetailProps) {
  const [isRenaming, setIsRenaming] = useState(false)
  const navigate = useNavigate()
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  const shown = movements.filter(({ status }) => status !== 'skipped')
  // Solo el servidor sabe si no la usa ningún movimiento de otro dispositivo.
  const isUnused = fromServer && movements.length === 0

  function change(changes: Partial<Tag>, text: string) {
    const { id, ...data } = tag
    applyWithUndo(userId, [{ in: 'tags', id, data: { ...data, ...changes } }], { tags }, text)
    setIsRenaming(false)
  }

  function remove() {
    applyWithUndo(userId, [{ in: 'tags', id: tag.id, data: null }], { tags }, `${tag.name} borrada`)
    navigate('/ajustes/etiquetas')
  }

  return (
    <div className={styles.page}>
      {shown.length > 0 ? (
        <Figures movements={shown} />
      ) : (
        <p>
          {isUnused
            ? 'Todavía no tiene movimientos. Ponela al cargar uno, o a varios juntos desde Buscar.'
            : 'No hay movimientos con esta etiqueta en este dispositivo. Con conexión puede haber.'}
        </p>
      )}
      {shown.length > 0 && !fromServer && (
        <p className={styles.details}>
          Contamos lo que hay en este dispositivo. Con conexión puede haber más.
        </p>
      )}

      <Spending movements={shown} names={names} />

      {shown.length > 0 && (
        <section className={listStyles.days}>
          <h2>Movimientos</h2>
          <ul>
            {shown.map((movement) => (
              <li key={movement.id}>
                <MovementRow
                  movement={movement}
                  category={categories.find(({ id }) => id === movement.categoryId)}
                  isResult
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {isRenaming ? (
        <TagForm
          tags={tags}
          initial={tag}
          onSave={(name) => change({ name }, 'Nombre cambiado')}
          onCancel={() => setIsRenaming(false)}
        />
      ) : (
        <div className={`${styles.buttons} ${styles.aligned}`}>
          <button type="button" className={styles.action} onClick={() => setIsRenaming(true)}>
            Cambiar nombre
          </button>
          {isUnused ? (
            <button type="button" className={`${styles.action} ${styles.danger}`} onClick={remove}>
              Borrar etiqueta
            </button>
          ) : (
            <button
              type="button"
              className={styles.action}
              onClick={() =>
                change(
                  { archived: !tag.archived },
                  tag.archived ? 'Etiqueta reactivada' : 'Etiqueta archivada',
                )
              }
            >
              {tag.archived ? 'Reactivar' : 'Archivar'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Cuánto suma, cuántos son y qué fechas abarca. */
function Figures({ movements }: { movements: SavedMovement[] }) {
  const { expenses, income, toPay, toCollect } = totalsOf(movements)
  // Vienen del más nuevo al más viejo.
  const [last, first] = [movements[0]?.date ?? '', movements.at(-1)?.date ?? '']
  const others: [string, number][] = [
    ['Falta pagar', toPay],
    ['Falta cobrar', toCollect],
  ]
  // Si solo tiene ingresos, el número grande es lo que entró.
  const hasExpenses = expenses > 0 || income === 0
  if (hasExpenses) others.unshift(['Ingresos', income])

  return (
    <div className={styles.figure}>
      {hasExpenses ? 'Gastos' : 'Ingresos'}
      <strong>
        <Amount cents={hasExpenses ? expenses : income} />
      </strong>
      {others
        .filter(([, cents]) => cents > 0)
        .map(([name, cents]) => (
          <div key={name}>
            {name} <Amount cents={cents} />
          </div>
        ))}
      {count(movements.length, 'movimiento', 'movimientos')} ·{' '}
      {first === last
        ? formatShortDay(last)
        : `del ${formatShortDay(first)} al ${formatShortDay(last)}`}
    </div>
  )
}

type SpendingProps = { movements: SavedMovement[]; names: Map<string, string> }

function Spending({ movements, names }: SpendingProps) {
  const spending = spendingByCategory(movements)
  // Con una sola ya lo dice el total.
  if (spending.length < 2) return null
  return (
    <section>
      <h2>En qué</h2>
      <ul>
        {spending.map(([id, cents]) => (
          <li key={id} className={styles.row}>
            <span className={styles.name}>{names.get(id) ?? 'Sin categoría'}</span>
            <strong>
              <Amount cents={cents} />
            </strong>
          </li>
        ))}
      </ul>
    </section>
  )
}
