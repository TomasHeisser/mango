import type { Category } from '../categories/category.ts'
import type { SavedClosing } from '../control/closing.ts'
import type { StoredMovement } from '../data/store.ts'
import { methodNames } from '../movements/movement.ts'
import type { SavedDebt, SavedPerson } from '../people/debts.ts'
import type { SavedDollarEntry, SavedPlan } from '../plans/plans.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import type { SavedTag } from '../tags/tags.ts'

/** Todos los datos de una persona. */
export type Backup = {
  movements: StoredMovement[]
  categories: Category[]
  recurring: SavedRecurring[]
  closings: SavedClosing[]
  people: SavedPerson[]
  debts: SavedDebt[]
  plans: SavedPlan[]
  dollars: SavedDollarEntry[]
  tags: SavedTag[]
}

/*
 * El formato del archivo: lo usan la exportación, la restauración y el respaldo en Drive. Si cambia
 * una columna, los archivos anteriores se tienen que poder seguir leyendo.
 */
export const SHEETS = {
  help: 'Leer primero',
  summary: 'Resumen',
  byCategory: 'Por categoría',
  movements: 'Movimientos',
  categories: 'Categorías',
  recurring: 'Fijos',
  closings: 'Cierres',
  people: 'Personas',
  debts: 'Deudas',
  plans: 'Planes',
  dollars: 'Dólares',
  tags: 'Etiquetas',
} as const

export const COLUMNS = {
  movements: [
    'Fecha',
    'Tipo',
    'Categoría',
    'Descripción',
    'Monto',
    'Medio',
    'Estado',
    'Origen',
    'Cargado',
    'Fijo',
    'Código de categoría',
    'Código',
    'Parte de otros',
    'Fecha de compra',
    'Cuota',
    'Cuotas',
    'Compra',
    'Dólares',
    'Plan',
    'Etiquetas',
    'Códigos de etiquetas',
  ],
  categories: ['Nombre', 'Tipo', 'Grupo', 'Orden', 'Archivada', 'Código'],
  recurring: [
    'Nombre',
    'Tipo',
    'Categoría',
    'Monto',
    'Medio',
    'Cada cuántos meses',
    'Primer mes',
    'Último mes',
    'Día',
    'Orden',
    'En pausa',
    'Código de categoría',
    'Código',
    'Dividido con',
    'Códigos de división',
  ],
  closings: [
    'Mes',
    'Saldo inicial',
    'Efectivo',
    'Banco',
    'Deudas',
    'Tarjeta de otros',
    'Del mes siguiente',
    'De la planilla',
    'Esperado',
    'Real',
    'Diferencia',
  ],
  people: ['Nombre', 'Neto', 'Código', 'WhatsApp', 'Paga junto con'],
  debts: [
    'Fecha',
    'Persona',
    'Descripción',
    'Monto',
    'Cerrada',
    'Movimiento',
    'Código de persona',
    'Código',
    'Medio del pago',
  ],
  plans: [
    'Nombre',
    'Moneda',
    'Total',
    'Pagado',
    'Falta',
    'Categoría',
    'Código de categoría',
    'Código',
  ],
  dollars: ['Fecha', 'Dólares', 'Descripción', 'Plan', 'Código'],
  tags: ['Nombre', 'Archivada', 'Código'],
} as const

export const NAMES = {
  kind: { expense: 'Gasto', income: 'Ingreso' },
  method: methodNames,
  currency: { ARS: 'Pesos', USD: 'Dólares' },
  status: { confirmed: 'Confirmado', pending: 'Pendiente', skipped: 'Omitido' },
} as const

export const YES = 'Sí'
export const NO = 'No'
