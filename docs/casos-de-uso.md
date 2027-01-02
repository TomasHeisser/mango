# Casos de uso de Mango

Define qué hace la aplicación antes de programarla. Si un caso cambia, se actualiza en el mismo pull request que cambia el código.

Los montos y nombres son ejemplos inventados. Los números de caso no se reutilizan ni se reordenan, para que los issues puedan citarlos.

## Conceptos

| Concepto | Qué es |
|---|---|
| **Movimiento** | Un gasto o un ingreso, con fecha, categoría, monto en pesos, descripción opcional y etiqueta de medio de pago: banco, efectivo o crédito. |
| **Pendiente** | Movimiento precargado que todavía no se pagó o cobró. Se ve en el mes, pero no suma en ningún total. |
| **Confirmado** | Movimiento que ya ocurrió. Es el único que cuenta. |
| **Fijo** | Plantilla de algo que se repite, todos los meses o cada cierta cantidad de meses, como el alquiler, el sueldo o un seguro. |
| **Etiqueta** | Marca opcional que agrupa movimientos de distintas categorías, como un viaje. |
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

- En el monto se pueden sumar varios, como `4.500+1.200`, con el botón **+** o el teclado. Se ve el resultado y se guarda solo el total.
- Las categorías están en una grilla, con su dibujo. **Todas** muestra las demás, por grupo.
- En lugar de Gasto o Ingreso se puede elegir **Deuda** (CU-12), con el monto y la descripción que ya se habían escrito.
- Lo que se va a guardar se lee en una frase: *Gasté $ 5.000 en Kiosco hoy, con banco*. La fecha es **hoy** y al tocarla se abre el calendario, el tipo es gasto y el medio es banco. Los tres se pueden cambiar antes de guardar y también después. El crédito tiene su propio botón, porque pide más datos.
- Banco y efectivo son etiquetas para recordar cómo pagué y no intervienen en ningún cálculo. Crédito sí cambia cuándo cuenta el gasto (CU-18).
- La fecha determina el mes. No se puede guardar un movimiento sin fecha, sin categoría o con monto cero.

### CU-02 Cargar en tandas
En la computadora, después de guardar un movimiento la carga queda lista para el siguiente, con el balance a la vista.

En pantallas grandes, una tabla permite cargar varias filas seguidas con el teclado. Cada fila nueva hereda la fecha de la anterior.

- Sugiere la categoría a partir de la descripción, igual que al cargar de a uno (CU-36).
- Las etiquetas se eligen una vez y se ponen a todas las filas.
- Debajo se ve cuánto suman las filas completas y cuánto deberías tener al guardarlas.

### CU-03 Editar o borrar
- Al borrar se puede deshacer durante unos segundos.
- Si se sale sin guardar, lo escrito se conserva hasta cerrar la app. Al volver lo dice y se puede descartar. Lo mismo al corregir un fijo o una persona, o al agregarlos.
- Si mientras tanto el original cambió, hay que elegir entre lo escrito y lo nuevo antes de guardar.
- Si el gasto estaba dividido, también se corrige el saldo de cada persona. Al editarlo se puede dividir o cambiar la división (CU-11).

### CU-04 Usar la app sin conexión
- Todo lo ya sincronizado se puede consultar, y se puede cargar, editar y borrar.
- La app muestra si hay cambios sin sincronizar. Se envían cuando está abierta y hay conexión.
- Al salir de la cuenta se borran los datos del dispositivo. Si hay cambios sin sincronizar, avisa antes que se van a perder.
- Si el mismo movimiento se editó en dos dispositivos, queda la última edición que llega al servidor.

### CU-05 Administrar categorías
- Se empieza con una lista ya armada, dividida en grupos: Comida, Casa, Transporte, Moto, Auto, Personal, Compras, Ocio, Otros e Ingresos.
- Se pueden crear, renombrar, cambiar de grupo y archivar. Al renombrar una, cambia también en lo ya cargado.
- No se ordenan a mano: al cargar, las más usadas aparecen primero.
- Los grupos son fijos y solo sirven para encontrar la categoría. No intervienen en ningún total.
- Se borra solo si no se usa en movimientos, fijos, planes ni como sueldo en Análisis, y hace falta conexión para confirmarlo. Si se usa, dice dónde y se puede archivar, que conserva su historial.
- No puede haber dos categorías activas con el mismo nombre y tipo.

