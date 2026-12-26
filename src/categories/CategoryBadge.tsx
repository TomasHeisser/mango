import { IconDots } from '@tabler/icons-react'
import { Badge } from '../shared/Badge.tsx'
import { type Category, familyOf } from './category.ts'
import { iconOf } from './icons.ts'

export function CategoryBadge({ category }: { category: Category | undefined }) {
  const Icon = category ? iconOf(category) : IconDots
  return (
    <Badge tone={category && familyOf(category.group)}>
      <Icon />
    </Badge>
  )
}
