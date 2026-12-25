# 0003. Respaldo diario en Drive con Apps Script

**Estado:** propuesta. El script está programado y probado con un Google simulado. Falta la prueba en la cuenta real, que necesita la autorización del dueño.

## Contexto
Hace falta una copia legible fuera de Firebase, que se actualice sin que nadie se acuerde.

## Decisión
Un script de Google Apps Script, en la cuenta del dueño del proyecto, lee los datos una vez por día y actualiza una planilla de respaldo.

El respaldo y la exportación manual comparten un mismo formato (CU-27), pensado para restaurar la base y para poder seguir a mano. No replica la planilla histórica: tenía una hoja por mes, y eso obliga a duplicar fórmulas y dificulta comparar meses.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Apps Script programado** | Corre aunque la app esté cerrada; gratis; la app no necesita permisos sobre Drive | Se configura por cuenta: sirve para el dueño, no para otros usuarios |
| La app escribe en Drive | Serviría para todos los usuarios | El permiso vence y hay que renovarlo desde la app; no corre si está cerrada |
| Solo exportar a mano | Lo más simple | Depende de acordarse |

## Consecuencias
- Los demás usuarios no tienen respaldo en Drive. Sus datos están en Firebase, vuelven con el login y se pueden exportar a mano. Dárselo implicaría pedirles permisos sobre su Drive o guardar sus datos en el Drive de otra persona.
- El script y la app comparten el código que arma la planilla, así que el respaldo se restaura igual que una exportación.
- Si de golpe hay menos de la mitad de los movimientos, el respaldo no se actualiza: un error en la app no debe borrar la copia que serviría para arreglarlo.
- La copia diaria se sobrescribe. Una copia mensual protege contra errores que lleguen al respaldo.