### CU-33 Buscar y filtrar
- La búsqueda por texto mira la descripción, la categoría y las etiquetas, sin distinguir mayúsculas ni acentos.
- Se puede filtrar por período, tipo, categoría, etiqueta, medio de pago, estado y rango de montos. Los filtros se combinan.
- A todos los resultados juntos se les puede poner una etiqueta o cambiar la categoría, y se puede deshacer.
- Muestra la cantidad de resultados y sus totales de gastos e ingresos. Los pendientes se ven, pero se suman aparte.
- Empieza con el mes que se estaba mirando, y ya muestra sus movimientos. El mes se quita con un toque para buscar en todos. Si se busca algo en particular, dice cuántos más hay fuera de ese período.
- Los resultados aparecen cuando algo acota la búsqueda: dos letras, una categoría, una etiqueta, un período, un monto o los pendientes. Elegir solo Gastos, Ingresos, un medio o los confirmados dejaría casi todo el historial.
- Funciona sin conexión y sobre todo el historial.

### CU-36 Sugerir la categoría
- Al escribir la descripción, propone la categoría que más usé con descripciones parecidas y completa descripciones anteriores.
- La sugerida queda marcada y dice que es una sugerencia. Nunca cambia una categoría que ya elegí.
- Si lo anterior no apunta a una categoría clara, no sugiere ninguna.
- Si corrijo la sugerencia, la próxima vez lo tiene en cuenta.
- Sin coincidencias, muestra las categorías más usadas.
- Se calcula en el dispositivo. Ningún dato sale a otro servicio.

### CU-39 Etiquetar movimientos
- Un movimiento puede tener varias etiquetas o ninguna. Se agregan al cargarlo o después.
- Desde una búsqueda se puede aplicar una etiqueta a varios movimientos a la vez.
- Cada etiqueta muestra su total, sus categorías y las fechas que abarca.
- Se pueden renombrar y archivar. No intervienen en el control ni en los totales por categoría.

## Mes

### CU-32 Administrar fijos
Cada fijo tiene nombre, tipo, categoría, monto inicial, medio, frecuencia y mes de inicio. El día de vencimiento y la fecha de fin son opcionales.

- La frecuencia puede ser mensual, bimestral, trimestral, semestral o anual. El pendiente se crea solo en los meses que corresponden.
- Se ordenan a mano, y ese orden es el que se ve en el mes.
- Un cambio se aplica a los próximos meses que se abran. Si el mes abierto todavía tiene ese pendiente, pregunta si también lo cambia.
- Se pueden pausar o dar de baja sin perder los movimientos anteriores.
- Un gasto fijo puede tener con quiénes se divide y cuánto le toca a cada uno. Es una propuesta para cuando se paga (CU-07): guardarlo no anota ninguna deuda. Quién pagó se dice al pagarlo.

### CU-06 Abrir un mes
- Lo abro con un botón, que antes muestra qué se va a agregar.
- Al abrirlo se crean como pendientes los fijos (CU-32) y las cuotas que correspondan a ese mes, en el orden definido.
- El monto sugerido es el último confirmado de ese fijo.
- Si después agrego un fijo que corresponde a ese mes, ofrece sumarlo.
- Se puede abrir el mes siguiente sin haber cerrado el actual, por ejemplo para pagar o cobrar algo el día 31.
- Mientras el mes anterior siga abierto, el nuevo muestra su saldo inicial como **provisorio**. Sus movimientos no alteran los totales ni la diferencia del mes anterior.

### CU-07 Confirmar un pendiente
Confirmo, y si el monto cambió lo toco para corregirlo: el teclado no se abre solo. Recién ahí suma. También puedo omitirlo solo por ese mes, y las dos cosas se pueden deshacer. Se va de a poco, pero el cambio ya está guardado.

