# 0003. Respaldo diario en Drive con Apps Script

**Estado:** aceptada. La prueba en la cuenta real funcionó: lee la base, crea la planilla y queda programado todos los días.

## Contexto
Hace falta una copia legible fuera de Firebase, que se actualice sin que nadie se acuerde.

## Decisión
Un script de Google Apps Script, en la cuenta del dueño del proyecto, lee sus datos una vez por día y guarda una planilla nueva con la fecha. Conserva las de los últimos 30 días y la última de cada mes.

El respaldo y la exportación manual comparten un mismo formato (CU-27), pensado para restaurar la base y para poder seguir a mano. No replica la planilla histórica: tenía una hoja por mes, y eso obliga a duplicar fórmulas y dificulta comparar meses.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Apps Script programado** | Corre aunque la app esté cerrada; gratis; la app no necesita permisos sobre Drive | Se configura por cuenta: sirve para el dueño, no para otros usuarios |
| La app escribe en Drive | Serviría para todos los usuarios | El permiso vence y hay que renovarlo desde la app; no corre si está cerrada |
| Solo exportar a mano | Lo más simple | Depende de acordarse |

| Opción | A favor | En contra |
|---|---|---|
| **Una planilla nueva por día** | Se puede volver a cualquier día del último mes; una copia nunca pisa a otra | Hay que borrar las vencidas |
| Actualizar siempre la misma | Un solo archivo | Un error que no se note en el día pisa la copia buena |

| Permiso | A favor | En contra |
|---|---|---|
| **Solo los archivos que creó el script** (`drive.file`) | No puede leer ni borrar ningún otro archivo, tampoco la planilla histórica | Hay que usar la API de Google en lugar de las funciones más cómodas de Apps Script |
| Todas las planillas, y todo Drive para borrar | Menos código | Un error al limpiar podría borrar cualquier archivo |

## Consecuencias
- Los demás usuarios no tienen respaldo en Drive. Sus datos están en Firebase, vuelven con el login y se pueden exportar a mano. Dárselo implicaría pedirles permisos sobre su Drive o guardar sus datos en el Drive de otra persona.
- El script y la app comparten el código que arma la planilla, así que el respaldo se restaura igual que una exportación.
- Si cualquiera de las listas pierde de golpe más de la mitad, no se hace la copia ni se borra ninguna, y llega un correo: un error en la app no debe pasar inadvertido.
- Al limpiar solo se tocan las copias que el script anotó al crearlas, y van a la papelera.
