# 0006. Publicación automática sin claves guardadas

**Estado:** aceptada al integrar este cambio.

## Contexto
Cada cambio se tiene que poder probar en el iPhone antes de aprobarlo, y la versión real se tiene que actualizar al integrar. Para eso GitHub necesita permiso para publicar en Firebase.

## Decisión
- Los pull requests se publican en el proyecto de pruebas, y `main`, en el real.
- GitHub pide a Google un permiso temporal en cada publicación. No hay claves guardadas.
- Un script propio (`hosting/deploy.ts`) sube la app y las reglas de Firestore con la API oficial.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Permiso temporal** | Vence en 10 minutos y solo lo obtiene este repositorio | Más pasos para configurarlo |
| Clave guardada en GitHub | Fácil de configurar | Si se filtra, sirve hasta que alguien la anule |

| Opción | A favor | En contra |
|---|---|---|
| **Script propio** | Sin dependencias; corto y fácil de revisar | Hay que mantenerlo si cambia la API |
| firebase-tools | Oficial y completo | En diciembre de 2026 sumaba 577 paquetes, que correrían con permiso para publicar |

La app se genera en un trabajo sin permisos y se publica en otro que no instala dependencias.

## Consecuencias
- Hay una sola dirección de pruebas: muestra el último pull request que se actualizó.
- Los pull requests de Dependabot o de otras personas no se publican.
- Al integrar en `main` también se actualizan las reglas de la base real.
- Mientras falten las variables `FIREBASE_PRUEBAS` y `FIREBASE_REAL` en GitHub, no se publica nada.