- Se guarda con la fecha de hoy. Si hoy es de otro mes, conserva la suya: lo de enero que pago el 31 de diciembre queda en enero.
- Al pagarlo lo puedo dividir con otras personas (CU-11). La deuda nace recién ahí, así que *Falta pagar* muestra siempre el total: es la plata que hay que tener.
- Un fijo propone la división que tiene guardada, y el pendiente lo avisa. Se puede cambiar antes de confirmar, y eso pasa a ser la próxima propuesta. Si esa vez no lo divido, deja de proponerla. Si pagó otra persona, la propuesta no cambia.
- Al deshacer uno dividido vuelve con el total, y se borra lo que debían los demás. Si alguien ya pagó o saldó su parte no se puede, y al editarlo dice por qué.
- Omitir uno que ya se había pagado dividido también borra lo que debían los demás, y se puede deshacer. Si alguien ya pagó o saldó su parte no se puede: avisa cómo seguir y lleva a su cuenta. Un pago se borra; una cuenta saldada no se reabre, así que una devolución se carga aparte: mi parte como ingreso, y lo que falte devolver, en su cuenta. Un pago parcial no dice de qué es, así que cuenta cualquiera posterior al gasto.
- *Deshacer*, en el aviso, vuelve todo a como estaba, también el monto que se propone el próximo mes. Desde *Listos*, más tarde, vuelve a pendiente con el monto que se pagó: el anterior no se guarda.
- Una compra con crédito dividida no se omite: lo que deben los demás es por la compra entera. Si no va, se borra.

### CU-28 Ver lo que falta pagar y cobrar
Desde que se abre el mes, aunque esté todo pendiente, se ve:

| Dato | Cómo se calcula |
|---|---|
| **Falta pagar** | Suma de los gastos pendientes |
| **Falta cobrar** | Suma de los ingresos pendientes |
| **Estimado a fin de mes** | Esperado + falta cobrar − falta pagar |

Se actualiza con cada confirmación. Mientras no haya ningún cierre (CU-09), el estimado parte del neto del mes. Es una estimación: no incluye los gastos del día a día que todavía no ocurrieron.

### CU-08 Hacer el control
En la tarjeta *Control* del **Mes** escribo cuánto hay en efectivo y en banco. La app suma el neto de las personas y muestra la diferencia al instante, sin cerrar el mes. Arriba de la pantalla se ve siempre cuánto tengo y, debajo, cuánto debería tener: tocarlo lleva al control.

- Los saldos se guardan solos y siguen ahí al volver, también después de cerrar el mes. Así, cada gasto que cargo muestra enseguida cómo queda la diferencia.
- Si son de otro día, dice de cuándo, para no compararlos por error con los gastos de hoy.

**Si no coincide**, al tocar la diferencia se abre *Qué puede ser*, con pistas para hacer memoria. Ninguna cambia la cuenta:

- **De dónde salió:** Mango recuerda la última vez que la cuenta coincidió. Compara cuánto cambió cada saldo desde entonces con lo que se anotó en efectivo y por banco, y así dice de cuál de los dos falta.
- **Un pasaje:** si uno subió y el otro bajó, es plata que pasó de un lado al otro, y no hace falta anotarla. Cuando solo uno de los cambios es múltiplo de 10.000, el pasaje es ese, porque en el cajero se sacan montos redondos; si no, es el menor de los dos. Se puede descartar con *No fue así*.
- **Lo que solés anotar:** categorías habituales con montos que entran en lo que falta, primero las que este mes no están. *Anotar* abre la carga con la categoría elegida, y al guardar se ve cuánto falta todavía.
- **Para repasar:** pendientes vencidos y personas a quienes les debo, por si ya pagué y no lo anoté. Si sobra plata, al revés: lo que falta cobrar y quienes me deben.

**Si no hay forma de saber qué es**, *Dejar en cero* anota lo que falta en *Otros gastos*, o lo que sobra en *Otros ingresos*, con la fecha de hoy (o la del último día, si el mes ya terminó) y la descripción *Diferencia sin identificar*. Es un movimiento común: suma en el mes, se puede deshacer, y si después me acuerdo lo corrijo. No es obligatorio: al cerrar el mes se vuelve a ofrecer, y también puede quedar sin identificar (CU-09).

