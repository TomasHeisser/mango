# 0004. Repositorio público y acceso por invitación

**Estado:** aceptada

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
- Solo entran los emails de una lista guardada en Firebase, no en el repositorio. Protege los datos, pero no el cupo gratuito, que es compartido: comprobar si un email está en la lista [cuenta como una lectura](https://firebase.google.com/docs/firestore/security/rules-conditions) aunque se rechace el pedido. Un desconocido con una cuenta de Google podría gastarlo a propósito.
- **Ese riesgo se acepta.** Mango es para uso personal y algunos amigos. Sin un medio de pago asociado, superar el cupo interrumpe la sincronización hasta que se renueva, al día siguiente, pero no genera cargos ni expone datos. Lo ya guardado en el dispositivo se puede seguir usando. Se descartó [App Check](https://firebase.google.com/docs/app-check), que limita los pedidos a la app: suma otro servicio de Google y otra forma de que un invitado no pueda entrar.
- Quien administra el proyecto de Firebase puede ver técnicamente los datos de todos. Hay que avisarles a los invitados antes de que carguen algo.
- Git ignora planillas y credenciales, y las pruebas usan datos inventados.
