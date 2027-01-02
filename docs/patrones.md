# Patrones de interfaz

Problemas que aparecieron al usar Mango todos los días, y cómo quedaron resueltos. Sirven para revisar o empezar otra app: cada uno dice cómo comprobar si le pasa.

La [guía de diseño](diseno.md) dice cómo es Mango. Acá está lo que no depende de Mango.

## Cómo revisar otra app con esto
1. **Usarla antes de leer el código:** hacer la tarea principal completa, en un teléfono de verdad y con el teclado abierto.
2. **Recorrer los "Cómo comprobarlo"** y anotar solo lo que falla.
3. **Ordenar por frecuencia:** algo leve que pasa veinte veces por día molesta más que algo grave una vez por año.
4. **Arreglar la pieza compartida**, no la pantalla. Si no hay una, crearla es el arreglo.
5. **No copiar el aspecto.** Los colores y las tarjetas son de Mango; lo que se traslada es la solución.

## Recorrido corto
Diez minutos, en el teléfono, que encuentran la mayoría:

1. Hacer la tarea principal contando los toques, y repetirla enseguida.
2. Guardar con el formulario vacío. Después, con el número más largo y el nombre más largo.
3. Dejar algo a medio escribir, ir a otra sección y volver.
4. Bajar en una lista larga, abrir algo, guardar y volver.
5. Seguir cada enlace entre secciones y buscar cómo se vuelve.
6. Mantener apretado cada tipo de botón y cada enlace.
7. Borrar algo, deshacer y comparar todos los totales.
8. Usarla en modo avión, y después recuperar la conexión.
9. Letra al 200 %, modo oscuro y teléfono en horizontal.
10. Mirar capturas de todas las pantallas juntas: qué se toca, qué se repite y qué sobra.

## Escribir datos

### El teclado se abre solo cuando conviene
- **Problema:** al tocar *Editar* o *Pagar* se abría el teclado y tapaba lo que se quería ver.
- **Solución:** se abre solo si escribir es claramente lo próximo, como el monto de algo nuevo. En lo demás, al tocar el campo.
- **Cómo comprobarlo:** entrar a cada formulario en el teléfono. Si lo primero que se hace es cerrar el teclado, sobra.

### El valor probable viene puesto
- **Problema:** se pedían datos que casi siempre son iguales.
- **Solución:** fecha de hoy, medio habitual, las opciones más usadas primero y la división de la última vez. Todo a la vista y se cambia con un toque.
- **Por qué:** confirmar es más rápido que elegir. A la vista, porque un valor escondido termina en un error.
- **Cómo comprobarlo:** contar los toques de la tarea más frecuente. Cada uno que se repite igual es un valor por defecto que falta.

### No elegir un modo antes de ver el resultado
- **Problema:** para dividir un gasto había que elegir entre "partes iguales" y "a mano" antes de ver ningún monto.
- **Solución:** mostrar el resultado del caso común, ya editable. Al tocarlo cambia de modo solo, y un botón vuelve atrás.
- **Cómo comprobarlo:** buscar selectores que solo deciden qué campos aparecen. Muchas veces el campo puede estar siempre.

### Alguien absorbe la diferencia
- **Problema:** al cambiar una parte de un total, las demás se movían o dejaban de sumar.
- **Solución:** una sola se ajusta, siempre la misma, y se ve cuál es.
- **Cómo comprobarlo:** cambiar un número de un grupo que tiene que sumar un total. Tiene que quedar claro qué otro cambió.

### El nombre del campo va siempre afuera
- **Problema:** unos campos tenían el nombre arriba y otros un ejemplo adentro, que se borraba al escribir.
- **Solución:** nombre arriba y campo vacío, en todos.
- **Por qué:** un ejemplo adentro se confunde con un dato ya cargado, y al borrarse no se sabe qué pedía.
- **Cómo comprobarlo:** completar un formulario y mirarlo: ¿se entiende qué es cada cosa?

### La zona de toque es más grande que el dibujo
- **Problema:** un monto grande respondía solo al tocar el 0.
- **Solución:** toda la fila responde, con 44 × 44 px como mínimo. Se agranda lo que se toca, no lo que se ve.
- **Cómo comprobarlo:** tocar cerca de cada control, no en el centro.

