/**
 * Se ejecuta antes de cada archivo de pruebas. React avisa por la consola cuando dos piezas comparten
 * su clave, y puede dejar a la vista una que ya no corresponde: acá ese aviso es un error.
 */
// biome-ignore lint/suspicious/noConsole: se reemplaza para detectar ese aviso.
const original = console.error

console.error = (...args: unknown[]) => {
  if (String(args[0]).includes('same key')) {
    throw new Error(`Dos piezas comparten la clave ${String(args[1])}`)
  }
  original(...args)
}

// jsdom no dibuja, así que no tiene a dónde desplazarse.
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView = () => {}