| Desde que coincidía | Efectivo | Banco | Qué dice |
|---|---:|---:|---|
| Saco 150.000 del cajero | +150.000 | −150.000 | Un pasaje, no falta nada |
| Pago 16.000 en efectivo por dos y me transfieren 8.000 | −16.000 | +8.000 | Pasaron 8.000 al banco y faltan 8.000 del efectivo |
| Saco 150.000 y gasto 17.000 en efectivo | +133.000 | −150.000 | Saqué 150.000 y faltan 17.000 del efectivo |

### CU-09 Cerrar el mes
1. Hago el control (CU-08).
2. Para cada pendiente decido si pasa al mes siguiente o se descarta. Una compra con crédito dividida siempre pasa: descartarla dejaría anotado lo que deben los demás.
3. Si hay una diferencia, elijo qué hacer con ella:
   - **Anotarla** como un movimiento más, en *Otros gastos* o en *Otros ingresos*. Es lo que viene elegido. Lleva la fecha de hoy o, si el mes ya terminó, la de su último día: con la de hoy quedaría en el mes siguiente. Se puede corregir después, como cualquier otro.
   - **Dejarla aparte**: queda guardada como **sin identificar** y no suma a los gastos.
4. Confirmo. El mes queda **bloqueado**: sus movimientos y los saldos de efectivo, banco y deuda usados en el control ya no cambian.
5. El saldo real pasa a ser el saldo inicial definitivo del mes siguiente, que deja de ser provisorio.

- Los meses se cierran en orden.
- Si el mes siguiente ya tiene movimientos confirmados, se descuentan para obtener el saldo de cierre. Ejemplo: hay 100.000 reales y ya pagué 40.000 del mes siguiente, entonces el mes cerró con 140.000.

### CU-10 Corregir un mes cerrado
Un mes cerrado no se edita por accidente: primero hay que desbloquearlo. Al agregar o corregir un movimiento cambian los totales y la diferencia de ese mes. El saldo de cierre no cambia, porque era plata real, así que los meses posteriores no se alteran.

La excepción es una deuda olvidada, por ejemplo un gasto compartido que no anoté. Esa deuda ya existía al cerrar, así que se suma al saldo de cierre de ese mes y al de los siguientes. Las diferencias de los meses posteriores no cambian.

## Personas

### CU-11 Dividir un gasto
Elijo con quiénes lo comparto y quién pagó. Solo mi parte cuenta como gasto y el resto va al saldo de cada persona.

A las personas se las elige igual que en una deuda (CU-12): primero las más frecuentes, y el resto en *Más*.

Empieza en partes iguales, con el monto de cada uno a la vista:

- Se puede cambiar el de cualquiera. La diferencia queda en mi parte, así lo que deben los demás no cambia solo.
- Lo que debe cada uno se redondea para arriba a $ 100, así las listas se leen de un vistazo. Quien pagó pone el resto: $ 10.000 entre tres son $ 3.400, $ 3.400 y $ 3.200 míos. El total no cambia, porque es la plata que salió.
- Si alguien paga por más de uno, por ejemplo una pareja, se le marcan 2 o 3 partes. Al cambiar el total, la cuenta se ajusta sola.
- *Como la última vez* repite el último grupo con un toque, sin elegir a cada persona. No repite los montos escritos a mano, porque eran de otro total.

Se puede dividir al cargarlo o después, al corregirlo. En uno ya dividido se ven el total y las partes, y se pueden cambiar: Mango corrige lo que se anotó en cada persona, y se puede deshacer.

- Si pagó otra persona, se corrige solo mi parte, que es lo que le debo: el total no se guarda.
- Si alguien ya saldó su parte, o si es una compra con crédito, el monto y la división no cambian. La descripción, la categoría y la fecha, sí.
- Un pendiente se divide al pagarlo (CU-07): hasta entonces nadie me debe nada.
- En la cuenta de cada persona, tocar algo que salió de un gasto lleva a ese gasto, y al guardar se vuelve a la persona.

### CU-12 Anotar una deuda sin gasto
Para préstamos u otros casos: persona, monto, quién le debe a quién y una descripción. No crea ningún movimiento.

