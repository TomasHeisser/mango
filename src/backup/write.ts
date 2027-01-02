/*
 * También corre en Google Apps Script, para el respaldo en Drive: no usar nada propio del navegador ni
 * funciones muy nuevas de JavaScript.
 */
import { groups } from '../categories/category.ts'
import { balanceOf } from '../control/closing.ts'
import { summarize } from '../month/summary.ts'
import type { Movement } from '../movements/movement.ts'
import { netByPerson } from '../people/debts.ts'
import { paidOf } from '../plans/plans.ts'
import { splitFromText } from '../recurring/savedSplit.ts'
import { addMonths, type Day, formatShortDay, type Month, monthOf } from '../shared/dates.ts'
import { tagNames } from '../tags/tags.ts'
import { columnName, type OutCell, type OutSheet } from '../xlsx/write.ts'
import { type Backup, COLUMNS, NAMES, NO, SHEETS, YES } from './backup.ts'

/** Los meses que ya quedan preparados en los resúmenes, por si hay que seguir a mano. */
const MONTHS_AHEAD = 12

/** El respaldo completo: sirve para restaurar Mango y para seguir a mano sin la app. */
export function toSheets(backup: Backup, now: Day): OutSheet[] {
  const months = monthsOf(backup, now)
  return [
    writeHelp(now),
    writeSummary(backup, months),
    writeByCategory(backup, months),
    writeMovements(backup),
    writeCategories(backup),
    writeRecurring(backup),
    writeClosings(backup),
    writePeople(backup),
    writeDebts(backup),
    writePlans(backup),
    writeDollars(backup),
    writeTags(backup),
  ]
}

function writeHelp(now: Day): OutSheet {
  const {
    summary,
    byCategory,
    movements,
    categories,
    recurring,
    closings,
    people,
    debts,
    plans,
    dollars,
    tags,
  } = SHEETS
  return {
    name: SHEETS.help,
    widths: [18, 100],
    // Sin filas vacías ni sueltas: algunas vistas previas dejan de mostrar lo que sigue.
    rows: [
      ['Mango', `Respaldo del ${formatShortDay(now)}`],
      [summary, 'Una fila por mes. Se calcula solo a partir de Movimientos.'],
      [byCategory, 'Cuánto se gastó en cada categoría, mes por mes. También se calcula solo.'],
      [movements, 'Todos los gastos e ingresos. Es la única hoja que hay que completar.'],
      [categories, 'Las categorías que se pueden usar.'],
      [recurring, 'Lo que se paga o se cobra todos los meses.'],
      [closings, 'Cuánto había al cerrar cada mes. La Diferencia es lo que no se identificó.'],
      [people, 'Cuánto te debe cada persona, o cuánto le debés si es negativo.'],
      [debts, 'El detalle por persona. Lo que tiene fecha en Cerrada ya se saldó.'],
      [plans, 'Lo que se devuelve de a poco: cuánto se pagó y cuánto falta.'],
      [dollars, 'Cambios en los dólares ahorrados que no son compras ni ventas.'],
      [tags, 'Para agrupar movimientos. En cada uno van sus nombres, separados con comas.'],
      ['Seguir a mano', `Agregá una fila al final de ${movements}, desde Fecha hasta Estado.`],
      ['Monto', 'Va siempre en positivo: si entra o sale lo dice el Tipo.'],
      ['Dividido', 'En algo compartido, el Monto es solo tu parte.'],
      ['Estado', 'Lo Pendiente figura aparte y lo Omitido no suma.'],
      ['Otras columnas', 'Quedan vacías. Las completa Mango.'],
      ['Volver a Mango', 'En la app, andá a Ajustes > Datos y elegí este archivo.'],
    ],
  }
}

/** Desde el primer mes con datos, sin saltear ninguno. */
function monthsOf({ movements, closings }: Backup, now: Day): Month[] {
  const current = monthOf(now)
  const used = [
    current,
    ...movements.map(({ date }) => monthOf(date)),
    ...closings.map(({ id }) => id),
  ].sort()
  const first = used[0] ?? current
  const last = addMonths(used[used.length - 1] ?? current, MONTHS_AHEAD)
  const months: Month[] = []
  for (let month = first; month <= last; month = addMonths(month, 1)) months.push(month)
  return months
}

const column = (name: (typeof COLUMNS.movements)[number]) => {
  const letter = columnName(COLUMNS.movements.indexOf(name))
  return `${SHEETS.movements}!$${letter}:$${letter}`
}

/** La suma de los montos de un mes que cumplen varias condiciones. El mes está en la columna A. */
function sumOf(row: number, ...conditions: [Parameters<typeof column>[0], string][]): string {
  const all = [
    `${column('Fecha')},">="&$A${row}`,
    `${column('Fecha')},"<"&EDATE($A${row},1)`,
    ...conditions.map(([name, value]) => `${column(name)},${value}`),
  ]
  return `SUMIFS(${column('Monto')},${all.join(',')})`
}

const { kind: KIND, method: METHOD, status: STATUS } = NAMES
const quoted = (text: string) => `"${text}"`

