# Casos de uso de Mango

Define qué hace la aplicación antes de programarla. Si un caso cambia, se actualiza en el mismo pull request que cambia el código.

Los montos y nombres son ejemplos inventados. Los números de caso no se reutilizan ni se reordenan, para que los issues puedan citarlos.

## Conceptos

| Concepto | Qué es |
|---|---|
| **Movimiento** | Un gasto o un ingreso, con fecha, categoría, monto en pesos, descripción opcional y etiqueta de medio de pago: banco, efectivo o crédito. |
| **Pendiente** | Movimiento precargado que todavía no se pagó o cobró. Se ve en el mes, pero no suma en ningún total. |
| **Confirmado** | Movimiento que ya ocurrió. Es el único que cuenta. |
| **Fijo** | Plantilla de algo que se repite todos los meses, como el alquiler o el sueldo. |
| **Persona** | Alguien con quien hay deudas cruzadas. Tiene un único saldo neto: positivo si me debe, negativo si le debo. |
| **Plan de pago** | Deuda larga que se paga de a partes: una compra en cuotas o un monto que se devuelve de a poco. Tiene nombre y categoría propios. |
| **Control** | Comparación entre la plata que debería haber y la que hay. |

## La cuenta central

```text
Esperado   = saldo del último cierre + ingresos confirmados − gastos confirmados
Real       = efectivo + banco + saldo neto de todas las personas
             − parte de otros en compras con crédito sin pagar
Diferencia = Real − Esperado
```

El último término solo aparece al dividir una compra hecha con crédito: los demás ya me deben su parte, pero yo todavía no pagué el resumen.

Una diferencia negativa indica que falta plata: probablemente haya un gasto sin anotar. Una positiva indica que sobra.

Pasar plata de efectivo a banco no cambia el total real, así que no se registra. Estos ejemplos muestran que la cuenta cierra en los casos menos obvios:

| Situación | Gasto registrado | Efectivo + banco | Personas | Cambio en la diferencia |
|---|---:|---:|---:|---:|
| Pago 30.000 y 20.000 son de otros | 10.000 | −30.000 | +20.000 | 0 |
| Otro paga y mi parte es 10.000 | 10.000 | 0 | −10.000 | 0 |
| Me devuelven 20.000 | – | +20.000 | −20.000 | 0 |
| Quedamos a mano y me debían 500 | 500 | 0 | −500 | 0 |
| Divido 30.000 con crédito: el día de la compra | – | 0 | +20.000, compensado por −20.000 de tarjeta | 0 |
| Divido 30.000 con crédito: al pagar el resumen | 10.000 | −30.000 | se cancelan los −20.000 de tarjeta | 0 |
| Me prestan 50.000 | – | +50.000 | −50.000 | 0 |
| Gasto 5.000 y me olvido de anotarlo | – | −5.000 | 0 | −5.000 |

## Movimientos

### CU-01 Cargar un movimiento rápido
1. Toco **+** y escribo el monto.
2. Elijo la categoría. Las más usadas aparecen primero.
3. Guardo. La descripción es opcional.

- La fecha viene con el día de hoy, el tipo es gasto y el medio es banco. Los tres se pueden cambiar antes de guardar y también después.
- Banco y efectivo son etiquetas para recordar cómo pagué y no intervienen en ningún cálculo. Crédito sí cambia cuándo cuenta el gasto (CU-18).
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
- Se puede abrir el mes siguiente sin haber cerrado el actual, por ejemplo para pagar o cobrar algo el día 31.
- Mientras el mes anterior siga abierto, el nuevo muestra su saldo inicial como **provisorio**. Sus movimientos no alteran los totales ni la diferencia del mes anterior.

### CU-07 Confirmar un pendiente
Ajusto el monto si cambió y confirmo. Recién ahí suma. También puedo omitirlo solo por ese mes.

### CU-28 Ver lo que falta pagar y cobrar
Desde que se abre el mes, aunque esté todo pendiente, se ve:

| Dato | Cómo se calcula |
|---|---|
| **Falta pagar** | Suma de los gastos pendientes |
| **Falta cobrar** | Suma de los ingresos pendientes |
| **Estimado a fin de mes** | Esperado + falta cobrar − falta pagar |

Se actualiza con cada confirmación. Es una estimación: no incluye los gastos del día a día que todavía no ocurrieron.

### CU-08 Hacer el control
Cargo cuánto hay en efectivo y en banco. La app suma el neto de las personas y muestra la diferencia. Se puede hacer en cualquier momento, sin cerrar el mes.

