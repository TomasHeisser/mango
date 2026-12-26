import { IconSearch } from '@tabler/icons-react'
import { Link } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { MonthPicker, useSelectedMonth } from '../month/MonthPicker.tsx'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import buttons from '../shared/buttons.module.css'
import { useOptionalTags } from '../tags/useTags.ts'
import { Days } from './Days.tsx'
import { MonthStatus } from './MonthStatus.tsx'
import { inMonth } from './search.ts'
import { useMonth } from './useMonth.ts'

export function MovementsPage({ userId }: { userId: string }) {
  const selected = useSelectedMonth()
  const { month, movements: all } = useMonth(userId, selected)
  // Los fijos que se omitieron ese mes se ven solo en Mes, donde se pueden recuperar.
  const movements = Array.isArray(all) ? all.filter(({ status }) => status !== 'skipped') : all
  const categories = useCategories(userId)
  const tags = useOptionalTags(userId)

  return (
    <Page
      title="Movimientos"
      lead={<MonthPicker selected={selected} shown={month} />}
      actions={
        <Link
          to="/movimientos/buscar"
          state={{ ...fromHere, filters: inMonth(month) }}
          className={`${buttons.icon} pressable`}
          aria-label="Buscar"
        >
          <IconSearch aria-hidden="true" />
        </Link>
      }
    >
      {Array.isArray(movements) && movements.length > 0 && Array.isArray(categories) ? (
        <Days movements={movements} categories={categories} tags={tags} />
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}