### Un número largo se achica antes que cortarse
- **Problema:** con seis cifras, el monto quedaba cortado por el botón de al lado.
- **Solución:** la letra se calcula con el ancho que queda libre, descontando lo que comparte el renglón, y el alto no cambia. En una lista primero baja de renglón, y se achica solo si ahí tampoco entra. Vale para todos los montos, porque salen del mismo componente.
- **Cómo comprobarlo:** escribir el número más largo que se acepta, en la pantalla más angosta y con la letra al 200 %.

### El error va junto al dato
- **Problema:** faltaba un dato que había quedado fuera de la vista, y Guardar parecía no hacer nada.
- **Solución:** el mensaje aparece junto al campo, y la pantalla y el foco van hasta ahí.
- **Cómo comprobarlo:** tocar Guardar con el formulario vacío y desplazado hasta el final.

### Lo escrito no se pierde, y se puede descartar
- **Problema:** salir a mirar otra cosa borraba lo que se estaba cargando. Al recuperarlo solo, no había forma de empezar de cero.
- **Solución:** se conserva hasta cerrar la app. Al volver aparece un símbolo para empezar de nuevo, en el mismo lugar en todos los formularios. No hace falta un texto: lo escrito ya se ve. Al corregir algo sí, porque parecería que ya está guardado. Como se puede tocar sin querer, se deshace. Si el original cambió mientras tanto, se elige con cuál seguir antes de guardar.
- **Cómo comprobarlo:** dejar cada formulario por la mitad, ir a otra sección y volver.

### El orden sigue a lo que más se cambia
- **Problema:** agregar a alguien nuevo, que casi nunca pasa, estaba antes que la fecha.
- **Solución:** primero lo que se completa siempre, después lo que a veces se corrige, y al final lo excepcional.
- **Cómo comprobarlo:** anotar qué campos se tocaron en las últimas diez cargas y compararlo con el orden de la pantalla.

### Lo frecuente primero, sin que nada se mueva
- **Problema:** con muchas opciones, elegir obligaba a buscar.
- **Solución:** dos filas con las más usadas en los últimos meses, y *Más* en el último lugar. El orden se fija al abrir, y lo elegido siempre queda a la vista. Lo que aparece o se va al elegir, debajo de las opciones.
- **Cómo comprobarlo:** elegir algo de *Más*, cerrarlo y mirar si se sigue viendo. Nada tiene que cambiar de lugar mientras se está por tocar.

### Lo mismo para varios se hace una vez
- **Problema:** anotar algo a tres personas, o corregir veinte filas, era repetir la tarea.
- **Solución:** elegir varios y aplicarlo junto. *Deshacer* también los revierte juntos.
- **Cómo comprobarlo:** buscar tareas que se repiten cambiando un solo dato.

### Un número ambiguo muestra su resultado
- **Problema:** con varios elegidos, un monto podía ser para cada uno o entre todos.
- **Solución:** la pregunta aparece solo cuando hay duda, con lo más común ya elegido y el resultado escrito debajo.
- **Cómo comprobarlo:** pedirle a otra persona que diga qué se va a guardar, antes de tocar Guardar.

### Una sugerencia tiene que acertar
- **Problema:** completar sola una opción equivocada cuesta más que no completarla.
- **Solución:** sugerir solo si la mayoría de los casos parecidos coincide. Queda marcada, dice que es una sugerencia y se cambia con un toque.
- **Cómo comprobarlo:** contar cuántas de las últimas sugerencias hubo que corregir.

## Moverse

### Volver depende de cómo se llegó
- **Problema:** desde una tarjeta se entraba a otra sección sin forma de volver.
- **Solución:** si se llegó desde otra pantalla, hay Volver y regresa ahí. Desde la barra de secciones no, porque es un cambio de lugar.
- **Cómo comprobarlo:** seguir cada enlace entre secciones y buscar la salida, con la app instalada, sin los botones del navegador.