Los círculos muestran primero a las personas con las que más se anotó en los últimos tres meses. Si son más de ocho, *Más* muestra las demás.

Se pueden elegir varias. El monto se reparte **entre todas**, o es **para cada una** si se elige así. Al repartir, a todas les toca lo mismo, redondeado para arriba a $ 100: la suma puede pasarse un poco, y se lee antes de guardar. *Ajustar el monto de cada una* despliega los montos para cambiar cualquiera. Los demás no se mueven. A cada una se le anota lo suyo, y deshacer las borra a todas.

Se anota desde el botón **+**, que en la pantalla de una persona ya viene con ella elegida, o al agregar a alguien: ahí la primera deuda es opcional. Se puede deshacer.

Las personas se ordenan por cuánto me deben, de mayor a menor. Al final van aquellas a las que les debo yo.

### CU-13 Registrar un pago
- **Parcial:** se anota en la lista y se descuenta del total. La lista sigue abierta.
- **Total:** el saldo llega a cero y la lista se cierra (CU-15).

Se elige si fue por **Banco**, que es lo habitual, o en **Efectivo**. No cambia la deuda: sirve para saber de dónde falta plata (CU-08).

No es un gasto ni un ingreso.

Si es de dos personas que pagan juntas (CU-15), el total cierra las dos listas con un solo pago. Uno por menos pregunta de quién se descuenta.

### CU-14 Quedar a mano
Cierra la lista aunque el saldo no sea cero, para diferencias chicas o deudas que no se van a cobrar.

La diferencia se registra sola en la categoría **Ajustes**: como gasto si me debían, o como ingreso si debía yo. Así el control sigue dando bien y las demás categorías no se mezclan.

### CU-15 Ver, compartir y cerrar la lista de una persona
- Cada persona tiene una lista abierta con fecha, descripción y monto de cada anotación, y el saldo neto.
- **WhatsApp** abre el chat con la lista ya escrita, y la persona que usa Mango toca enviar. Hace falta haber guardado el número; sin él, se elige a quién mandarla. **Copiar** la deja lista para pegar en cualquier lado.
- El mensaje tiene una línea por anotación, `25/12 8.000 bebidas`, los pagos restando y el total. Incluye solo la lista de esa persona.
- Cuando el saldo se cancela, la lista desaparece de la vista principal y queda guardada en el historial de la persona, con la fecha de cierre.
- La próxima anotación con esa persona empieza una lista nueva.

**Dos personas que pagan juntas**, por ejemplo una pareja, conservan cada una su cuenta: pueden compartir unos gastos y deber además cosas propias. Se elige al editar a una, en *Paga junto con*, y vale para las dos.

- En Personas son una sola fila, con la suma. Al abrirla se ven **Juntos** o la cuenta de cada una.
- En *Juntos*, lo compartido va una sola vez, `6.800 internet (3.400 cada uno)`, y lo propio dice de quién es.
- **WhatsApp** y **Copiar** arman un solo mensaje. Si las dos tienen número guardado, se elige a quién mandarlo.
- Al dividir un gasto se elige a las dos, cada una con su parte. Marcar 2 partes sirve para quien paga por otra persona que no está en Mango.

## Planes de pago

### CU-16 Compra en cuotas
Cargo la compra con su monto total, el medio **crédito** (CU-18), la cantidad de cuotas y el primer mes. Cada mes aparece la que corresponde (3 de 6) como pendiente y cuenta como gasto cuando la pago.

- El total se reparte solo, y los centavos que sobran van en la primera cuota. Si hay interés, se carga el total con interés.
- De una compra empezada antes de usar la app se carga lo que falta pagar, con las cuotas que quedan.
- Al borrar una cuota se borran también las que faltan pagar. Las pagadas quedan.

### CU-17 Deuda que se devuelve de a poco
Cargo nombre, total, moneda y la categoría de sus pagos. Cada pago es un gasto en pesos que además descuenta del total. Si el plan es en dólares, anoto también cuántos entregué.

