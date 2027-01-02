# Decisiones de uso

Por qué Mango se comporta así, y qué se descartó. Son decisiones que se pueden cambiar sin tocar los datos guardados. Las difíciles de revertir están en [decisiones técnicas](decisiones/), y el detalle de cada caso, en los [casos de uso](casos-de-uso.md).

Si una cambia, se corrige acá en el mismo pull request.

## Cargar

| Decisión | Por qué | Descartado |
|---|---|---|
| Al guardar en el teléfono se va al Mes de ese movimiento. Si se llegó desde una pista o una persona, se vuelve ahí | Se ve el efecto enseguida, también si es de otro mes | Quedarse en la carga: en el teléfono casi siempre se anota uno |
| En la compu la carga queda lista para otro | Ahí se cargan varios seguidos, y el balance está al lado | – |
| Lo escrito se conserva al cambiar de pantalla, hasta cerrar la app o salir de la cuenta | No perderlo por mirar otra cosa | Guardarlo también al cerrar: aparecería algo viejo |
| Al corregir algo, lo que quedó sin guardar lo dice con un texto | Al cargar, lo escrito ya se ve. Al corregir, parecería que ya está guardado | Preguntar antes de salir: interrumpe cada vez |
| Si el original cambió mientras se corregía, se elige con cuál seguir antes de guardar | Guardar pisaría un cambio que no se vio | Combinar los dos solo: el resultado no sería el que se ve |
| Las categorías más usadas van primero, según los últimos tres meses, y el orden se fija al abrir. Al corregir, igual | Los botones no saltan mientras se elige | Ordenarlas a mano |
| Una elegida que no estaba a la vista ocupa el último lugar | Adelante correría a todas, y se tocaría otra | Ponerla primera |
| Una categoría se sugiere solo si más de la mitad de lo parecido coincide | Una sugerencia equivocada cuesta más que ninguna | Sugerir siempre |
| La sugerida queda marcada y lo dice | Alcanzan monto, descripción y Guardar | Mostrarla sin marcar: un toque más cada vez |
| El monto permite sumar, pero no restar ni multiplicar | Un ticket con varios montos es lo común | Una calculadora: haría falta un teclado propio |
| Se aceptan `12,50` y `12.50` | Algunos teclados de iPhone solo tienen punto | – |
| La carga es una frase con palabras que se tocan | Se revisa de una leída antes de guardar | Campos con su título: más altos, y Guardar quedaba lejos de las categorías |
| El medio pasa de banco a efectivo con un toque, y el crédito va aparte, abajo | Los dos primeros son los de todos los días. El crédito pide cuotas y fecha | Las tres opciones a la vista, en otro renglón |
| El tipo cambia el color de unos detalles, no de la pantalla | Se nota sin cansar | Todo el fondo de color; que sea siempre igual |
| Monto máximo de 100.000 millones de pesos | Frena un error de tipeo sin molestar | – |
| Cargar varios en una tabla, solo en pantallas grandes | No entra en un teléfono | Una versión en tarjetas |

## El mes

| Decisión | Por qué | Descartado |
|---|---|---|
| El número grande es *Tenés*, y debajo va *Deberías tener* con lo que falta o sobra | Lo primero que se quiere saber es cuánta plata hay. Lo otro sirve para controlarla | Solo *Deberías tener*: no se veía cuánto había |
| Si los saldos son de otro día, *Tenés* lleva la fecha | Se escriben a mano, así que cargar un gasto no lo cambia: cambian *Deberías tener* y lo que falta | Restarle los gastos solo: dejaría de ser lo que se contó |
| Sin saldos escritos, el número grande es *Deberías tener* y la cápsula invita a anotarlos | Un *Tenés* sin contar sería inventado | Dejar el lugar vacío |
| Mes, Movimientos y Análisis comparten el mes elegido. Tocar en la barra Mes o Movimientos, si ya se está ahí, vuelve al actual | Mirar un mes anterior suele seguir en otra sección, y había que elegirlo de nuevo en cada una | Abrir siempre en el actual; que cada sección recuerde el suyo |
| Los saldos se escriben en Mes y se guardan solos | Es lo que se hace al entrar | Una pantalla aparte para el control |
| Se guardan al dejar de escribir o al ir a otra pantalla, y solo con los dos completos | Irse enseguida perdía el último | Guardar en cada tecla, o al pasar a otra app: quedarían montos por la mitad |
| Un saldo de otro día dice de cuándo es | Compararlo con los gastos de hoy engaña | Borrarlo |
| En Movimientos, cada día lleva arriba una cápsula con su total, y lo pendiente va plegado | Los montos usan todo el ancho y se ve de qué día es lo que pasa | El día al costado: angostaba las filas. Lo pendiente mezclado con lo ya pagado |
| Una persona se abre en su propia pantalla | Ahí están también el pago, el mensaje y corregir | Desplegarla en la lista, como en el boceto: esas acciones no entrarían |
| Los pendientes van juntos y de costado en *Lo que viene*, con *Falta pagar* y *Falta cobrar* sumados aparte | Ocupan el alto de uno solo, y el control queda más a mano. Lo que entra lleva su signo y dice *Cobrar* | Dos listas hacia abajo: empujaban el control fuera de la vista |
| Lo vencido va primero y lo dice | Es lo que hay que resolver | Respetar siempre el orden de los fijos |
| *Listos* queda plegado, con la cantidad | Lo resuelto no necesita lugar | – |
| Un fijo que no corresponde un mes se omite, no se borra | Borrado, se volvería a ofrecer | – |
| Cambiar un fijo pregunta si también cambia el pendiente del mes | Podría pisar un monto ya ajustado | Aplicarlo solo |
| *Cerrar* aparece desde el día 25 | Antes ocupa lugar sin servir | Mostrarlo siempre |