### Al volver, todo sigue como estaba
- **Problema:** corregir algo en el medio de una lista llevaba otra vez al principio, con los filtros y lo desplegado perdidos.
- **Solución:** se recuerdan la altura, los filtros y lo abierto, hasta cerrar la app. La altura se recupera cuando llegan los datos: antes no hay a dónde bajar.
- **Cómo comprobarlo:** bajar bastante, abrir algo, guardar y volver.

### Lo elegido para mirar vale en todas las secciones
- **Problema:** se elegía el mes anterior, y al pasar a otra sección volvía al actual.
- **Solución:** las secciones que muestran un período comparten el elegido, hasta cerrar la app. Tocar la sección donde ya se está vuelve al actual.
- **Cómo comprobarlo:** elegir otro período, recorrer todas las secciones y volver a la primera.

### Una acción no es una sección
- **Problema:** el botón para cargar estaba mezclado con los de moverse.
- **Solución:** va separado y con otra forma. Lo que abre es una pantalla propia, sin la barra: se termina o se cierra.
- **Cómo comprobarlo:** en la barra, cada botón tiene que responder "¿a dónde voy?" y ninguno "¿qué hago?".

### Lo que se puede tocar se distingue
- **Problema:** unas filas abrían otra pantalla y otras solo informaban, y se veían iguales.
- **Solución:** una flecha a la derecha en las que se abren. En una lista donde se abren todas no hace falta.
- **Cómo comprobarlo:** mirar una captura, sin tocar nada, y marcar qué se abre. Después compararlo con la app.

### Los números llevan a su detalle
- **Problema:** un total llamaba la atención, y para entenderlo había que buscar a mano.
- **Solución:** tocarlo abre la lista ya filtrada, que suma exactamente lo mismo.
- **Cómo comprobarlo:** tocar cada total. Si abre algo, comparar la suma.

### Buscar empieza con algo útil
- **Problema:** al entrar mostraba todo el historial. Vacío tampoco servía.
- **Solución:** empieza con lo que se estaba mirando, como un filtro que se ve y se quita. Si hay resultados afuera, lo dice.
- **Cómo comprobarlo:** abrir Buscar sin escribir nada. ¿Lo que aparece ayuda?

### Un solo botón para cada cosa
- **Problema:** la pantalla tenía dos botones **+** que hacían lo mismo.
- **Solución:** queda uno, siempre en el mismo lugar, y abre lo que corresponde a donde se está.
- **Cómo comprobarlo:** en una captura, buscar dos controles con el mismo resultado.

### Después de guardar se ve el efecto
- **Problema:** al guardar se volvía a un lugar donde no se notaba nada.
- **Solución:** si se llegó desde otra pantalla, vuelve ahí; si no, va a donde aparece lo guardado. En la computadora, donde se cargan varios seguidos, queda lista para el próximo.
- **Cómo comprobarlo:** guardar algo con fecha de otro mes. ¿Se ve dónde quedó?

### Ir lejos no son doce toques
- **Problema:** para ver un mes del año pasado había que tocar la flecha una vez por mes.
- **Solución:** las flechas quedan para lo cercano, y tocar el título abre un calendario.
- **Cómo comprobarlo:** contar los toques hasta el dato más viejo.

### Un control aparece solo donde hace algo
- **Problema:** el botón para ocultar los montos estaba también en Ajustes.
- **Solución:** cada control va en las pantallas donde tiene efecto. Lo que se repite en el encabezado tiene que justificarse en cada una.
- **Cómo comprobarlo:** recorrer las pantallas y tocar todo lo que se repite. Si no cambia nada, sobra ahí.

## Responder

### Deshacer en lugar de "¿estás seguro?"
- **Problema:** una confirmación suma un toque siempre, y se acepta sin leer.
- **Solución:** hacerlo y ofrecer deshacer unos segundos. La pregunta queda para lo que no tiene vuelta atrás.
- **Ojo:** deshacer tiene que revertir **todo** lo que se cambió, también en otras pantallas. Acá, deshacer un pago dividido dejaba las deudas anotadas.
- **Cómo comprobarlo:** deshacer cada acción y comparar todos los totales con los de antes, no solo la fila.

