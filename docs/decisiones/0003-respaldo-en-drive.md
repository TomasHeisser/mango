# 0003. Respaldo diario en Drive con Apps Script

**Estado:** propuesta. Se valida con una prueba técnica en la etapa 1.

## Contexto
Hace falta una copia legible fuera de Firebase, que se actualice sin que nadie se acuerde.

## Decisión
Un script de Google Apps Script, en la cuenta del dueño del proyecto, lee los datos una vez por día y actualiza una planilla de respaldo.

El respaldo y la exportación manual comparten un mismo formato, con la estructura de la planilla original y fórmulas que funcionan. Es más trabajo que volcar una tabla simple, pero permite seguir a mano si algún día se deja la app.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Apps Script programado** | Corre aunque la app esté cerrada; gratis; la app no necesita permisos sobre Drive | Se configura por cuenta: sirve para el dueño, no para otros usuarios |
| La app escribe en Drive | Serviría para todos los usuarios | El permiso vence y hay que renovarlo desde la app; no corre si está cerrada |
| Solo exportar a mano | Lo más simple | Depende de acordarse |

## Consecuencias
- La exportación manual existe igual, y es la opción para otros usuarios.
- La copia diaria se sobrescribe. Una copia mensual protege contra errores que lleguen al respaldo.
