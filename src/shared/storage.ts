/**
 * Pide que el navegador no borre los datos de Mango cuando le falta espacio: puede haber cambios que
 * todavía no llegaron al servidor. Si no lo concede, todo sigue igual.
 */
export function keepStorage() {
  // No existe en navegadores viejos ni fuera de una conexión segura.
  navigator.storage?.persist?.().catch(() => {})
}