- La categoría del plan es independiente de lo que se compró. Ejemplo: "Devolución bicicleta" usa la categoría Deudas, y los arreglos de la bicicleta siguen en Bicicleta.
- Cuando se completa, pasa solo a *Terminados*.
- Al borrar un plan, sus pagos quedan como gastos.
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
Total de gastos e ingresos, y gastos por categoría en siete grupos que se abren al tocarlos. Los de Moto y Auto se suman a Transporte solo en este resumen. Al tocar *Entró* o *Salió* se ven los movimientos que los suman.

### CU-22 Comparar meses
Variación de cada categoría contra el mes anterior y contra el promedio de los seis anteriores.

El mes en curso se compara hasta el mismo día de los otros, para no medir medio mes contra uno entero. El total deja afuera las categorías de los fijos, porque pagar uno unos días antes cambiaría el resultado. En la lista, esas categorías se comparan con el mes entero.

Por defecto usa el mes de pago, que es el que coincide con el control. La vista por mes de compra muestra cuánto consumí realmente en cada mes, por ejemplo en el supermercado.

### CU-23 Evolución de la plata total
Saldo real de cada cierre a lo largo del tiempo, sin los dólares ahorrados.

### CU-37 Comparar el sueldo con la inflación
Elijo qué categorías de ingreso cuentan como sueldo y un mes de referencia. La app muestra si desde entonces le ganó o le perdió a los precios.

```text
Variación real = (sueldo actual ÷ sueldo de referencia) ÷ (1 + inflación acumulada) − 1
```

Ejemplo: el sueldo pasó de 100.000 a 150.000 y la inflación acumulada fue del 40 %. Le ganó por 7,1 %.

- Un ingreso extraordinario, como el aguinaldo, se puede excluir para que no distorsione.
- Los meses sin inflación publicada se muestran como provisorios.
- Los meses sin sueldo quedan vacíos, no en cero.
- Si no elijo un mes de referencia, es el de un año antes del último sueldo.
- Lo elegido se guarda en la cuenta, pero no en el respaldo: se vuelve a marcar en un momento.

### CU-38 Ver el resumen anual
- Total de ingresos, gastos y neto, y promedio por mes.
- Categorías ordenadas por gasto, y las que más subieron y bajaron contra el año anterior.
- Mes con mejor y peor neto.
- Se puede ver en pesos originales o en valores comparables (CU-24).
- Un año incompleto se compara con los mismos meses del año anterior, y se indica.
- El mes en curso no cuenta como el mejor ni el peor.
- Lo que la planilla histórica anotaba como *Ahorro* era plata del mes anterior: no suma como ingreso, y se informa aparte.

### CU-24 Ver valores comparables
Permite ver los montos en pesos originales, en pesos ajustados por inflación o en dólares blue de cada fecha. Si la fuente externa no responde, usa los últimos datos guardados e indica de cuándo son.

La vista, el mes, la moneda y lo que se desplegó en Análisis siguen igual al pasar a otra sección y volver. Al cerrar Mango se olvidan.

## Datos

### CU-34 Primer uso
Quien entra por primera vez elige entre importar un archivo (CU-25) o empezar de cero en tres pasos:

1. Cargar cuánto hay en efectivo y en banco. Es el saldo inicial.
2. Revisar las categorías sugeridas.
3. Agregar fijos, si quiere.

- Los pasos 2 y 3 se pueden saltear y completar después desde Ajustes. De cada paso se puede volver al anterior, con lo ya escrito.
- El saldo inicial se corrige desde Ajustes o desde el mes anterior al primero, hasta que se cierra otro mes. Cambia cuánto debería haber, sin tocar los movimientos ni las deudas.
- Las deudas que ya existían se cargan en Personas como saldo inicial y se suman a ese punto de partida, para que no aparezcan como diferencia.
- Se puede empezar en cualquier día del mes: lo que se tiene hoy queda como el cierre del mes anterior.
- Aparece solo si el servidor confirma que no hay nada cargado. Sin conexión o ante la duda, no se muestra.

### CU-25 Importar el historial
Se importa un archivo `.xlsx` descargado de la planilla histórica. La app nunca se conecta a la original.

