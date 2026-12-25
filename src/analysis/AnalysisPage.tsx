import { useCategories } from '../categories/useCategories.ts'
import { useMarket } from '../market/useMarket.ts'
import { watchAll } from '../movements/store.ts'
import { Page } from '../navigation/Page.tsx'
import { useWatched } from '../shared/useWatched.ts'
import { Months } from './Months.tsx'

export function AnalysisPage({ userId }: { userId: string }) {
  const movements = useWatched(watchAll, userId)
  const categories = useCategories(userId)
  const market = useMarket()

  let content = null
  if (movements === 'error' || categories === 'error') {
    content = <p>No pudimos leer tus movimientos. Cerrá Mango y volvé a abrirlo.</p>
  } else if (movements && categories) {
    content = <Months movements={movements} categories={categories} market={market} />
  }

  return <Page title="Análisis">{content}</Page>
}
