# 0005. Service worker propio

**Estado:** aceptada al integrar este cambio.

## Contexto
Para abrir sin conexión, el navegador necesita un service worker: un archivo que guarda la app en el dispositivo.

## Decisión
Escribirlo a mano en `pwa/`, sin dependencias. Un paso del build le agrega la lista de archivos y una versión calculada con su contenido y con los encabezados de seguridad: el dispositivo guarda la página con los suyos, así que un cambio en ellos también tiene que llegar como versión nueva.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Propio** | Sin dependencias; corto y fácil de revisar | Hay que mantenerlo y probarlo |
| vite-plugin-pwa | Muy usado, con más opciones | En diciembre de 2026 sumaba 314 paquetes, con 4 vulnerabilidades moderadas |

Mango solo necesita guardar sus propios archivos. Los datos sin conexión los resuelve Firestore (0002).

## Consecuencias
- La versión nueva se descarga sola, pero se activa cuando el usuario toca *Actualizar*, para no recargar en medio de una carga.
- Las dependencias van en un archivo aparte y lo que no cambió se copia de la versión anterior, así una actualización común descarga unos 24 kB en lugar de casi 300. Separar cada pantalla se descartó: todo el código de Mango pesa 19 kB comprimido, y habría más archivos y esperas sin una mejora que se note.
- El servidor no debe guardar `sw.js` en caché, o las versiones nuevas llegarían tarde. Se configura al publicar.
- Si algún día hacen falta notificaciones o reglas de caché más complejas, conviene revisar esta decisión.