- Antes de guardar muestra una vista previa con las correcciones propuestas y los casos dudosos.
- El nombre de la hoja define el mes. Si la fecha de una fila no coincide, se corrige y se conserva la original.
- Se aplica una tabla de equivalencias entre categorías viejas y nuevas.
- Una fila con gasto e ingreso a la vez es una precarga: en el mes abierto entra como pendiente. En meses anteriores se importa tal como sumaba.
- Los totales de cada mes tienen que coincidir con los de la planilla. Si no coinciden, no se importa.
- También entra el control de cada mes: saldo inicial, efectivo, banco y deudas. El último mes de la planilla queda abierto, y los más viejos, que no tenían control, sin diferencia.
- Si un mes ya se cerró en Mango, vale ese cierre.
- Las personas y sus saldos iniciales se cargan a mano.
- La copia puede traer una hoja *Equivalencias* con la categoría nueva de cada una, también según la descripción. Lo que no figure se elige en la vista previa.
- Si ya hay algo importado y se elige otra copia, primero ofrece corregir solo las categorías: muestra cuáles cambian, se puede deshacer, y los montos, las fechas y lo pagado quedan como están en Mango.
- Aparte, se puede importar todo de nuevo. Reemplaza solo lo importado antes, previa confirmación y después de descargar un respaldo. Lo cargado en Mango no se toca.

### CU-26 Respaldo automático en Drive
Una vez por día se guarda en Drive una planilla nueva con la fecha. Quedan las de los últimos 30 días y la última de cada mes, para poder volver atrás si un error llega al respaldo. Si alguna lista pierde de golpe más de la mitad, no se hace la copia y llega un correo. Usa el formato de CU-27.

Es solo para quien administra la app. Los demás usuarios tienen sus datos en la nube y la exportación manual.

### CU-27 Exportar a Excel
Un botón descarga todos los datos. El archivo cumple dos funciones: **restaurar** Mango si se pierde la base de datos y **seguir a mano** si algún día no se puede usar la app.

| Hoja | Contenido |
|---|---|
| **Leer primero** | Qué hay en cada hoja y cómo agregar un movimiento a mano |
| **Resumen** | Una fila por mes: ingresos, gastos, neto, falta cobrar y falta pagar |
| **Por categoría** | Gasto de cada categoría en cada mes |
| **Movimientos** | Una única tabla con todos los movimientos, incluidos los pendientes |
| **Cierres** | Saldo inicial, efectivo, banco y deudas de cada mes cerrado, con lo esperado, lo real y la diferencia |
| **Personas** y **Deudas** | El neto, el WhatsApp y con quién paga junto cada persona, y sus anotaciones con listas abiertas y cerradas, y por dónde fue cada pago |
| **Planes** | Deudas largas, con lo pagado y lo que falta. Las cuotas están en *Movimientos* |
| **Dólares** | Los que se sumaron o usaron sin comprar ni vender. Las compras y las ventas están en *Movimientos* |
| **Categorías**, **Fijos** y **Etiquetas** | Una hoja para cada uno. Las etiquetas de cada movimiento están en *Movimientos* |

- Hay una sola tabla de movimientos, y no una hoja por mes, para que agregar una fila actualice todo lo demás.
- *Resumen*, *Por categoría*, *Cierres* y *Personas* usan fórmulas, así que siguen funcionando sin la app.
- *Datos* dice de cuándo es la última copia descargada desde ese dispositivo y, pasados 30 días, sugiere otra. No avisa en ningún otro lugar.
- El archivo se puede volver a importar para restaurar todo, también si se le agregaron filas a mano. Primero se revisa completo, con los mismos límites del servidor: si algo no se puede guardar, dice en qué fila y no cambia nada. Antes de reemplazar hay que descargar lo actual. Una prueba automática verifica que exportar e importar no pierda ni cambie nada.

### CU-29 Entrar y salir
- Se entra con la cuenta de Google, y solo pueden hacerlo los emails invitados.
- Los datos están en la nube. Al reinstalar la app o entrar desde otro dispositivo, con el login vuelve todo.
- Lo único que se puede perder al desinstalar es lo cargado sin conexión que no llegó a sincronizarse. Por eso la app lo muestra siempre (CU-04).
- Al salir se borran los datos guardados en ese dispositivo. Si hay cambios sin sincronizar, avisa antes.
- Si al abrir ya no hay una sesión, también se borra lo que haya quedado. Si hay cambios sin sincronizar, o no se puede saber, se conserva y lo avisa.

