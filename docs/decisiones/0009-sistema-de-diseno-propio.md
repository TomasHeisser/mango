# 0009. Sistema de diseño propio

**Estado:** aceptada al integrar este cambio. Documenta algo que se usa desde la etapa 0.

## Contexto
La interfaz tiene que verse bien en iPhone, Mac y Windows, en claro y oscuro, y poder cambiar de aspecto sin tocar cada pantalla.

## Decisión
Estilos propios con CSS Modules y una sola fuente de valores, `src/styles/tokens.css`. Las piezas que se repiten (botones, campos, filas, avisos) se definen una vez en `src/shared/`. De afuera solo vienen los dibujos y la letra, que se publica junto con Mango.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Propio** | Pocas dependencias, y cada medida se puede explicar | Hay que resolver a mano la accesibilidad de cada pieza |
| Tailwind | Rápido y muy usado | El aspecto queda repartido entre las pantallas: cambiarlo obliga a recorrerlas |
| Una librería de componentes | Trae la accesibilidad resuelta | Pesa más, y parecerse a una app del teléfono exige pisar sus estilos |

## Consecuencias
- El aspecto cambió por completo más de una vez modificando sobre todo ese archivo y las piezas compartidas.
- Donde el navegador ya da un control (fecha, lista, botones de opción) se usa ese, con otro aspecto: así conserva el teclado y el lector de pantalla.
- Una prueba lee `tokens.css` y falla si un color no llega al contraste mínimo, en claro o en oscuro.
- Los criterios están en la [guía de diseño](../diseno.md), y lo que sirve para otras apps, en [patrones](../patrones.md).
