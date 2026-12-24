import { type Category, groups } from './category.ts'

/** Las categorías dentro de una lista desplegable, separadas por grupo. */
export function CategoryOptions({ categories }: { categories: Category[] }) {
  const sorted = [...categories].sort(
    (a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order,
  )
  return groups.map(([group, title]) => {
    const ofGroup = sorted.filter((category) => category.group === group)
    return (
      ofGroup.length > 0 && (
        <optgroup key={group} label={title}>
          {ofGroup.map(({ id, name, archived }) => (
            <option key={id} value={id}>
              {name}
              {archived && ' (archivada)'}
            </option>
          ))}
        </optgroup>
      )
    )
  })
}