### Los avisos no tapan lo que sigue
- **Problema:** el aviso cubría Guardar durante cinco segundos.
- **Solución:** arriba, se cierran con un botón o deslizando, y no se van mientras se los toca ni con la app en segundo plano. Los errores no se van solos.
- **Cómo comprobarlo:** provocar un aviso y tratar de repetir la acción enseguida.

### La animación no demora nada
- **Problema:** una fila resuelta desaparecía de golpe y no se entendía cuál era.
- **Solución:** se guarda en el momento, y la fila se cierra después, ya sin responder. Quien prefiere menos movimiento ve solo el resultado.
- **Cómo comprobarlo:** resolver tres seguidas rápido. Ninguna tiene que esperar a la anterior. Después, cambiar de pantalla a mitad de una: no puede quedar nada duplicado.

### Lo que se despliega queda a la vista
- **Problema:** al tocar *Pagar* en una fila de más abajo, *Confirmar* quedaba detrás de la barra fija.
- **Solución:** desplazar lo justo al abrirlo, con `scrollIntoView({ block: 'nearest' })` y un `scroll-margin` que descuente el encabezado y la barra.
- **Cuidado en React:** no devolver esa llamada desde `useEffect`. En Chrome es una promesa, React la toma como la limpieza del efecto y la pantalla queda en blanco al cerrar. En Safari no pasa, así que hay que probarlo en los dos.
- **Cómo comprobarlo:** desplegar la última fila que se ve entera. El botón que sigue tiene que quedar a la vista.

### Todo responde al apoyar el dedo
- **Problema:** nada cambiaba al tocar, y se tocaba dos veces.
- **Solución:** los botones se hunden apenas y las filas cambian de fondo, con la forma de cada control.
- **Cómo comprobarlo:** mantener apretado cada tipo de control. Un botón redondo con un recuadro cuadrado delata que usa el efecto del navegador.

### El resultado cambia mientras se escribe
- **Problema:** había que guardar para saber si la cuenta daba bien.
- **Solución:** los datos simples se guardan solos y el resultado se actualiza al lado, en el momento.
- **Cómo comprobarlo:** cambiar un número y mirar si hay que tocar algo más para ver qué provocó.

### La pantalla no se vacía al cambiar
- **Problema:** al pasar de mes, todo desaparecía un instante y volvía.
- **Solución:** se deja lo anterior hasta tener lo nuevo.
- **Cómo comprobarlo:** pasar rápido entre períodos y buscar parpadeos.

## Mostrar

### El color de acento va en tres lugares
- **Problema:** con el acento en botones, dibujos, barras y enlaces, nada resaltaba.
- **Solución:** solo en la acción principal, en lo que confirma y en lo elegido. Los grupos usan colores suaves, todos con la misma intensidad.
- **Cómo comprobarlo:** entrecerrar los ojos frente a la pantalla. Lo que se distingue tiene que ser lo que hay que tocar.

### Lo que hace lo mismo se ve igual
- **Problema:** elegir una opción se veía de tres maneras distintas.
- **Solución:** una pieza compartida por cada función: elegir, confirmar, abrir, mostrar un total.
- **Cómo comprobarlo:** poner capturas de todas las pantallas juntas y agrupar los controles por lo que hacen.

### Una instrucción fija sobra
- **Problema:** textos como "Escribí cuánto tenés para ver si falta" quedaban siempre, también para quien ya sabía.
- **Solución:** que el control se explique solo. Un texto de ayuda va únicamente mientras no hay nada, o si el resultado no es obvio.
- **Cómo comprobarlo:** borrar cada texto de ayuda. Si nada se vuelve confuso, no hacía falta.

### Lo que varía no estira la fila
- **Problema:** con varios nombres, una fila ocupaba cinco renglones.
- **Solución:** un resumen de largo parecido ("Con 3 personas"), con el detalle al abrirla.
- **Cómo comprobarlo:** probar con el nombre más largo, con diez elementos y con la letra al 200 %.