### CU-35 Administrar invitados
Solo lo ve y lo usa quien administra la app.

- Permite agregar un email, ver la lista y quitar el acceso. La app no manda correos: el enlace se comparte a mano.
- Antes de cargar datos, el invitado ve qué se guarda y quién puede acceder técnicamente.
- Quien administra no ve en la app los movimientos de los demás.
- Al quitar el acceso se bloquea la sincronización, pero los datos se conservan por si vuelve a ser invitado. Se borran si la persona lo pide.
- Nadie puede darse a sí mismo el rol de administrador: se asigna fuera de la app. Tampoco se le puede quitar el acceso a quien administra.

### CU-30 Eliminar mi cuenta
Borra de la nube todos los datos del usuario, su acceso y su cuenta, y también la copia del dispositivo. Antes ofrece exportarlos y pide una confirmación explícita, porque no se puede deshacer: escribir una palabra y volver a confirmar la cuenta de Google.

- Hace falta conexión. Si se corta por la mitad, se repite y sigue desde donde quedó.
- Quien administra no puede eliminarse desde la app, porque nadie más podría invitar ni quitar el acceso.
- Para volver a usar Mango hay que ser invitado otra vez.

### CU-31 Ocultar saldos
Un toque reemplaza por puntos el saldo, los ingresos y los gastos totales, para usar la app con gente al lado. Los campos de efectivo y banco y la diferencia no se muestran, porque dirían lo mismo. Los movimientos, los pendientes y las deudas se siguen viendo. La preferencia se recuerda en ese dispositivo.

## Etapas

| Etapa | Resultado | Casos |
|---|---|---|
| **0. Base técnica** | App vacía instalada en el iPhone y la Mac, con login, publicación y pruebas automáticas | CU-29 |
| **1. Registro diario** | Se carga y se consulta un mes completo, con datos de prueba | CU-01 a 07, 21, 28, 31 a 33 |
| **2. Historial y respaldo** | Está todo el historial y hay copia de seguridad | CU-25 a 27, 30, 36 |
| **3. Control** | Reemplaza la planilla y las listas de deudas. Es la versión 1.0 | CU-08 a 16, 18 |
| **4. Planes y análisis** | Deudas largas, dólares, comparaciones e inflación | CU-17, 19, 20, 22 a 24, 37 |
| **5. Organización** | Etiquetas y resumen anual | CU-38, 39 |
| **6. Invitados** | Otras personas pueden usarla con sus propios datos | CU-34, 35 |
| **7. Uso diario** | Ajustes que surgieron de usarla: saldos desde Mes, buscar o anotar una diferencia, dividir al editar y al pagar, deudas más rápidas, WhatsApp, lista y detalle en la compu, dibujos y tema | CU-01, 02, 03, 07 a 09, 11 a 13, 15, 21, 22, 31, 33 |

El orden responde a tres criterios:
- **El respaldo llega antes que el uso real.** Recién al terminar la etapa 2 se cargan copias de datos reales.
- **Los invitados llegan al final**, cuando la app ya se usó un tiempo y es estable.
- **Lo que afecta la forma de guardar los datos se prevé desde la etapa 1**, aunque se vea después: etiquetas, fecha de compra, planes y frecuencia de los fijos.

El desarrollo se prueba con datos inventados. La planilla original no se modifica nunca: lo que se importa es una copia (CU-25).

## Ideas para después
Compromisos de los próximos meses, metas de ahorro, recordatorios, deudas compartidas entre dos usuarios (cada uno acepta lo que recibe, así nadie cambia el saldo de otro), importación de resúmenes bancarios, presupuestos por categoría y widgets.

## Descartado
- **Conexión directa con bancos o billeteras:** el riesgo de seguridad es desproporcionado para el proyecto.
- **Análisis con IA externa:** tiene costo y envía datos financieros a otro servicio.
- **Fotos de comprobantes:** suman almacenamiento y complejidad para poco beneficio.
