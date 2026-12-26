import { IconChevronDown, IconChevronRight } from '@tabler/icons-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { type Category, type Family, groups } from '../categories/category.ts'
import { familyIcons, iconOf } from '../categories/icons.ts'
import { filtersFor } from '../movements/search.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { Badge } from '../shared/Badge.tsx'
import type { Month } from '../shared/dates.ts'
import { Heading } from '../shared/Heading.tsx'
import { useRemembered } from '../shared/remembered.ts'
import styles from './ByGroup.module.css'
import { groupSpending, type Summary } from './summary.ts'

const names = new Map<string, string>(groups)

type ByGroupProps = { month: Month; summary: Summary; categories: Category[] }

/** Cómo se reparte lo gastado. Cada grupo se abre, y cada categoría lleva a sus gastos. */
export function ByGroup({ month, summary: { byCategory, expenses }, categories }: ByGroupProps) {
  // Al volver de mirar una categoría, su grupo sigue abierto.
  const [opened, setOpened] = useRemembered<Family | undefined>('month-group', undefined)
  const byId = new Map(categories.map((category) => [category.id, category]))
  const nameOf = (id: string) => byId.get(id)?.name ?? 'Sin categoría'
  const spending = groupSpending(byCategory, byId)
  if (spending.length === 0) return null
  // Si el grupo abierto no tiene gastos este mes, ninguno queda apagado.
  const current = spending.some(({ family }) => family === opened) ? opened : undefined
  const percentOf = (cents: number) => `${Math.round((cents / expenses) * 100) || '<1'} %`

  return (
    <section className={styles.spending}>
      <Heading total={<Amount cents={expenses} isPrivate />}>Gastos por categoría</Heading>
      <div className={styles.card}>
        {/* Los mismos porcentajes están escritos debajo. */}
        <div className={styles.bar} data-focused={current !== undefined} aria-hidden="true">
          {spending.map(({ family, cents }) => (
            <span
              key={family}
              data-tone={family}
              data-current={family === current || undefined}
              style={{ '--share': cents } as CSSProperties}
            />
          ))}
        </div>
        <ul className={styles.groups}>
          {spending.map(({ family, cents, categories: ofGroup }) => {
            const Icon = familyIcons[family]
            const isOpen = family === current
            return (
              <li key={family}>
                <button
                  type="button"
                  className={styles.group}
                  aria-expanded={isOpen}
                  onClick={() => setOpened(isOpen ? undefined : family)}
                >
                  <Badge tone={family}>
                    <Icon />
                  </Badge>
                  <span className={styles.name}>
                    {names.get(family)}
                    <span className={styles.inside}>
                      {ofGroup.map(({ categoryId }) => nameOf(categoryId)).join(', ')}
                    </span>
                  </span>
                  <span className={styles.amount}>
                    <Amount cents={cents} />
                    <span className={styles.percent}>{percentOf(cents)}</span>
                  </span>
                  <IconChevronDown aria-hidden="true" size={20} />
                </button>
                {isOpen && (
                  <ul className={styles.categories}>
                    {ofGroup.map(({ categoryId, cents }) => {
                      const category = byId.get(categoryId)
                      const CategoryIcon = category ? iconOf(category) : Icon
                      return (
                        <li key={categoryId}>
                          <Link
                            to="/movimientos/buscar"
                            state={{ ...fromHere, filters: filtersFor(month, categoryId) }}
                            className={`${styles.category} pressable-row`}
                            data-tone={family}
                          >
                            <CategoryIcon aria-hidden="true" size={20} />
                            <span className={styles.categoryName}>{nameOf(categoryId)}</span>
                            <Amount cents={cents} />
                            <IconChevronRight aria-hidden="true" size={20} />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