const inMonth = (movements: Movement[], month: Month) =>
  movements.filter(({ date }) => monthOf(date) === month)

function writeSummary({ movements }: Backup, months: Month[]): OutSheet {
  const rows = months.map((month, index): OutCell[] => {
    const row = index + 2
    const sum = (kind: string, status: string) =>
      sumOf(row, ['Tipo', quoted(kind)], ['Estado', quoted(status)])
    const { income, expenses, net, toCollect, toPay } = summarize(inMonth(movements, month))
    return [
      { month },
      { formula: sum(KIND.income, STATUS.confirmed), cents: income },
      { formula: sum(KIND.expense, STATUS.confirmed), cents: expenses },
      { formula: `B${row}-C${row}`, cents: net },
      { formula: sum(KIND.income, STATUS.pending), cents: toCollect },
      { formula: sum(KIND.expense, STATUS.pending), cents: toPay },
    ]
  })
  return {
    name: SHEETS.summary,
    widths: [12, 16, 16, 16, 16, 16],
    rows: [['Mes', 'Ingresos', 'Gastos', 'Neto', 'Falta cobrar', 'Falta pagar'], ...rows],
  }
}

function writeByCategory({ movements, categories }: Backup, months: Month[]): OutSheet {
  const expenses = categories.filter(({ kind }) => kind === 'expense').sort(byOrder)
  // Una archivada puede llamarse igual que otra: van juntas, porque la fórmula busca por nombre.
  const names = [...new Set(expenses.map(({ name }) => name))]
  const nameOf = new Map(expenses.map(({ id, name }) => [id, name]))

  const rows = months.map((month, index): OutCell[] => {
    const totals = new Map<string, number>()
    for (const { categoryId, cents } of summarize(inMonth(movements, month)).byCategory) {
      const name = nameOf.get(categoryId) ?? ''
      totals.set(name, (totals.get(name) ?? 0) + cents)
    }
    const row = index + 2
    return [
      { month },
      ...names.map((name, at) => ({
        formula: sumOf(
          row,
          ['Tipo', quoted(KIND.expense)],
          ['Estado', quoted(STATUS.confirmed)],
          ['Categoría', `${columnName(at + 1)}$1`],
        ),
        cents: totals.get(name) ?? 0,
      })),
    ]
  })
  return {
    name: SHEETS.byCategory,
    widths: [12, ...names.map(() => 16)],
    rows: [['Mes', ...names], ...rows],
  }
}

const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order

function writeMovements({ movements, categories, tags }: Backup): OutSheet {
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  // Del más viejo al más nuevo, así lo que se agrega a mano va al final.
  const sorted = [...movements].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
  )
  return {
    name: SHEETS.movements,
    widths: [12, 10, 22, 36, 16, 14, 12, 30, 24, 12, 12, 12, 16, 16, 8, 8, 12, 12, 12, 24, 24],
    choices: {
      1: Object.values(KIND),
      2: `${SHEETS.categories}!$A$2:$A$500`,
      5: Object.values(METHOD),
      6: Object.values(STATUS),
    },
    rows: [
      [...COLUMNS.movements],
      ...sorted.map((movement): OutCell[] => [
        { day: movement.date },
        KIND[movement.kind],
        names.get(movement.categoryId),
        movement.note,
        { cents: movement.cents },
        METHOD[movement.method],
        STATUS[movement.status],
        movement.origin,
        new Date(movement.createdAt).toISOString(),
        movement.recurringId,
        movement.categoryId,
        movement.id,
        movement.others === undefined ? undefined : { cents: movement.others },
        movement.purchasedOn ? { day: movement.purchasedOn } : undefined,
        movement.installment,
        movement.installments,
        movement.purchaseId,
        movement.usd === undefined ? undefined : { cents: movement.usd },
        movement.planId,
        listed(tagNames(tags, movement.tagIds)),
        listed(movement.tagIds?.filter((id) => tags.some((tag) => tag.id === id))),
      ]),
    ],
  }
}

/** Una lista en una celda, o la celda vacía si no hay nada. */
const listed = (items: string[] = []) => items.join(', ') || undefined

const yesOrNo = (value: boolean) => (value ? YES : NO)

function writeCategories({ categories }: Backup): OutSheet {
  const groupNames = new Map<string, string>(groups)
  return {
    name: SHEETS.categories,
    widths: [24, 10, 14, 8, 10, 24],
    rows: [
      [...COLUMNS.categories],
      ...[...categories]
        .sort(byOrder)
        .map(({ id, name, kind, group, order, archived }): OutCell[] => [
          name,
          KIND[kind],
          groupNames.get(group),
          order,
          yesOrNo(archived),
          id,
        ]),
    ],
  }
}

function writeRecurring({ recurring, categories, people }: Backup): OutSheet {
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  return {
    name: SHEETS.recurring,
    widths: [24, 10, 22, 16, 10, 20, 12, 12, 8, 8, 10, 12, 12, 24, 24],
    rows: [
      [...COLUMNS.recurring],
      ...[...recurring]
        .sort(byOrder)
        .map((one): OutCell[] => [
          one.name,
          KIND[one.kind],
          names.get(one.categoryId),
          { cents: one.cents },
          METHOD[one.method],
          one.every,
          { month: one.start },
          one.end ? { month: one.end } : undefined,
          one.day ?? undefined,
          one.order,
          yesOrNo(one.paused),
          one.categoryId,
          one.id,
          listed(
            splitFromText(one.split ?? '').personIds.flatMap(
              (id) => people.find((person) => person.id === id)?.name ?? [],
            ),
          ),
          one.split === '' ? NO : one.split,
        ]),
    ],
  }
}

