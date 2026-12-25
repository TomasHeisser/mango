# 0007. Leer y escribir Excel sin dependencias

**Estado:** aceptada.

## Contexto
Mango importa el historial desde un `.xlsx` (CU-25) y exporta sus datos en el mismo formato (CU-27).

## Decisión
Código propio, limitado a lo que hace falta: valores de celdas, textos, fechas y fórmulas simples. No lee estilos, gráficos ni macros.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Código propio** | Unas 250 líneas; el navegador ya sabe descomprimir y leer XML; se puede reutilizar en el respaldo de Drive | Lo mantenemos nosotros y no cubre todo el formato |
| SheetJS | El más completo | La versión publicada en npm quedó sin actualizar y tiene vulnerabilidades conocidas |
| ExcelJS | Conocido | Pesa más que toda la app y arrastra muchas dependencias |

## Consecuencias
- Un archivo dañado, demasiado grande o que se expande de más se rechaza antes de mostrar nada.
- De las fórmulas se lee el último resultado guardado. Nunca se ejecutan.
- Los archivos que se escriben van sin comprimir: ocupan más, pero el mismo código funciona en el navegador y en Google Apps Script.
