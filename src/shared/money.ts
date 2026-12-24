const CENTS_PER_PESO = 100

const wholePesos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
})

const pesosWithCents = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
})

/**
 * Convierte un monto en centavos al formato argentino: `$ 12.500` o `$ 12.500,50`.
 * Los montos se guardan como centavos enteros para evitar errores de redondeo.
 */
export function formatMoney(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    // Sin incluir el valor: los errores no deben exponer montos.
    throw new RangeError('El monto debe ser una cantidad entera de centavos')
  }

  const formatter = cents % CENTS_PER_PESO === 0 ? wholePesos : pesosWithCents

  // Sumar 0 convierte -0 en 0, que si no se mostraría como "-$ 0".
  return formatter.format(cents / CENTS_PER_PESO + 0)
}