### CU-09 Cerrar el mes
1. Hago el control.
2. Para cada pendiente decido si pasa al mes siguiente o se descarta.
3. Confirmo. La diferencia queda guardada como **sin identificar** y no suma a los gastos.
4. El mes queda **bloqueado**: sus movimientos y los saldos de efectivo, banco y deuda usados en el control ya no cambian.
5. El saldo real pasa a ser el saldo inicial definitivo del mes siguiente, que deja de ser provisorio.

- Los meses se cierran en orden.
- Si el mes siguiente ya tiene movimientos confirmados, se descuentan para obtener el saldo de cierre. Ejemplo: hay 100.000 reales y ya pagué 40.000 del mes siguiente, entonces el mes cerró con 140.000.

### CU-10 Corregir un mes cerrado
Un mes cerrado no se edita por accidente: primero hay que desbloquearlo. Al agregar o corregir un movimiento cambian los totales y la diferencia de ese mes. El saldo de cierre no cambia, porque era plata real, así que los meses posteriores no se alteran.

La excepción es una deuda olvidada, por ejemplo un gasto compartido que no anoté. Esa deuda ya existía al cerrar, así que se suma al saldo de cierre de ese mes y al de los siguientes. Las diferencias de los meses posteriores no cambian.

## Personas

### CU-11 Dividir un gasto
Elijo con quiénes lo comparto y quién pagó. Se divide en partes iguales o con montos a mano. Solo mi parte cuenta como gasto y el resto va al saldo de cada persona.

### CU-12 Anotar una deuda sin gasto
Para préstamos u otros casos: persona, monto, quién le debe a quién y una descripción. No crea ningún movimiento.

### CU-13 Registrar un pago
- **Parcial:** se anota en la lista y se descuenta del total. La lista sigue abierta.
- **Total:** el saldo llega a cero y la lista se cierra (CU-15).

No es un gasto ni un ingreso.

### CU-14 Quedar a mano
Cierra la lista aunque el saldo no sea cero, para diferencias chicas o deudas que no se van a cobrar.

La diferencia se registra sola en la categoría **Ajustes**: como gasto si me debían, o como ingreso si debía yo. Así el control sigue dando bien y las demás categorías no se mezclan.

### CU-15 Ver, compartir y cerrar la lista de una persona
- Cada persona tiene una lista abierta con fecha, descripción y monto de cada anotación, y el saldo neto.
- **Compartir** arma un texto con el detalle y el total para mandarlo por WhatsApp u otra app. Incluye solo la lista de esa persona.
- Cuando el saldo se cancela, la lista desaparece de la vista principal y queda guardada en el historial de la persona, con la fecha de cierre.
- La próxima anotación con esa persona empieza una lista nueva.

## Planes de pago

### CU-16 Compra en cuotas
Cargo descripción, categoría, monto de la cuota, cantidad y primer mes. Cada mes aparece la que corresponde (3/6) como pendiente y cuenta como gasto cuando la pago.

### CU-17 Deuda que se devuelve de a poco
Cargo nombre, total, moneda y la categoría de sus pagos. Cada pago es un gasto en pesos que además descuenta del total. Si el plan es en dólares, anoto también cuántos entregué.

- La categoría del plan es independiente de lo que se compró. Ejemplo: "Devolución bicicleta" usa la categoría Deudas, y los arreglos de la bicicleta siguen en Bicicleta.
- Cuando se completa, se archiva solo.
- El saldo del plan no interviene en el control.
- Si pago con dólares que ya tenía ahorrados, bajan el ahorro y el plan, pero **no** se crea otro gasto: esos pesos ya se contaron al comprar los dólares.

### CU-18 Comprar con crédito
Cargo la compra el día que la hago, con su categoría real y el medio **crédito**. La app pregunta la cantidad de cuotas, una por defecto, y el mes del primer pago, que por defecto es el siguiente.

- Se crea un pendiente en el mes de pago. Cuenta como gasto al confirmarlo, porque ahí sale la plata.
- Conserva la categoría y la fecha de compra. Una compra del supermercado queda en Super, no en una categoría genérica de tarjeta.
- Si la compra se divide, la deuda de los demás se anota el día de la compra y mi parte cuenta como gasto al pagar.
- Al pagar el resumen se pueden confirmar juntas todas las compras de ese mes.
- En el análisis se puede elegir entre ver los gastos por **mes de pago** o por **mes de compra** (CU-22).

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

Por defecto usa el mes de pago, que es el que coincide con el control. La vista por mes de compra muestra cuánto consumí realmente en cada mes, por ejemplo en el supermercado.