## Diferencias y cierre

| Decisión | Por qué | Descartado |
|---|---|---|
| Al cerrar viene elegido anotar la diferencia | Deja la cuenta completa y se puede corregir | Dejarla siempre aparte, que sigue como opción |
| Si el mes ya terminó, se anota en su último día | Con la fecha de hoy quedaría en el mes siguiente, y en este seguiría faltando | Usar siempre hoy |
| Va a *Otros gastos* u *Otros ingresos*, con *Diferencia sin identificar* | Se la encuentra si después se recuerda qué era | Una categoría propia |
| Nunca se anota sola | Esconder una diferencia tiene que ser una decisión | Ajustarla automáticamente |
| El saldo inicial se corrige hasta que se cierra otro mes, y se puede deshacer | Desde ese cierre la cuenta sigue con plata real: cambiarlo no movería nada, o dejaría una diferencia en un mes ya cerrado | Corregir también los cierres siguientes |
| Un mes cerrado se bloquea en la app, y *Corregir* lo levanta | Evita un cambio sin querer | Impedirlo del todo |
| Un pendiente por más de lo que falta no aparece como pista | No puede ser la explicación | – |

## Personas

| Decisión | Por qué | Descartado |
|---|---|---|
| Solo mi parte es un gasto | El resto es plata que vuelve | Anotar el total y después un reintegro |
| La deuda nace al pagar, nunca con el pendiente | Nadie debe algo que todavía no se pagó | Anotarla al abrir el mes |
| Las partes empiezan iguales y todas se pueden escribir | Cubre lo común sin elegir antes un modo | Un selector entre partes iguales y a mano |
| Lo que se le saca a alguien queda en mi parte | Lo que deben los demás no cambia solo | Repartirlo entre todos |
| Las partes iguales se redondean para arriba a $ 100, y quien pagó pone el resto | Una lista de números redondos se lee de un vistazo, y a los demás les toca lo mismo | Centavos exactos; redondear también el total, que no coincidiría con la plata que salió |
| Una división hecha antes de redondear conserva sus montos | Corregir la descripción no puede cambiar lo que debe alguien | Volver a calcularla |
| Alguien puede pagar por 2 o 3 partes | Si cambia el total, la cuenta se ajusta sola | Escribir el monto cada vez |
| Dos que pagan juntas conservan cada una su cuenta, y *Juntos* las suma | Una puede deber cosas que la otra no | Una sola persona con 2 partes, donde no se distingue lo de cada una; una cuenta de grupo |
| Son una sola fila en Personas y se abren en *Juntos* | Es como se cobra, y la suma de la fila es la que se ve al entrar | Dos filas |
| Un pago por menos del total pregunta de quién es | Repartirlo solo inventaría un acuerdo entre ellas | Descontarlo de lo más viejo |
| Una deuda con varias personas se reparte entre todas, y se puede cambiar a *Para cada una* | Suele conocerse el total. El resultado se lee antes de guardar | Preguntarlo aunque haya una sola |
| Al repartirla, a todas les toca lo mismo aunque la suma se pase un poco | Una lista pareja no necesita explicación | Que la última ponga el resto |
| Cambiar el de una no mueve los demás | Lo que deben los otros no cambia solo | Volver a repartir lo que falta |
| Dividir y Deuda eligen a las personas con los mismos círculos | Se aprende una vez, y con muchas personas no ocupa media pantalla | Un botón con cada nombre |
| Los círculos no cambian de lugar mientras se carga | Se elige por el lugar, y uno que se mueve hace tocar otro | Pasar adelante a la elegida |
| Con quién se divide un fijo se puede elegir al crearlo, y se actualiza con lo que se cambie al pagar | Se sabe desde el principio, y suele repetirse. Igual que el monto | Solo recordar la última vez: la primera había que esperar a pagarlo |
| La deuda de un fijo nace al pagarlo, aunque ya se sepa con quién se divide | Hasta entonces nadie debe nada, y *Falta pagar* es la plata que hay que tener | Anotarla al abrir el mes |
| Si alguien ya saldó, el monto y la división no cambian | Movería una cuenta cerrada | Reabrir la cuenta de esa persona |
| Un fijo que ya pagó otra persona no se omite hasta borrar ese pago | Sin la deuda, el pago quedaría suelto y cambiaría lo que debe | Borrar también el pago: es plata que se movió |
| Una compra con crédito dividida no se omite ni se descarta al cerrar: pasa de mes o se borra | La deuda es por la compra entera, y una cuota omitida no dice cuánto descontar | Descontar la parte de esa cuota |
| Lo que salió de un gasto se corrige en el gasto | Las partes siguen coincidiendo | Editar la deuda suelta |
| Lo que ya se debía al empezar cambia el punto de partida, desde cualquier pantalla y también al corregirlo o borrarlo | Es la misma deuda: no puede dar otra diferencia según dónde se anote | Que solo cuente al agregar a la persona |
| Si pagó otra persona, se guarda solo mi parte | Es lo único que me afecta | Guardar también lo que deben los demás |
| Un pago pregunta si fue por banco o en efectivo | Ayuda a saber de dónde falta plata | – |
| El mensaje de WhatsApp lo envía la persona | La app no manda nada en su nombre | Enviarlo sola |

