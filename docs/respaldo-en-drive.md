# Respaldo diario en Drive

Una vez por día, un script de Google Apps Script guarda en Drive una copia de los datos **de quien administra la app**. No copia los de los invitados: cada uno descarga la suya desde **Ajustes > Datos**. Por qué así: [decisión 0003](decisiones/0003-respaldo-en-drive.md).

Cada copia es una planilla nueva con su fecha, como `Mango · Respaldo 2027-01-20`, en la carpeta **Mango · Respaldo**:

- Quedan las de los últimos 30 días con copia.
- La última de cada mes queda para siempre: es la copia mensual.
- Las vencidas van a la papelera, donde Google las guarda 30 días más. El script manda ahí solo las que creó y conservan su nombre: para quedarse con una, alcanza con cambiárselo.

## Qué permisos pide
| Permiso | Para qué |
|---|---|
| Datos de Google Cloud (Firestore) | Leer los datos de Mango. Google no ofrece uno de solo lectura para Firestore: este también permite modificar, aunque el script no lo hace |
| Archivos de Drive que usa esta app | Crear las copias, ordenarlas en su carpeta y mandar a la papelera las vencidas. No alcanza ningún otro archivo de Drive |
| Conectarse a un servicio externo | Hacer el pedido a Firestore |
| Ejecutarse cuando no estás | Correr todos los días |

El script es de quien lo instala y corre con su cuenta. No guarda ninguna clave. Google va a avisar que no verificó la app: es lo esperable en un script propio que no se publica.

## Cómo se instala
1. `npm run build:drive` genera `dist-drive/Codigo.js`.
2. En [script.google.com](https://script.google.com/), crear un proyecto llamado "Mango · Respaldo" y pegar ese archivo.
3. En **Configuración del proyecto**, activar "Mostrar el archivo de manifiesto" y reemplazar `appsscript.json` por [el de este repositorio](../drive/appsscript.json).
4. En la misma pantalla, agregar dos propiedades del script:
   - `PROYECTO`: el identificador del proyecto de Firebase.
   - `USUARIO`: el identificador de la persona, que figura en Firebase > Authentication.
5. Ejecutar la función `instalar` y aceptar los permisos. Hace el primer respaldo y lo programa para todas las madrugadas.

## Si cambia el código
El script no se actualiza solo. Hay que generar `dist-drive/Codigo.js` otra vez y reemplazar el que está en Apps Script. Si cambió `appsscript.json`, también ese, y después ejecutar `instalar` para aceptar los permisos nuevos: hasta entonces no hay respaldo.

## Si algo falla
- Google avisa por correo a quien lo instaló, con el motivo. En Apps Script, **Activadores > Editar > Configuración de notificaciones de falla** conviene elegir *Notifícame al instante*: si no, llega un resumen por día. Hay que volver a elegirlo si se ejecuta `instalar`, porque crea el activador de nuevo.
- Si de un día para otro cualquiera de las listas (movimientos, deudas, personas, cierres y las demás) queda en menos de la mitad y pierde al menos 3 elementos, no se hace la copia ni se borra ninguna: puede ser un error. El aviso dice cuál fue. Si el cambio es correcto, ejecutar `instalar` otra vez.

## Cómo se restaura
En la copia del día que haga falta, **Archivo > Descargar > Microsoft Excel**. En Mango, **Ajustes > Datos > Elegir archivo**.
