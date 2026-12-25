# Respaldo diario en Drive

Una vez por día, un script de Google Apps Script copia todos los datos de Mango a la planilla **Mango · Respaldo** en el Drive de quien administra la app. Al empezar cada mes guarda además una copia de cómo estaba. Por qué así: [decisión 0003](decisiones/0003-respaldo-en-drive.md).

## Qué permisos pide
| Permiso | Para qué |
|---|---|
| Datos de Google Cloud (Firestore) | Leer los datos de Mango |
| Hojas de cálculo | Crear y actualizar la planilla de respaldo |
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
El script no se actualiza solo. Hay que generar `dist-drive/Codigo.js` otra vez y reemplazar el que está en Apps Script.

## Si algo falla
- Google avisa por correo a quien lo instaló.
- Si de un día para otro queda menos de la mitad de los movimientos, el respaldo no se actualiza: puede ser un error, y ahí hace falta el anterior. Si el cambio es correcto, ejecutar `instalar` otra vez.

## Cómo se restaura
En la planilla, **Archivo > Descargar > Microsoft Excel**. En Mango, **Ajustes > Tus datos > Elegir archivo**.
