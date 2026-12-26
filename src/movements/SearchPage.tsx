import { Fragment, useEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { today } from '../shared/dates.ts'
import { type SavedTag, tagNames } from '../tags/tags.ts'
import { useOptionalTags } from '../tags/useTags.ts'
import { type Change, ChangeResults } from './ChangeResults.tsx'
import { MovementRow } from './MovementRow.tsx'
import listStyles from './MovementsPage.module.css'
import { SearchFilters } from './SearchFilters.tsx'
import styles from './SearchPage.module.css'
import { type Filters, isNarrowed, noFilters, search, totalsOf } from './search.ts'
import { type SavedMovement, watchAll } from './store.ts'

const PAGE = 50

// La última búsqueda, para encontrarla igual al volver de corregir un resultado. Queda solo en
// memoria: en la dirección, lo que se busca terminaría en el historial del navegador.
let lastFilters: Filters | undefined

type Result = { movements: SavedMovement[]; fromServer: boolean }

export function SearchPage({ userId }: { userId: string }) {
  const categories = useCategories(userId)
  const tags = useOptionalTags(userId)
  const [result, setResult] = useState<Result | 'error'>()
  const isBack = useNavigationType() === 'POP'
  // Al tocar una categoría en Mes se llega con la búsqueda ya armada.
  const given: Filters = useLocation().state?.filters ?? noFilters
  const [filters, setFilters] = useState((isBack && lastFilters) || given)
  const [visible, setVisible] = useState(PAGE)

  function change(next: Filters) {
    setFilters(next)
    // Con otra búsqueda, la lista vuelve a empezar corta.
    setVisible(PAGE)
  }

  useEffect(() => {
    lastFilters = filters
  }, [filters])

  useEffect(
    () =>
      watchAll(
        userId,
        (movements, fromServer) => setResult({ movements, fromServer }),
        () => setResult('error'),
      ),
    [userId],
  )

  return (
    <Page title="Buscar" back="/movimientos">
      {result === 'error' || categories === 'error' ? (
        <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        categories && (
          <div className={styles.page}>
            <SearchFilters
              categories={categories}
              tags={tags}
              filters={filters}
              onChange={change}
            />
            {!isNarrowed(filters) && (
              <p className={styles.start}>
                Escribí qué buscás, o elegí una categoría, un período o un monto en Más filtros.
              </p>
            )}
            {result && isNarrowed(filters) && (
              <Results
                {...result}
                userId={userId}
                filters={filters}
                categories={categories}
                tags={tags}
                visible={visible}
                onMore={() => setVisible(visible + PAGE)}
              />
            )}
          </div>
        )
      )}
    </Page>
  )
}

type ResultsProps = Result & {
  userId: string
  filters: Filters
  categories: Category[]
  tags: SavedTag[]
  /** Cuántos se muestran: dibujar miles de una vez haría lenta la escritura. */
  visible: number
  onMore: () => void
}

function Results({
  userId,
  movements,
  fromServer,
  filters,
  categories,
  tags,
  visible,
  onMore,
}: ResultsProps) {
  const [changing, setChanging] = useState<Change>()
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  const found = search(movements, filters, names, tags, today())
  const { expenses, income, toPay, toCollect } = totalsOf(found)

  return (
    <>
      <div role="status" className={styles.totals}>
        {found.length === 0 ? (
          <p>
            {movements.length === 0
              ? 'No encontramos ningún movimiento cargado.'
              : 'No hay movimientos con esa búsqueda.'}
          </p>
        ) : (
          <p>
            {found.length === 1 ? '1 resultado' : `${found.length} resultados`}
            <Totals
              items={[
                ['Gastos', expenses],
                ['Ingresos', income],
              ]}
            />
          </p>
        )}
        {toPay + toCollect > 0 && (
          <p className={styles.muted}>
            Pendientes, aparte
            <Totals
              items={[
                ['Falta pagar', toPay],
                ['Falta cobrar', toCollect],
              ]}
            />
          </p>
        )}
        {!fromServer && (
          <p className={`${styles.muted} ${styles.late}`}>
            Buscamos en lo que hay en este dispositivo. Con conexión puede haber más.
          </p>
        )}
      </div>
      {found.length > 0 && !changing && (
        <div className={styles.together}>
          <button type="button" className={styles.change} onClick={() => setChanging('tag')}>
            Etiquetar
          </button>
          <button type="button" className={styles.change} onClick={() => setChanging('category')}>
            Cambiar categoría
          </button>
        </div>
      )}
      {found.length > 0 && changing && (
        <ChangeResults
          userId={userId}
          what={changing}
          movements={found}
          categories={categories}
          tags={tags}
          onClose={() => setChanging(undefined)}
        />
      )}
      {found.length > 0 && !changing && (
        <div className={listStyles.days}>
          <ul>
            {found.slice(0, visible).map((movement) => (
              <li key={movement.id}>
                <MovementRow
                  movement={movement}
                  category={categories.find(({ id }) => id === movement.categoryId)}
                  tags={tagNames(tags, movement.tagIds)}
                  isResult
                />
              </li>
            ))}
          </ul>
          {found.length > visible && (
            <button type="button" className={styles.more} onClick={onMore}>
              Mostrar más
            </button>
          )}
        </div>
      )}
    </>
  )
}

/** Solo los que tienen algo, y sin separar un nombre de su monto al cambiar de línea. */
function Totals({ items }: { items: [name: string, cents: number][] }) {
  return items
    .filter(([, cents]) => cents > 0)
    .map(([name, cents]) => (
      <Fragment key={name}>
        {' · '}
        <span className={styles.total}>
          {name} <Amount cents={cents} />
        </span>
      </Fragment>
    ))
}
