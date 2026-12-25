# 0008. Dólar blue e inflación

**Estado:** aceptada al integrar este cambio.

## Contexto
Comparar montos de distintas épocas necesita la inflación de cada mes y la cotización del dólar blue de cada día (CU-24 y CU-37).

## Decisión
Leerlos de [ArgentinaDatos](https://argentinadatos.com), directo desde el dispositivo, y guardar ahí la última respuesta.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **ArgentinaDatos** | Gratuita, sin clave, con el historial completo de los dos datos | La mantiene una persona: puede dejar de funcionar |
| INDEC y otra fuente para el blue | La inflación sería la oficial | Dos formatos para mantener, y el blue no tiene fuente oficial |
| Un servidor propio que los copie | No depende de la fuente en cada consulta | Suma costo y mantenimiento |

## Consecuencias
- La fuente recibe solo un pedido público, igual para todos: ni montos, ni cuentas, ni desde qué página se pide. Como cualquier sitio, puede ver la dirección IP.
- Lo que responde se trata como no confiable: se leen fechas y números con la forma esperada, y el resto se descarta.
- Ningún monto guardado depende de estos datos. Si la fuente falla, se usa lo último descargado y la pantalla dice de cuándo es.
- La política de seguridad del sitio permite conectarse solo a esa dirección, además de Firebase.