### CU-23 Evolución de la plata total
Saldo real de cada cierre a lo largo del tiempo.

### CU-24 Ver valores comparables
Permite ver los montos en pesos originales, en pesos ajustados por inflación o en dólares blue de cada fecha. Si la fuente externa no responde, usa los últimos datos guardados e indica de cuándo son.

## Datos

### CU-25 Importar el historial
Se importa un archivo `.xlsx` descargado de la planilla histórica. La app nunca se conecta a la original.

- Antes de guardar muestra una vista previa con las correcciones propuestas y los casos dudosos.
- El nombre de la hoja define el mes. Si la fecha de una fila no coincide, se corrige y se conserva la original.
- Se aplica una tabla de equivalencias entre categorías viejas y nuevas.
- Una fila con gasto e ingreso a la vez es una precarga: en el mes abierto entra como pendiente. En meses anteriores se importa tal como sumaba.
- Los totales de cada mes tienen que coincidir con los de la planilla. Si no coinciden, no se importa.
- Los meses viejos sin control se importan sin diferencia.
- Las personas y sus saldos iniciales se cargan a mano.
- Se puede repetir con una copia más nueva. Reemplaza los datos existentes, previa confirmación y después de descargar un respaldo.

### CU-26 Respaldo automático en Drive
Una vez por día se actualiza una planilla de respaldo, sobrescribiendo la anterior. Además se guarda una copia por mes, para poder volver atrás si un error llega al respaldo. Usa el formato de CU-27.

Es solo para quien administra la app. Los demás usuarios tienen sus datos en la nube y la exportación manual.

### CU-27 Exportar a Excel
Un botón descarga todos los datos. El archivo cumple dos funciones: **restaurar** Mango si se pierde la base de datos y **seguir a mano** si algún día no se puede usar la app.

| Hoja | Contenido |
|---|---|
| **Leer primero** | Qué hay en cada hoja y cómo agregar un movimiento a mano |
| **Resumen** | Una fila por mes: ingresos, gastos, neto, esperado, real, diferencia, falta pagar y falta cobrar |
| **Por categoría** | Gasto de cada categoría en cada mes |
| **Movimientos** | Una única tabla con todos los movimientos, incluidos los pendientes |
| **Cierres** | Efectivo, banco y deudas de cada control |
| **Deudas** | Anotaciones por persona, con listas abiertas y cerradas |
| **Planes** | Cuotas y deudas largas, con lo pagado y lo que falta |
| **Configuración** | Categorías y fijos |

- Hay una sola tabla de movimientos, y no una hoja por mes, para que agregar una fila actualice todo lo demás.
- *Resumen* y *Por categoría* usan fórmulas, así que siguen funcionando sin la app.
- El archivo se puede volver a importar para restaurar todo. Una prueba automática verifica que exportar e importar no pierda ni cambie nada.

### CU-29 Entrar y salir
- Se entra con la cuenta de Google, y solo pueden hacerlo los emails invitados.
- Los datos están en la nube. Al reinstalar la app o entrar desde otro dispositivo, con el login vuelve todo.
- Lo único que se puede perder al desinstalar es lo cargado sin conexión que no llegó a sincronizarse. Por eso la app lo muestra siempre (CU-04).
- Al salir se borran los datos guardados en ese dispositivo. Si hay cambios sin sincronizar, avisa antes.

### CU-30 Eliminar mi cuenta
Borra de la nube todos los datos del usuario y su acceso. Antes ofrece exportarlos y pide una confirmación explícita, porque no se puede deshacer.

### CU-31 Ocultar montos
Un toque reemplaza todos los montos por puntos, para usar la app con gente al lado. La preferencia se recuerda en ese dispositivo.

## Etapas

| Etapa | Resultado | Casos |
|---|---|---|
| **0. Base técnica** | App vacía instalada en el iPhone y la Mac, con login y pruebas automáticas | – |
| **1. Registro** | Se puede cargar todo y está el historial | CU-01 a 07, 21, 25 a 31 |
| **2. Control** | Reemplaza la planilla y las listas de deudas | CU-08 a 16, 18 |
| **3. Planes y análisis** | Deudas largas, dólares y comparaciones | CU-17, 19, 20, 22 a 24 |

Todo el desarrollo se prueba con una copia de la planilla. Hasta terminar la etapa 2, la original se sigue usando en paralelo y se vuelve a importar una copia nueva cuando haga falta (CU-25).

## Fuera de alcance por ahora
- Deudas que dos usuarios ven y editan a la vez.
- Conexión con bancos o billeteras.
- Presupuestos por categoría.
- Notificaciones y widgets.
