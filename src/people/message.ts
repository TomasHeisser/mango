import { type Day, today } from '../shared/dates.ts'
import { moneyToText } from '../shared/money.ts'
import { listed } from '../shared/text.ts'
import { netOf, type Person, type SavedDebt, type SavedPerson } from './debts.ts'
import type { Phone } from './phone.ts'
import { linesOf, whoIn } from './together.ts'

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
 * Está escrita para quien la recibe: incluye solo lo suyo, y lo que ya pagó figura restando. Si dos
 * pagan juntas, cada renglón dice de quién es: `25/12 6.800 internet (3.400 cada uno)`.
 */
export function toMessage(people: SavedPerson[], debts: SavedDebt[]): string {
  const lines = linesOf(people, debts)
  const net = netOf(lines)
  // Si soy yo quien debe, los signos se dan vuelta para que el total quede en positivo.
  const sign = net < 0 ? -1 : 1
  const written = lines.map((line) => {
    const who = whoIn(line, (cents) => short(cents * sign))
    return [shortDate(line.date), short(line.cents * sign), line.note, who && `(${who})`]
      .filter(Boolean)
      .join(' ')
  })
  const total = short(net * sign)
  const owing = people.length > 1 ? ' que les debo' : ' que te debo'
  const ending = net === 0 ? 'Total: 0, estamos a mano' : `Total${net < 0 ? owing : ''}: ${total}`
  return [`${listed(people.map(({ name }) => name))}:`, ...written, ending].join('\n')
}

/** A quién mandarle el mensaje. Si las dos tienen número se elige: puede ser a una o a un grupo. */
export function phoneOf(people: Person[]): Phone | undefined {
  const phones = people.flatMap(({ phone }) => phone ?? [])
  return phones.length === 1 ? phones[0] : undefined
}

/**
 * Abre WhatsApp con el mensaje escrito, que se manda recién al tocar enviar. Con el número va
 * directo al chat; sin él, se elige a quién.
 */
export const whatsappLink = (phone: Phone | undefined, text: string) =>
  `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(text)}`
