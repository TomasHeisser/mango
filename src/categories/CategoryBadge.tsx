import { IconDots } from '@tabler/icons-react'
import { Badge } from '../shared/Badge.tsx'
import type { Category } from './category.ts'
import { iconOf } from './icons.ts'

export function CategoryBadge({ category }: { category: Category | undefined }) {
  const Icon = category ? iconOf(category) : IconDots
  return (
    <Badge>
      <Icon />
    </Badge>
  )
}
