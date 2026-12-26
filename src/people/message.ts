import { type Day, today } from '../shared/dates.ts'
import { moneyToText } from '../shared/money.ts'
import { type Debt, netOf, type Person } from './debts.ts'

/** `25/12`, y con el año si no es el actual. */
function shortDate(day: Day): string {
  const [year, month, date] = day.split('-') as [string, string, string]
  const isThisYear = year === today().slice(0, 4)
  return `${date}/${month}${isThisYear ? '' : `/${year.slice(2)}`}`
}

/** `-10.000`: sin el signo $, que se repetiría en cada renglón. */
const short = (cents: number) => `${cents < 0 ? '-' : ''}${moneyToText(Math.abs(cents))}`

/**
 * La lista abierta de una persona como texto, para mandársela:
 *
 *     Ana:
 *     20/12 44.000 regalos
 *     25/12 -10.000 peluche
 *     Total: 34.000
 *
 * Está escrita para quien la recibe: incluye solo lo suyo, y lo que ya pagó figura restando.
 */
export function toMessage({ name }: Person, debts: Debt[]): string {
  const open = debts
    .filter(({ closedOn }) => closedOn === undefined)
    .toSorted((a, b) => a.date.localeCompare(b.date))
  const net = netOf(open)
  // Si soy yo quien debe, los signos se dan vuelta para que el total quede en positivo.
  const sign = net < 0 ? -1 : 1
  const lines = open.map(({ date, note, cents }) =>
    [shortDate(date), short(cents * sign), note].filter(Boolean).join(' '),
  )
  const total = short(net * sign)
  const ending =
    net === 0 ? 'Total: 0, estamos a mano' : `Total${net < 0 ? ' que te debo' : ''}: ${total}`
  return [`${name}:`, ...lines, ending].join('\n')
}

/**
 * Abre WhatsApp con el mensaje escrito, que se manda recién al tocar enviar. Con el número va
 * directo al chat; sin él, se elige a quién.
 */
export const whatsappLink = ({ phone = '' }: Person, text: string) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
