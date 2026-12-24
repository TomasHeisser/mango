# Casos de uso

Define qué hace la aplicación antes de programarla. Si un caso cambia, se actualiza en el mismo pull request que cambia el código.

Los montos y nombres son ejemplos inventados.

## Conceptos

| Concepto | Qué es |
|---|---|
| **Movimiento** | Un gasto o un ingreso, con fecha, categoría, monto en pesos, descripción opcional y etiqueta de medio de pago. |
| **Pendiente** | Movimiento precargado que todavía no se pagó o cobró. Se ve en el mes, pero no suma en ningún total. |
| **Confirmado** | Movimiento que ya ocurrió. Es el único que cuenta. |
| **Fijo** | Plantilla de algo que se repite todos los meses, como el alquiler o el sueldo. |
| **Persona** | Alguien con quien hay deudas cruzadas. Tiene un único saldo neto: positivo si me debe, negativo si le debo. |
| **Plan de pago** | Deuda larga que se paga de a partes: una compra en cuotas o un monto que se devuelve de a poco. *(Propuesto, a confirmar.)* |
| **Control** | Comparación entre la plata que debería haber y la que hay. |

## La cuenta central

```text
Esperado   = saldo del último cierre + ingresos confirmados − gastos confirmados
Real       = efectivo + banco + saldo neto de todas las personas
Diferencia = Real − Esperado
```

Una diferencia negativa indica que falta plata: probablemente haya un gasto sin anotar. Una positiva indica que sobra.

Pasar plata de efectivo a banco no cambia el total real, así que no se registra. Estos ejemplos muestran que la cuenta cierra en los casos menos obvios:

| Situación | Gasto registrado | Efectivo + banco | Personas | Cambio en la diferencia |
|---|---:|---:|---:|---:|
| Pago 30.000 y 20.000 son de otros | 10.000 | −30.000 | +20.000 | 0 |
| Otro paga y mi parte es 10.000 | 10.000 | 0 | −10.000 | 0 |
| Me devuelven 20.000 | – | +20.000 | −20.000 | 0 |
| Me prestan 50.000 | – | +50.000 | −50.000 | 0 |
| Gasto 5.000 y me olvido de anotarlo | – | −5.000 | 0 | −5.000 |

## Movimientos

### CU-01 Cargar un movimiento rápido
1. Toco **+** y escribo el monto.
2. Elijo la categoría. Las más usadas aparecen primero.
3. Guardo. La descripción es opcional.

- La fecha es hoy, el tipo es gasto y el medio es banco, salvo que los cambie.
- El medio de pago (banco o efectivo) es una etiqueta para recordar cómo pagué. No interviene en ningún cálculo.
- La fecha determina el mes. No se puede guardar un movimiento sin fecha, sin categoría o con monto cero.

### CU-02 Cargar en tandas
En pantallas grandes, una tabla permite cargar varias filas seguidas con el teclado. Cada fila nueva hereda la fecha de la anterior.

### CU-03 Editar o borrar
- Al borrar se puede deshacer durante unos segundos.
- Si el gasto estaba dividido, también se corrige el saldo de cada persona.

### CU-04 Usar la app sin conexión
- Todo lo ya sincronizado se puede consultar, y se puede cargar, editar y borrar.
- La app muestra si hay cambios sin sincronizar. Se envían cuando está abierta y hay conexión.
- Si el mismo movimiento se editó en dos dispositivos, queda la última edición que llega al servidor.

### CU-05 Administrar categorías
- Se pueden crear, renombrar, ordenar y archivar.
- Una categoría con movimientos no se borra: se archiva y conserva su historial.
- No puede haber dos categorías activas con el mismo nombre y tipo.

## Mes

### CU-06 Abrir un mes
- Al abrirlo se crean como pendientes los fijos y las cuotas que correspondan, en el orden definido.
- El monto sugerido es el último confirmado de ese fijo.
- Se puede abrir el mes siguiente antes de cerrar el actual, por ejemplo para pagar algo el día 31.

### CU-07 Confirmar un pendiente
Ajusto el monto si cambió y confirmo. Recién ahí suma. También puedo omitirlo solo por ese mes.

### CU-08 Hacer el control
Cargo cuánto hay en efectivo y en banco. La app suma el neto de las personas y muestra la diferencia. Se puede hacer en cualquier momento, sin cerrar el mes.

### CU-09 Cerrar el mes
1. Hago el control.
2. Para cada pendiente decido si pasa al mes siguiente o se descarta.
3. Confirmo. La diferencia queda guardada como **sin identificar** y no suma a los gastos.
4. El mes siguiente parte del saldo real, no del esperado.

- Los meses se cierran en orden.
- Si el mes siguiente ya tiene movimientos confirmados, se descuentan para obtener el saldo de cierre. Ejemplo: hay 100.000 reales y ya pagué 40.000 del mes siguiente, entonces el mes cerró con 140.000.

