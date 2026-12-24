# 0002. Firebase para datos, login y hosting

**Estado:** aceptada

## Contexto
La app debe funcionar sin conexión, sincronizar entre dispositivos y ser gratuita. Más adelante podrían usarla algunos amigos, cada uno con sus datos.

## Decisión
Firestore como base de datos, Firebase Authentication con cuenta de Google y Firebase Hosting.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Firebase** | Uso sin conexión y sincronización ya incluidos; 50.000 lecturas y 20.000 escrituras gratis por día | Dependencia de Google; las consultas son más limitadas que en SQL |
| Supabase | Base SQL estándar | Pausa los proyectos gratuitos tras una semana sin uso; el modo sin conexión hay que construirlo |
| Google Sheets como base | Datos a la vista | Lenta, frágil ante ediciones a mano y sin modo sin conexión |

El modo sin conexión es la parte más difícil de hacer bien, y Firebase ya la resuelve. La limitación de las consultas no pesa: el volumen es bajo y los cálculos se hacen en el dispositivo.

## Consecuencias
- Las reglas de seguridad aíslan los datos de cada usuario y se prueban automáticamente.
- Hay dos proyectos, uno de pruebas y otro real, para que ninguna prueba toque datos reales.
- Los montos se guardan en centavos, como enteros, para evitar errores de redondeo.
- Los cálculos no dependen de Firebase, así que se pueden probar solos y cambiar de proveedor sería más simple.
