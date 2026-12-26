# Patrones de interfaz

Problemas que aparecieron al usar Mango todos los días, y cómo quedaron resueltos. Sirven para revisar o empezar otra app: cada uno dice cómo comprobar si le pasa.

La [guía de diseño](diseno.md) dice cómo es Mango. Acá está lo que no depende de Mango.

## Cómo revisar otra app con esto
1. **Usarla antes de leer el código:** hacer la tarea principal completa, en un teléfono de verdad y con el teclado abierto.
2. **Recorrer los "Cómo comprobarlo"** y anotar solo lo que falla.
3. **Ordenar por frecuencia:** algo leve que pasa veinte veces por día molesta más que algo grave una vez por año.
4. **Arreglar la pieza compartida**, no la pantalla. Si no hay una, crearla es el arreglo.
5. **No copiar el aspecto.** El azul noche y las tarjetas son de Mango; lo que se traslada es la solución.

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
- **Solución:** la letra se calcula con el ancho que queda libre, descontando lo que comparte el renglón, y el alto no cambia.
- **Cómo comprobarlo:** escribir el número más largo que se acepta, en la pantalla más angosta.

### El error va junto al dato
- **Problema:** faltaba un dato que había quedado fuera de la vista, y Guardar parecía no hacer nada.
- **Solución:** el mensaje aparece junto al campo, y la pantalla y el foco van hasta ahí.
- **Cómo comprobarlo:** tocar Guardar con el formulario vacío y desplazado hasta el final.

## Moverse

### Volver depende de cómo se llegó
- **Problema:** desde una tarjeta se entraba a otra sección sin forma de volver.
- **Solución:** si se llegó desde otra pantalla, hay Volver y regresa ahí. Desde la barra de secciones no, porque es un cambio de lugar.
- **Cómo comprobarlo:** seguir cada enlace entre secciones y buscar la salida, con la app instalada, sin los botones del navegador.

### Al volver, todo sigue como estaba
- **Problema:** corregir algo en el medio de una lista llevaba otra vez al principio, con los filtros y lo desplegado perdidos.
- **Solución:** se recuerdan la altura, los filtros y lo abierto, hasta cerrar la app. La altura se recupera cuando llegan los datos: antes no hay a dónde bajar.
- **Cómo comprobarlo:** bajar bastante, abrir algo, guardar y volver.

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
- **Cómo comprobarlo:** resolver tres seguidas rápido. Ninguna tiene que esperar a la anterior.

### Todo responde al apoyar el dedo
- **Problema:** nada cambiaba al tocar, y se tocaba dos veces.
- **Solución:** los botones se hunden apenas y las filas cambian de fondo, con la forma de cada control.
- **Cómo comprobarlo:** mantener apretado cada tipo de control. Un botón redondo con un recuadro cuadrado delata que usa el efecto del navegador.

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
- **Problema:** un color que parecía legible no llegaba al mínimo.
- **Solución:** una prueba automática lee los colores y falla por debajo de 4,5:1, en claro y en oscuro, también sobre lo translúcido.
- **Cómo comprobarlo:** medir cada texto con su fondo más desfavorable.

## Web instalada en el teléfono

| Problema | Solución | Cómo comprobarlo |
|---|---|---|
| Mantener apretado un botón abre una vista previa o lo arrastra | `-webkit-touch-callout: none`, `-webkit-user-drag: none` y cancelar `dragstart` | Mantener apretado cada enlace |
| Con el teclado abierto, la barra de abajo flota en el medio | Detectarlo con `visualViewport` y ocultarla | Abrir el teclado y desplazarse |
| La app ignora el tamaño de letra elegido en el iPhone | `font: -apple-system-body` en la raíz, y medidas en `rem` | Agrandar la letra en Ajustes del teléfono |
| Al tocar un campo, la pantalla se acerca | Letra de 16 px o más en los campos | Tocar cada campo |
| El contenido queda debajo de la muesca o del gesto de inicio | `viewport-fit=cover` y `env(safe-area-inset-*)` | Mirar los bordes en un teléfono con muesca, también horizontal |
| La barra que se achica salta al llegar al final | Pedir un recorrido mínimo y descontar el rebote de los extremos | Llegar al final con impulso |
| Una versión nueva recarga en medio de una carga | Descargarla sola y activarla cuando la persona toca *Actualizar* | Publicar con un formulario a medio completar |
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
