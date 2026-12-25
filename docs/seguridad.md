# Seguridad y privacidad

Mango maneja información financiera, así que la seguridad se diseña desde el principio. Tomamos como referencia [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) nivel 1 completo, más los controles de nivel 2 que correspondan, y el [OWASP Top 10](https://owasp.org/www-project-top-ten/).

Es una guía propia de trabajo, no una certificación.

## Qué protegemos y de qué

| Riesgo | Medidas |
|---|---|
| Un usuario accede a datos de otro | Reglas de Firestore que niegan todo por defecto y validan al dueño en el servidor, con pruebas de acceso permitido y denegado |
| Entra alguien no invitado | Login con Google y lista de emails invitados, validada en el servidor |
| Un usuario se da permisos de administrador | El rol se asigna fuera de la app y las reglas impiden modificarlo. Las pruebas cubren el intento |
| Roban una cuenta de Google | La app no maneja contraseñas. Se recomienda verificación en dos pasos, imprescindible para quien administra |
| Código malicioso en la página | Política de seguridad de contenido (CSP) estricta, sin scripts de terceros innecesarios ni HTML armado con texto del usuario |
| Datos inválidos o manipulados | Validación de tipos, rangos y tamaños en la app y también en las reglas del servidor |
| Dependencias vulnerables | Versiones fijadas, Dependabot, CodeQL y la menor cantidad posible de librerías |
| Se filtra una credencial | Escaneo de secretos con bloqueo al subir. El despliegue usa credenciales temporales, sin claves guardadas |
| Alguien usa un dispositivo desbloqueado | Ocultar montos, y borrado de los datos locales al salir |
| Un Excel ejecuta una fórmula escondida en una descripción | Los textos se exportan siempre como texto, nunca como fórmula |
| Un Excel importado está dañado o es hostil | Límite de tamaño, lectura sin ejecutar nada y vista previa antes de guardar |
| Se pierde o se borra la base | Protección contra borrado, respaldo diario, copias mensuales y prueba de restauración |

## Privacidad
- Se guarda solo lo necesario para que la app funcione. Sin publicidad, analítica de terceros ni seguimiento.
- El dólar y la inflación se leen de una fuente pública, sin mandarle ningún dato ([decisión 0008](decisiones/0008-dolar-e-inflacion.md)).
- Los registros de errores no incluyen montos, descripciones ni nombres.
- Cada usuario puede exportar sus datos (CU-27) y eliminarlos (CU-30).
- Antes de invitar a alguien se le informa qué se guarda, dónde, y que quien administra puede acceder técnicamente a sus datos. Seguimos los principios de la Ley 25.326 de Protección de Datos Personales de Argentina.
- Si la app se abriera al público en general, habría que revisar el encuadre legal antes.

## Entornos
Hay dos proyectos de Firebase. El de **pruebas** usa datos ficticios. El **real** solo recibe versiones aprobadas y es el único donde se importan copias de datos reales.

## Antes de cada versión
- [ ] Pasan las pruebas de reglas de seguridad
- [ ] Sin vulnerabilidades altas o críticas conocidas en las dependencias
- [ ] Encabezados de seguridad verificados en el sitio publicado
- [ ] Restauración desde un respaldo probada, si cambió el formato de los datos
