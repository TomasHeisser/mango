import type { Kind } from '../movements/movement.ts'
import { plain } from '../shared/text.ts'

/** Solo ordenan la elección: no intervienen en ningún cálculo. */
export const groups = [
  ['comida', 'Comida'],
  ['casa', 'Casa'],
  ['transporte', 'Transporte'],
  ['moto', 'Moto'],
  ['auto', 'Auto'],
  ['personal', 'Personal'],
  ['compras', 'Compras'],
  ['ocio', 'Ocio'],
  ['otros', 'Otros'],
  ['ingresos', 'Ingresos'],
] as const
export type Group = (typeof groups)[number][0]

export type Category = {
  id: string
  name: string
  kind: Kind
  group: Group
  order: number
  /** Ya no se ofrece al cargar, pero los movimientos anteriores la conservan. */
  archived: boolean
}

/** Los siete grupos de gastos del resumen: lo de los vehículos se suma a Transporte. */
export type Family = Exclude<Group, 'moto' | 'auto'>
/** De qué color es un dibujo. */
export type Tone = Family | 'persona'

export const familyOf = (group: Group): Family =>
  group === 'moto' || group === 'auto' ? 'transporte' : group

/** El mismo límite está en firestore.rules. */
export const MAX_CATEGORY_NAME = 40

const starters: Record<Group, [id: string, name: string][]> = {
  comida: [
    ['super', 'Supermercado'],
    ['kiosco', 'Kiosco'],
    ['verduleria', 'Verdulería'],
    ['carniceria', 'Carnicería'],
    ['delivery', 'Delivery'],
  ],
  casa: [
    ['alquiler', 'Alquiler'],
    ['luz', 'Luz'],
    ['gas', 'Gas'],
    ['agua', 'Agua'],
    ['internet', 'Internet'],
    ['celular', 'Celular'],
    ['limpieza', 'Limpieza'],
    ['hogar', 'Hogar'],
  ],
  transporte: [
    ['colectivo', 'Colectivo'],
    ['uber', 'Uber'],
    ['nafta', 'Nafta'],
  ],
  // El vehículo va en el nombre porque en las listas no se ve el grupo.
  moto: [
    ['moto-mantenimiento', 'Mantenimiento moto'],
    ['moto-patente', 'Patente moto'],
    ['moto-seguro', 'Seguro moto'],
  ],
  auto: [
    ['auto-mantenimiento', 'Mantenimiento auto'],
    ['auto-patente', 'Patente auto'],
    ['auto-seguro', 'Seguro auto'],
  ],
  personal: [
    ['salud', 'Salud'],
    ['suplementos', 'Suplementos'],
    ['peluqueria', 'Peluquería'],
    ['gimnasio', 'Gimnasio'],
    ['futbol', 'Fútbol'],
    ['padel', 'Pádel'],
    ['estudio', 'Estudio'],
  ],
  compras: [
    ['ropa', 'Ropa'],
    ['tecnologia', 'Tecnología'],
    // Lo que se compra para entrenar. Lo que se paga por jugar va en cada deporte.
    ['articulos-deportivos', 'Artículos deportivos'],
    ['compras-varias', 'Compras varias'],
  ],
  ocio: [
    ['salidas', 'Salidas'],
    ['entretenimiento', 'Entretenimiento'],
    ['suscripciones', 'Suscripciones'],
    ['viajes', 'Viajes'],
  ],
  otros: [
    ['regalos', 'Regalos'],
    ['dolares', 'Dólares'],
    ['deudas', 'Deudas'],
    ['otros-gastos', 'Otros gastos'],
  ],
  ingresos: [
    ['sueldo', 'Sueldo'],
    ['mensualidad', 'Mensualidad'],
    ['ventas', 'Ventas'],
    ['reintegros', 'Reintegros'],
    ['regalos-recibidos', 'Regalos'],
    ['otros-ingresos', 'Otros ingresos'],
  ],
}

/**
 * Categorías con las que empieza cada persona. El id es fijo para que, si dos dispositivos las
 * crean a la vez, escriban lo mismo en lugar de duplicarlas.
 */
export const starterCategories: Category[] = groups
  .flatMap(([group]) => starters[group].map(([id, name]) => ({ id, name, group })))
  .map((category, order) => ({
    ...category,
    kind: kindOf(category.group),
    order,
    archived: false,
  }))

const MAX_FREQUENT = 8

/** Las que se usaron, de la más a la menos usada. Las que empatan conservan su orden. */
export function mostUsed(categories: Category[], uses: Map<string, number>): Category[] {
  const usesOf = ({ id }: Category) => uses.get(id) ?? 0
  return categories
    .filter((category) => usesOf(category) > 0)
    .sort((a, b) => usesOf(b) - usesOf(a) || a.order - b.order)
    .slice(0, MAX_FREQUENT)
}

/**
 * Las que se pueden elegir para un gasto o un ingreso, en el orden definido por la persona.
 * Al corregir un movimiento, su categoría sigue disponible aunque esté archivada.
 */
export function selectable(categories: Category[], kind: Kind, currentId?: string): Category[] {
  return categories
    .filter(({ id, kind: ofKind, archived }) => ofKind === kind && (!archived || id === currentId))
    .sort((a, b) => a.order - b.order)
}

/** El tipo sale del grupo: los ingresos tienen uno solo. */
export function kindOf(group: Group): Kind {
  return group === 'ingresos' ? 'income' : 'expense'
}

/**
 * Por qué no sirve un nombre, o `undefined` si sirve. Dos activas no pueden llamarse igual: al
 * cargar no se sabría cuál es cuál.
 */
export function findNameProblem(
  categories: Category[],
  { id, name, kind }: Pick<Category, 'name' | 'kind'> & { id?: string },
): string | undefined {
  if (!name.trim()) return 'Escribí un nombre'
  if (name.trim().length > MAX_CATEGORY_NAME) return `Usá hasta ${MAX_CATEGORY_NAME} letras`
  const isTaken = categories.some(
    (other) =>
      other.id !== id &&
      !other.archived &&
      other.kind === kind &&
      plain(other.name) === plain(name),
  )
  return isTaken ? 'Ya hay una categoría con ese nombre' : undefined
}
