# Seguridad y privacidad

Mango maneja información financiera, así que la seguridad se diseña desde el principio. Tomamos como referencia [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) nivel 1 completo, más los controles de nivel 2 que correspondan, y el [OWASP Top 10](https://owasp.org/www-project-top-ten/).

Es una guía propia de trabajo, no una certificación.

## Qué protegemos y de qué

| Riesgo | Medidas |
|---|---|
| Un usuario accede a datos de otro | Reglas de Firestore que niegan todo por defecto y validan al dueño en el servidor, con pruebas de acceso permitido y denegado |
| Entra alguien no invitado | Login con Google y lista de emails invitados, validada en el servidor. Solo quien administra puede verla y cambiarla |
| Un usuario se da permisos de administrador | El rol se asigna fuera de la app y las reglas impiden modificarlo. Quien administra tampoco puede dárselo a otro. Las pruebas cubren cada intento |
| Roban una cuenta de Google | La app no maneja contraseñas. Se recomienda verificación en dos pasos, imprescindible para quien administra |
| Código malicioso en la página | Política de seguridad de contenido (CSP) estricta, sin scripts de terceros innecesarios ni HTML armado con texto del usuario |
| Datos inválidos o manipulados | Validación de tipos, rangos y tamaños en la app y también en las reglas del servidor |
| Dependencias vulnerables | Versiones fijadas, Dependabot, CodeQL y la menor cantidad posible de librerías |
| Se filtra una credencial | Escaneo de secretos con bloqueo al subir. El despliegue usa credenciales temporales, sin claves guardadas |
| Alguien usa un dispositivo desbloqueado | Ocultar montos, borrado de los datos locales al salir o si al abrir ya no hay sesión, y confirmación de Google para eliminar la cuenta |
| Un Excel ejecuta una fórmula escondida en una descripción | Los textos se exportan siempre como texto, nunca como fórmula |
| Un Excel importado está dañado o es hostil | Límite de tamaño, lectura sin ejecutar nada y vista previa antes de guardar |
| El navegador borra los datos del dispositivo antes de sincronizar | Se le pide que los conserve, y siempre se ve si falta sincronizar |
| Se pierde o se borra la base | Protección contra borrado y, para los datos de quien administra, [respaldo diario](respaldo-en-drive.md) con 30 días y copias mensuales. Los invitados descargan su copia desde la app. La restauración tiene una prueba |

## Riesgos aceptados
Mango es para uso personal y algunos amigos invitados. Estos riesgos se conocen y se decidió no sumar más protecciones:

| Riesgo | Por qué se acepta |
|---|---|
| Un desconocido gasta a propósito el cupo gratuito | Interrumpe la sincronización hasta el día siguiente, sin cobrar nada ni exponer datos ([decisión 0004](decisiones/0004-repositorio-publico-y-acceso.md)) |
| Se pierden cambios sin sincronizar si la sesión se anula con la app abierta | Hace falta que se quite la cuenta o su sesión justo cuando hay cambios esperando conexión. Si al abrir la app ya no hay sesión, sí se conservan |
| Se pierden cambios sin sincronizar de una cuenta si después otra entra y sale en el mismo dispositivo | Hace falta compartirlo. La pantalla de ingreso avisa que conviene entrar con la misma cuenta |
| El permiso del respaldo sobre Firestore también permite modificar | No se encontró uno de solo lectura. El script no escribe en la base ([permisos](respaldo-en-drive.md#qué-permisos-pide)) |
| Mandar a la papelera las copias vencidas se comprobó solo con pruebas automáticas | La primera vence después de 30 días con copia. Si algo saliera mal, siguen 30 días más en la papelera |

## Privacidad
- Se guarda solo lo necesario para que la app funcione. Sin publicidad, analítica de terceros ni seguimiento.
- El dólar y la inflación se leen de una fuente pública, sin mandarle ningún dato ([decisión 0008](decisiones/0008-dolar-e-inflacion.md)).
- El WhatsApp de una persona es opcional, lo ve solo quien lo cargó y se borra junto con ella. Mango no manda mensajes: abre WhatsApp con el texto escrito, y recién ahí ese texto y el número llegan a WhatsApp.
- Los registros de errores no incluyen montos, descripciones ni nombres.
- Cada usuario puede exportar sus datos (CU-27) y eliminarlos junto con su cuenta (CU-30). Una prueba compara lo que se borra con las listas de las reglas, para que un dato nuevo no quede afuera.
- Antes de cargar datos, cada persona ve qué se guarda, dónde, y que quien administra puede acceder técnicamente a sus datos. Seguimos los principios de la Ley 25.326 de Protección de Datos Personales de Argentina.
- Si la app se abriera al público en general, habría que revisar el encuadre legal antes.

## Quién administra
La lista de invitados está en la colección `invites` de Firestore, con el email en minúsculas como identificador. Administra quien tiene `role: "admin"` en su documento, y ese dato se escribe solo desde la consola de Firebase, en cada proyecto por separado. Así, ni un error en la app ni una sesión robada de un invitado pueden dar ese rol.

Quitar el acceso no borra los datos de la persona. Para borrarlos, puede eliminar su cuenta antes, o volver a ser invitada y hacerlo. También se pueden eliminar desde la consola.

## Entornos
Hay dos proyectos de Firebase. El de **pruebas** usa datos ficticios. El **real** solo recibe versiones aprobadas y es el único donde se importan copias de datos reales.

## Antes de cada versión
- [ ] Pasan las pruebas de reglas de seguridad
- [ ] Sin vulnerabilidades altas o críticas conocidas en las dependencias
- [ ] Encabezados de seguridad verificados en el sitio publicado
- [ ] Restauración desde un respaldo probada, si cambió el formato de los datos
