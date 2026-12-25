/*
 * Un .xlsx es un .zip con archivos XML adentro. El navegador ya sabe descomprimir, así que alcanza con
 * leer el índice. Ver docs/decisiones/0007-excel-sin-dependencias.md.
 */

const END = 0x06054b50
const ENTRY = 0x02014b50
const END_SIZE = 22
const STORED = 0
const DEFLATED = 8

/** Un archivo chico puede descomprimirse en uno enorme para colgar la app. */
const MAX_UNZIPPED = 50_000_000

export class BadFile extends Error {}

/** Los archivos de un .zip, para abrir solo los que hagan falta. */
export function openZip(bytes: Uint8Array): (name: string) => Promise<string | undefined> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const entries = readIndex(bytes, view)
  let unzipped = 0

  return async (name) => {
    const entry = entries.get(name)
    if (!entry) return undefined
    const { method, start, size } = entry
    // Los datos empiezan después de un encabezado propio, que puede medir distinto al del índice.
    const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true)
    const data = bytes.slice(from, from + size)
    if (method !== STORED && method !== DEFLATED) throw new BadFile('Compresión desconocida')

    const body = new Response(data).body
    if (!body) return ''
    const stream =
      method === STORED ? body : body.pipeThrough(new DecompressionStream('deflate-raw'))
    const decoder = new TextDecoder()
    const reader = stream.getReader()
    let text = ''
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      unzipped += part.value.length
      if (unzipped > MAX_UNZIPPED) throw new BadFile('El archivo es demasiado grande')
      text += decoder.decode(part.value, { stream: true })
    }
    return text + decoder.decode()
  }
}

type Entry = { method: number; start: number; size: number }

function readIndex(bytes: Uint8Array, view: DataView): Map<string, Entry> {
  let end = bytes.length - END_SIZE
  while (end >= 0 && view.getUint32(end, true) !== END) end -= 1
  if (end < 0) throw new BadFile('No es un archivo .xlsx')

  const entries = new Map<string, Entry>()
  let at = view.getUint32(end + 16, true)
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    if (view.getUint32(at, true) !== ENTRY) throw new BadFile('El archivo está dañado')
    const nameSize = view.getUint16(at + 28, true)
    entries.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameSize)), {
      method: view.getUint16(at + 10, true),
      size: view.getUint32(at + 20, true),
      start: view.getUint32(at + 42, true),
    })
    at += 46 + nameSize + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return entries
}
