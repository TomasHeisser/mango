const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
  return value
})

/** La suma de control que exige el formato, para detectar un archivo dañado. */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0)
  return (crc ^ 0xffffffff) >>> 0
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Response(bytes).body?.pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream ?? null).arrayBuffer())
}

/** Números de 2 o 4 bytes, del menos al más significativo. */
function pack(...fields: [size: 2 | 4, value: number][]): Uint8Array {
  const bytes = new Uint8Array(fields.reduce((total, [size]) => total + size, 0))
  const view = new DataView(bytes.buffer)
  let at = 0
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true)
    else view.setUint32(at, value, true)
    at += size
  }
  return bytes
}

const VERSION = 20
const UTF8 = 0x0800
const DEFLATED = 8
// El 1 de enero de 1980: la fecha verdadera no hace falta, y así el mismo contenido da el mismo archivo.
const DATE = 0x21

/** Junta varios textos en un .zip. */
export async function writeZip(
  files: [name: string, content: string][],
): Promise<Uint8Array<ArrayBuffer>> {
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const index: Uint8Array[] = []
  let start = 0
  for (const [name, content] of files) {
    const path = encoder.encode(name)
    const bytes = encoder.encode(content)
    const data = await deflate(bytes)
    const common: [2 | 4, number][] = [
      [2, VERSION],
      [2, UTF8],
      [2, DEFLATED],
      [2, 0],
      [2, DATE],
      [4, crc32(bytes)],
      [4, data.length],
      [4, bytes.length],
      [2, path.length],
      [2, 0],
    ]
    const header = pack([4, 0x04034b50], ...common)
    parts.push(header, path, data)
    index.push(
      pack([4, 0x02014b50], [2, VERSION], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, start]),
      path,
    )
    start += header.length + path.length + data.length
  }
  const indexSize = index.reduce((total, { length }) => total + length, 0)
  const end = pack(
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, indexSize],
    [4, start],
    [2, 0],
  )
  const zip = new Uint8Array(start + indexSize + end.length)
  let at = 0
  for (const part of [...parts, ...index, end]) {
    zip.set(part, at)
    at += part.length
  }
  return zip
}