### Lo de una vez por mes no ocupa el lugar de todos los días
- **Problema:** botones que se usan una vez por mes ocupaban media pantalla.
- **Solución:** arriba lo diario, al final lo mensual, y lo muy raro en Ajustes. Algo puede aparecer solo cuando corresponde.
- **Cómo comprobarlo:** anotar cuántas veces por mes se usa cada cosa, y comparar ese orden con el de la pantalla.

### Contraste medido, no a ojo
- **Problema:** un color que parecía legible no llegaba al mínimo, y el borde de los campos casi no se veía.
- **Solución:** una prueba automática lee los colores y falla por debajo de 4,5:1 en los textos y de 3:1 en lo que delimita un control, en claro y en oscuro, también sobre lo translúcido.
- **Cómo comprobarlo:** medir cada texto con su fondo más desfavorable.

### Lo urgente se distingue y lo resuelto se pliega
- **Problema:** algo vencido hacía dos semanas se veía igual que lo demás, y lo ya hecho seguía ocupando lugar.
- **Solución:** lo vencido va primero y dice desde cuándo. Lo resuelto se junta en un renglón con la cantidad.
- **Cómo comprobarlo:** cargar uno vencido, uno próximo y tres resueltos.

### Lo que está en cero no ocupa lugar
- **Problema:** había tarjetas y totales que solo decían 0.
- **Solución:** se muestran cuando hay algo. Si el cero es una buena noticia, se dice con palabras.
- **Cómo comprobarlo:** mirar la app el primer día del mes.

### Un título nombra lo que hay
- **Problema:** títulos como "En qué gastaste" ocupaban más y decían menos.
- **Solución:** un nombre corto, con las palabras de quien la usa, sin hablarle ni sonar a informe: "Gastos por categoría".
- **Cómo comprobarlo:** leer solo los títulos. Tiene que entenderse qué hay en cada parte.

### Solo se compara lo comparable
- **Problema:** medio mes contra uno entero parecía un ahorro.
- **Solución:** se compara hasta el mismo día, o solo los períodos que están completos en los dos lados, y se dice cuáles.
- **Cómo comprobarlo:** abrir las comparaciones a principio de mes.

### Un dato viejo dice de cuándo es
- **Problema:** un saldo escrito días atrás parecía el de hoy.
- **Solución:** se conserva, con su fecha al lado.
- **Cómo comprobarlo:** volver a la app después de una semana y mirar qué parece actual y no lo es.

### Ocultar es para mirar con gente al lado
- **Problema:** ocultar todos los montos dejaba la app sin uso.
- **Solución:** se tapan solo los totales, siempre con la misma cantidad de puntos: el largo también es una pista.
- **Cómo comprobarlo:** ocultar y hacer la tarea principal. Tiene que poder terminarse.

## Web instalada en el teléfono