function writeClosings({ closings, movements }: Backup): OutSheet {
  const { summary } = SHEETS
  const sorted = [...closings].sort((a, b) => a.id.localeCompare(b.id))
  return {
    name: SHEETS.closings,
    widths: [12, 16, 16, 16, 16, 18, 18, 14, 16, 16, 16],
    rows: [
      [...COLUMNS.closings],
      ...sorted.map((closing, index): OutCell[] => {
        const row = index + 2
        const { id, opening, cash, bank, people, card, ahead, imported } = closing
        const expected = opening + summarize(inMonth(movements, id)).net
        const real = balanceOf(closing)
        return [
          { month: id },
          { cents: opening },
          { cents: cash },
          { cents: bank },
          { cents: people },
          { cents: card },
          { cents: ahead },
          yesOrNo(imported),
          { formula: `B${row}+SUMIFS(${summary}!$D:$D,${summary}!$A:$A,A${row})`, cents: expected },
          { formula: `C${row}+D${row}+E${row}-F${row}-G${row}`, cents: real },
          { formula: `J${row}-I${row}`, cents: real - expected },
        ]
      }),
    ],
  }
}

function writePeople({ people, debts }: Backup): OutSheet {
  const nets = netByPerson(debts)
  const { debts: from } = SHEETS
  return {
    name: SHEETS.people,
    widths: [24, 16, 24, 18, 24],
    rows: [
      [...COLUMNS.people],
      ...people.map(({ id, name, phone, partnerId }, index): OutCell[] => [
        name,
        {
          formula: `SUMIFS(${from}!$D:$D,${from}!$G:$G,C${index + 2},${from}!$E:$E,"")`,
          cents: nets.get(id) ?? 0,
        },
        id,
        phone,
        people.find((one) => one.id === partnerId)?.name,
      ]),
    ],
  }
}

function writeDebts({ people, debts }: Backup): OutSheet {
  const names = new Map(people.map(({ id, name }) => [id, name]))
  const sorted = [...debts].sort((a, b) => a.date.localeCompare(b.date) || (a.id < b.id ? -1 : 1))
  return {
    name: SHEETS.debts,
    widths: [12, 24, 36, 16, 12, 24, 24, 24, 16],
    rows: [
      [...COLUMNS.debts],
      ...sorted.map((debt): OutCell[] => [
        { day: debt.date },
        names.get(debt.personId),
        debt.note,
        { cents: debt.cents },
        debt.closedOn ? { day: debt.closedOn } : undefined,
        debt.movementId,
        debt.personId,
        debt.id,
        debt.method && NAMES.method[debt.method],
      ]),
    ],
  }
}

function writePlans({ plans, movements, dollars, categories }: Backup): OutSheet {
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  const { dollars: from } = SHEETS
  return {
    name: SHEETS.plans,
    widths: [28, 10, 16, 16, 16, 22, 22, 24],
    rows: [
      [...COLUMNS.plans],
      ...plans.map((plan, index): OutCell[] => {
        const row = index + 2
        const paid = paidOf(plan, movements, dollars)
        const payments = (amount: 'Monto' | 'Dólares') =>
          `SUMIFS(${column(amount)},${column('Plan')},H${row},${column('Tipo')},"${KIND.expense}",${column('Estado')},"${STATUS.confirmed}")`
        return [
          plan.name,
          NAMES.currency[plan.currency],
          { cents: plan.total },
          {
            formula:
              plan.currency === 'ARS'
                ? payments('Monto')
                : `${payments('Dólares')}-SUMIFS(${from}!$B:$B,${from}!$D:$D,H${row})`,
            cents: paid,
          },
          { formula: `C${row}-D${row}`, cents: plan.total - paid },
          names.get(plan.categoryId),
          plan.categoryId,
          plan.id,
        ]
      }),
    ],
  }
}

function writeDollars({ dollars }: Backup): OutSheet {
  const sorted = [...dollars].sort((a, b) => a.date.localeCompare(b.date) || (a.id < b.id ? -1 : 1))
  return {
    name: SHEETS.dollars,
    widths: [12, 14, 36, 24, 24],
    rows: [
      [...COLUMNS.dollars],
      ...sorted.map(({ id, date, usd, note, planId }): OutCell[] => [
        { day: date },
        { cents: usd },
        note,
        planId,
        id,
      ]),
    ],
  }
}

function writeTags({ tags }: Backup): OutSheet {
  return {
    name: SHEETS.tags,
    widths: [30, 10, 24],
    rows: [
      [...COLUMNS.tags],
      ...tags.map(({ id, name, archived }): OutCell[] => [name, yesOrNo(archived), id]),
    ],
  }
}
