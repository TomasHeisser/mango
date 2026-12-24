# 0004. Repositorio público y acceso por invitación

**Estado:** propuesta. Se acepta al publicar el repositorio.

## Contexto
El proyecto también sirve como portfolio. Los datos financieros son privados y más adelante podrían usar la app algunos amigos.

## Decisión
El código es público y el acceso a la app es solo por invitación.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Público** | Muestra el código y la forma de trabajo; permite proteger `main` gratis | Un dato subido por error queda expuesto |
| Privado | Un error queda contenido | No sirve como portfolio; proteger `main` requiere un plan pago |

Publicar el código no publica los datos, que están en Firebase. La seguridad no depende de ocultar el código, sino del login y de las reglas que se validan en el servidor. La configuración web de Firebase es visible en cualquier app que lo use y no da acceso por sí sola.

## Consecuencias
- Cada usuario solo puede leer y escribir sus propios datos. Las reglas tienen pruebas automáticas.
- Solo entran los emails de una lista guardada en Firebase, no en el repositorio. Evita que un desconocido consuma el cupo gratuito, que es compartido.
- Sin un medio de pago asociado, superar el cupo interrumpe el servicio hasta que se renueva, pero no genera cargos.
- Quien administra el proyecto de Firebase puede ver técnicamente los datos de todos. Hay que avisarles a los invitados antes de que carguen algo.
- Git ignora planillas y credenciales, y las pruebas usan datos inventados.