### CU-10 Corregir un mes cerrado
Se puede agregar o corregir un movimiento de un mes cerrado. Cambian los totales y la diferencia de ese mes. El saldo de cierre no cambia, porque era plata real, así que los meses posteriores no se alteran.

## Personas

### CU-11 Dividir un gasto
Elijo con quiénes lo comparto y quién pagó. Se divide en partes iguales o con montos a mano. Solo mi parte cuenta como gasto y el resto va al saldo de cada persona.

### CU-12 Anotar una deuda sin gasto
Para préstamos u otros casos: persona, monto, quién le debe a quién y una descripción. No crea ningún movimiento.

### CU-13 Saldar una deuda
Registro un pago total o parcial y baja el saldo de esa persona. No es un gasto ni un ingreso.

### CU-14 Perdonar una deuda
Si alguien no me va a pagar, el saldo pasa a cero y se crea un gasto por ese monto. Si me perdonan a mí, se crea un ingreso.

### CU-15 Ver el historial de una persona
Muestra el saldo neto y cada anotación que lo compone. Una persona con saldo distinto de cero no se puede archivar.

## Planes de pago

*Módulo propuesto, a confirmar.*

### CU-16 Compra en cuotas
Cargo descripción, monto de la cuota, cantidad y primer mes. Cada mes aparece la que corresponde (3/6) como pendiente y cuenta como gasto cuando la pago.

### CU-17 Deuda que se devuelve de a poco
Cargo descripción, total y moneda. Cada pago es un gasto en pesos que además descuenta del total. Si el plan es en dólares, anoto también cuántos entregué.

- Cuando se completa, se archiva solo.
- El saldo del plan no interviene en el control.
- Si pago con dólares que ya tenía ahorrados, bajan el ahorro y el plan, pero **no** se crea otro gasto: esos pesos ya se contaron al comprar los dólares.

### CU-18 Tarjeta de crédito
Una compra con crédito cuenta como gasto cuando se paga el resumen, no el día de la compra.

## Dólares

### CU-19 Comprar dólares para ahorrar
Es un gasto en pesos dentro del total del mes, con la cantidad de dólares. La cotización sugerida es la del blue y se puede cambiar. La app muestra cuántos dólares hay acumulados.

### CU-20 Vender dólares
Es un ingreso en pesos y descuenta del ahorro en dólares.

## Análisis

### CU-21 Resumen del mes
Total de gastos, ingresos, neto y gasto por categoría.

### CU-22 Comparar meses
Variación de cada categoría contra el mes anterior y contra el promedio de los últimos meses.

### CU-23 Evolución de la plata total
Saldo real de cada cierre a lo largo del tiempo.

### CU-24 Ver valores comparables
Permite ver los montos en pesos originales, en pesos ajustados por inflación o en dólares blue de cada fecha. Si la fuente externa no responde, usa los últimos datos guardados e indica de cuándo son.

## Datos

### CU-25 Importar el historial
Se importa un archivo `.xlsx` descargado de la planilla. La app nunca se conecta a la planilla original.

- Antes de guardar muestra una vista previa con las correcciones propuestas y los casos dudosos.
- El nombre de la hoja define el mes. Si la fecha de una fila no coincide, se corrige y se conserva la original.
- Se aplica una tabla de equivalencias entre categorías viejas y nuevas.
- Una fila con gasto e ingreso a la vez es una precarga: en el mes abierto entra como pendiente. En meses anteriores se importa tal como sumaba.
- Los totales de cada mes tienen que coincidir con los de la planilla. Si no coinciden, no se importa.
- Los meses viejos sin control se importan sin diferencia.
- Las personas y sus saldos iniciales se cargan a mano.

### CU-26 Respaldo automático en Drive
Una vez por día se actualiza una planilla de respaldo, sobrescribiendo la anterior. Además se guarda una copia por mes, para poder volver atrás si un error llega al respaldo.

### CU-27 Exportar a mano
Un botón descarga todos los datos en Excel, con columnas simples para poder procesarlos con otra herramienta.

## Etapas

| Etapa | Resultado | Casos |
|---|---|---|
| **0. Base técnica** | App vacía instalada en el iPhone y la Mac, con login y pruebas automáticas | – |
| **1. Registro** | Se puede cargar todo y está el historial | CU-01 a 07, 21, 25 a 27 |
| **2. Control** | Reemplaza la planilla y las listas de deudas | CU-08 a 15 |
| **3. Planes y análisis** | Cuotas, dólares y comparaciones | CU-16 a 20, 22 a 24 |

Hasta terminar la etapa 2 se sigue usando la planilla en paralelo.

## Fuera de alcance por ahora
- Deudas que dos usuarios ven y editan a la vez.
- Conexión con bancos o billeteras.
- Presupuestos por categoría.
- Notificaciones y widgets.