## Buscar y analizar

| Decisión | Por qué | Descartado |
|---|---|---|
| Buscar empieza con el mes que se miraba | Ya hay una lista para filtrar | Empezar vacío, o con todo el historial |
| Sin algo que acote no hay resultados | Miles de resultados no responden nada | Exigir siempre dos filtros |
| Los filtros no quedan en la dirección | Lo buscado no termina en el historial del navegador | Compartir una búsqueda como enlace |
| El mes en curso se compara hasta el mismo día | Medio mes contra uno entero engaña | – |
| Esa comparación deja afuera los fijos | Pagar uno antes cambiaría el resultado | – |
| El promedio usa seis meses | Con más se mezclaría otra época | – |
| El resumen anual compara solo los meses que están en los dos años | Un año a medias contra uno entero engaña | Completar los que faltan |
| La plata total no incluye los dólares | El control tampoco los cuenta | Sumarlos a la cotización del día |

## Avisos y errores

| Decisión | Por qué | Descartado |
|---|---|---|
| Deshacer en lugar de confirmar, durante 10 segundos | Una pregunta frecuente se acepta sin leer | – |
| Un aviso común se va a los 5 segundos; un error queda | Que no pase inadvertido | – |
| Los avisos van arriba | Abajo tapaban Guardar | Una franja propia, que movería la pantalla |
| *Cargando…* aparece si los datos tardan más de un segundo, y nunca se dice que no hay nada sin saberlo | Una pantalla en blanco parece vacía o rota; antes del segundo sería un parpadeo | Mostrarlo siempre; dibujar la pantalla en gris |
| *Sin sincronizar* aparece recién al segundo y medio | Con conexión no molesta | Mostrarlo siempre |
| Salir con cambios sin sincronizar pregunta antes | Se perderían, y no tiene vuelta atrás | Impedir la salida |
| Sin sesión al abrir, los datos se borran solo si ya se sincronizó todo | Nadie eligió salir: perder un cambio es peor que dejar la copia, y se avisa | Borrar siempre; no borrar nunca |
| Ocultar tapa solo los totales, siempre con `••••` | El largo de un número también es una pista | Tapar todos los montos |

## Datos y cuenta

| Decisión | Por qué | Descartado |
|---|---|---|
| Lo que se usó se archiva; se borra solo lo que nunca se usó | El historial no pierde su categoría | – |
| Reemplazar los datos obliga a descargar antes lo actual | Siempre queda vuelta atrás | Solo preguntar |
| El respaldo diario guarda 30 días, y no se hace si alguna lista pierde más de la mitad | Un error se puede descubrir días después | Una sola copia que se pisa |
| Perder menos de 3 elementos no frena el respaldo | Borrar a mano la única etiqueta no es un error | Avisar siempre: se dejaría de leer |
| El tema, los atajos y ocultar son de cada dispositivo | Dependen de dónde se usa | Sincronizarlos |
| El recordatorio de descargar la copia está solo en Datos, en una línea | Los invitados no tienen respaldo automático, pero un aviso insistente se ignora | Un aviso al abrir la app |
| Quitarle el acceso a alguien no borra sus datos | Se puede volver a invitar | – |
| Un respaldo se revisa entero antes de restaurarlo, y una prueba compara esos límites con los del servidor | Se guarda de a tandas: un rechazo por la mitad dejaría datos mezclados | Confiar en que el servidor avise |
| Eliminar la cuenta pide dos confirmaciones | Es lo único que no se puede deshacer | – |
