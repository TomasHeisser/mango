import { shareText } from '../shared/share.ts'
import { type Debt, toMessage } from './debts.ts'

/** Como texto, para mandarla por WhatsApp u otra app. Si no se puede compartir, se copia. */
export async function share(debts: Debt[]) {
  await shareText(toMessage(debts), 'Texto copiado')
}