| Problema | Solución | Cómo comprobarlo |
|---|---|---|
| Mantener apretado un botón abre una vista previa o lo arrastra | `-webkit-touch-callout: none`, `-webkit-user-drag: none` y cancelar `dragstart` | Mantener apretado cada enlace |
| Con el teclado abierto, la barra de abajo flota en el medio | Detectarlo con `visualViewport` y ocultarla | Abrir el teclado y desplazarse |
| La app ignora el tamaño de letra elegido en el iPhone | `font: -apple-system-body` en la raíz, y medidas en `rem` | Agrandar la letra en Ajustes del teléfono |
| Al tocar un campo, la pantalla se acerca | Letra de 16 px o más en los campos, con `max(1em, 16px)`: en `rem` baja si se elige letra chica | Tocar cada campo con la letra más chica de Ajustes |
| El contenido queda debajo de la muesca o del gesto de inicio | `viewport-fit=cover` y `env(safe-area-inset-*)` | Mirar los bordes en un teléfono con muesca, también horizontal |
| Al pasar a modo oscuro con la app abierta, queda una franja del color anterior detrás de la hora | El sistema copia el color del encabezado fijo una sola vez: renovar ese elemento con cada modo. `theme-color` no alcanza | Cambiar de modo desde el Centro de control, sin cerrar la app |
| Al abrir se ve un instante con los colores del otro modo | El modo elegido se aplica recién cuando llega el código de la app: elegirlo en un archivo propio muy chico, lo primero de la página. En la cabecera frenaría a los demás archivos | Elegir el modo contrario al del teléfono, cerrar la app y volver a abrirla |
| Una versión nueva recarga en medio de una carga | Descargarla sola y activarla cuando la persona toca *Actualizar* | Publicar con un formulario a medio completar |
| Con letra grande o un nombre largo, la página queda más ancha que el teléfono | `minmax(0, 1fr)` en las grillas, `min-width: 0` en las filas y `overflow-wrap` | Raíz al 200 % en 320 px: `scrollWidth` igual al ancho |
| En horizontal aparece el menú de computadora y el botón fijo tapa el formulario | Decidir también por la altura, no solo por el ancho | Girar el teléfono en cada formulario |
| El marco de lo enfocado sale cortado | La tarjeta lo recorta en las puntas: dibujarlo 3 px hacia adentro y con las esquinas redondeadas | Recorrer las listas con Tab |
| Al cambiar de pantalla, el lector no dice dónde se está | Llevar el foco al título | Navegar con VoiceOver |
| Salir con cambios sin subir los pierde | Avisar antes de salir. Es de los pocos casos para preguntar | Cargar en modo avión y cerrar la sesión |
| El teléfono borra lo guardado sin sincronizar | Pedir almacenamiento persistente, y mostrar siempre qué falta sincronizar | Cargar algo en modo avión |

## Datos que dan confianza

### Lo que se deduce no se guarda
- **Problema:** una diferencia guardada quedaba vieja al anotar el gasto que faltaba.
- **Solución:** guardar lo que alguien anotó y calcular lo demás al mostrarlo ([decisión 0010](decisiones/0010-calcular-en-lugar-de-guardar.md)).
- **Cómo comprobarlo:** corregir un dato viejo y mirar todos los números que dependen de él.

### Lo que cambia junto se guarda junto
- **Problema:** un gasto dividido son varios registros, y guardar solo algunos descuadra las cuentas.
- **Solución:** una sola operación para todos, y otra igual para deshacerlos.
- **Cómo comprobarlo:** cortar la conexión justo al guardar algo que toca más de un registro.

### Una cuenta cerrada no se mueve sola
- **Problema:** corregir algo viejo podía cambiar un saldo que ya se había dado por bueno.
- **Solución:** lo cerrado se bloquea, y abrirlo es una acción aparte. Si algo no se puede cambiar, se dice por qué.
- **Cómo comprobarlo:** editar algo de un período cerrado y mirar los posteriores.

### Una regla nueva no cambia lo viejo
- **Problema:** al empezar a redondear, corregir una descripción vieja podía cambiar lo que debía alguien.
- **Solución:** lo ya guardado conserva sus números, y la regla vale para lo nuevo.
- **Cómo comprobarlo:** después de cambiar un cálculo, abrir y guardar algo anterior sin tocarlo. Nada tiene que moverse.

### Se junta para mostrar, no para guardar
- **Problema:** dos cuentas que se cobran juntas invitaban a mezclarlas en una.
- **Solución:** cada una conserva lo suyo, y una vista las suma. Separar después lo mezclado no se puede.
- **Cómo comprobarlo:** preguntarse si lo que hoy va junto podría separarse mañana.

### Los datos se pueden sacar
- **Problema:** todo dependía de que la base no fallara.
- **Solución:** descargar todo en un formato que se entiende sin la app, y restaurarlo. Reemplazar los datos obliga a descargar antes los actuales, y el respaldo automático no pisa uno bueno con uno casi vacío.
- **Cómo comprobarlo:** descargar, borrar todo en una cuenta de prueba, restaurar y comparar los totales.

### Lo que se comparte sale listo
- **Problema:** para pasar una lista había que copiarla a mano y darle forma.
- **Solución:** un botón arma el texto como se escribiría en un mensaje, y otro lo copia. Lo envía la persona, nunca la app sola.
- **Cómo comprobarlo:** pegarlo en un chat. No tiene que hacer falta corregir nada.
