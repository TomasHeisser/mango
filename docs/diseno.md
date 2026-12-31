# Diseño y experiencia de uso

Liviano y parejo: de día un solo celeste, de noche un azul que se aclara apenas hacia abajo, números protagonistas y un color suave por grupo de categorías. El durazno queda para el **+**. Por qué se resuelve cada cosa así, y cómo comprobarlo en otra app, está en [Patrones de interfaz](patrones.md). Las referencias son las [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) de Apple, las [heurísticas de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/) y [WCAG 2.2](https://www.w3.org/TR/WCAG22/) nivel AA.

## Principios
1. **Cargar tiene que ser más rápido que dejarlo para después.** Meta: menos de 10 segundos desde que se abre la app.
2. **Primero lo importante.** Cada pantalla responde una pregunta, y el detalle aparece al tocar.
3. **Deshacer antes que confirmar.** Solo se pide confirmación para lo que no tiene vuelta atrás.
4. **Nada ocurre en silencio.** Siempre se sabe si algo se guardó, si falta sincronizar o si hubo un error.
5. **Mismas palabras en todos lados.** Los términos son los de los [casos de uso](casos-de-uso.md).

## Pantallas

| Sección | Pregunta que responde | Casos |
|---|---|---|
| **Mes** (inicio) | ¿Cómo vengo y qué me falta pagar? | CU-06 a 10, 21, 28 |
| **Movimientos** | ¿En qué gasté? | CU-02, 03, 33, 39 |
| **Personas** | ¿Quién me debe y a quién le debo? | CU-11 a 15 |
| **Análisis** | ¿Cómo cambió con el tiempo? | CU-22 a 24, 37, 38 |

- **iPhone:** barra inferior con las cuatro secciones, y el botón **+** separado a su derecha: cargar es una acción y no una sección. En Personas abre una deuda, y en una persona ya viene elegida: por eso esa pantalla no tiene otro **+**.
- **La barra lleva solo dibujos.** Son cuatro, siempre en el mismo lugar, y el nombre queda para los lectores de pantalla y el menú de la computadora. La sección elegida se nota de dos maneras: su dibujo se rellena y el fondo que la marca se desliza hasta ella. La barra no se achica al bajar: se movía muchas veces por día, justo donde se apoya el dedo. En Mes, Ajustes se va con el contenido porque se usa poco, y el mes elegido queda fijo porque dice de cuándo son los números.
- **iPhone horizontal:** también barra inferior, porque el menú lateral necesita alto.
- **Mac y Windows:** menú lateral, tabla editable y atajos de teclado. En Mes, el número principal y lo que viene ocupan todo el ancho; debajo quedan los gastos a la izquierda y el control a la derecha.
- **Lista y detalle:** en una ventana ancha, un movimiento o una persona se abre al lado de su lista. Al cargar, lo que se estaba mirando queda a la izquierda, y al guardar el formulario queda listo para el próximo. Son las mismas direcciones que en el teléfono.
- **Atajos:** **N** carga, **/** busca, las flechas recorren la lista y **Esc** cierra. Las letras se pueden apagar en Ajustes, porque a quien dicta se le activarían solas (WCAG 2.1.4).
- **Volver** aparece arriba a la izquierda siempre que se llega desde otra pantalla, también con el botón **+**, y regresa a donde se estaba, a la misma altura de la lista. Desde la barra no aparece, porque es un cambio de sección. Es una flecha con cola, para no confundirla con las que cambian de mes.
- **Encabezado:** en Mes, Movimientos y Análisis, el mes ocupa el lugar del título. Al tocarlo se abre un calendario con el año y sus doce meses. Al cargar, ese lugar es para elegir gasto, ingreso o deuda, y no está la barra: se guarda o se cierra.
- **Una fila que se abre lleva una flecha a la derecha**, y una que solo informa, no. La lista de movimientos no la necesita, porque ahí se abren todas.
- **Listas de Ajustes:** cada fila se abre con todas sus acciones. Ordenar los fijos es un modo aparte.
- **Mes** empieza por lo que tenés, sin tarjeta y con el número más grande. Debajo, una cápsula dice cuánto deberías tener y cuánto falta o sobra: al tocarla baja al control y lo marca un instante. Después va *Lo que viene*, con los pendientes de costado, el control, donde se escriben los saldos, y los gastos en siete grupos que se abren al tocarlos. Al final, *Cierre y planes* reúne el cierre y lo que dura más de un mes: cuotas, deudas largas y dólares ahorrados (CU-16, 17, 19 y 20).
- **Movimientos** empieza por cuánto salió y lo que viene, plegado. Después, cada día lleva una cápsula con su total, que acompaña mientras pasan los suyos.
- **Personas** separa en dos tarjetas a quienes te deben y a quienes les debés: el título lo dice una vez, y cada fila muestra solo el monto.
- **Ajustes** reúne fijos, categorías, etiquetas, datos, tema y cuenta. Invitados aparece solo para quien administra.
- **Análisis** se divide en tres vistas: Meses, Evolución y Año. La moneda y el crédito se eligen en un botón del encabezado, que cambia de color si no están como siempre.
- **Etiquetas:** cada una muestra cuánto suma y en qué. También se ponen a varios movimientos juntos, desde Buscar.
- **Primer uso:** antes de cargar nada dice qué se guarda, dónde y quién puede verlo. Es la única pantalla sin menú, porque todavía no hay nada que recorrer.
- **Gráficos:** un solo color para lo elegido y neutro para el resto. Al tocar un mes se lo elige. El valor se lee arriba y no junto al dedo, siempre hay una lista con los mismos números, y ocultar los montos también los oculta ahí.

## Carga rápida
Lo que se va a guardar se lee como una frase: *Gasté $ 5.000 en Salidas hoy, con banco*. Las palabras subrayadas se cambian ahí mismo: el medio pasa de banco a efectivo con un toque, y la fecha abre el calendario. En una deuda, *Me debe* pasa a *Le debo*. Cargar un gasto común sigue siendo +, monto, categoría y Guardar.

En el teléfono la pantalla crece desde el botón **+** y vuelve a él al guardar o cerrar. Al guardar, el **+** muestra una tilde por un instante.

Qué se está cargando se distingue con un color por tipo, solo en detalles: el signo **$**, los subrayados y lo elegido arriba. El fondo no cambia, y el color nunca va solo, porque la frase también lo dice.

El cursor empieza en el monto. En la computadora ya se puede escribir; en el iPhone, el teclado se abre al tocarlo, porque el sistema no deja abrirlo solo al cambiar de pantalla. Al pasar entre Gasto, Ingreso y Deuda, o al editar algo que ya existe, no se abre solo: taparía lo que se acaba de elegir. Mientras está abierto, la barra de abajo se oculta. Después del monto hay dos caminos, y los dos terminan en Guardar:

- **Tocar una categoría** en la grilla. Están las siete más usadas, con su dibujo, y *Todas*. Todos los dibujos son de un mismo tono, y el elegido se invierte: así lo que resalta es la elección. Guardar va pegado a la grilla.
- **Escribir la descripción**, y la categoría sugerida queda marcada en la grilla. Debajo de la descripción se dice cuál es, para verlo antes de guardar, y se cambia con un toque.

El monto muestra los puntos de miles mientras se escribe, para que un cero de más salte a la vista. Lo escrito se conserva si se pasa a otra pantalla. Al volver aparece arriba a la derecha el símbolo de *Empezar de nuevo*, que lo borra y se puede deshacer, también en una deuda. Si falta algo, el error aparece junto a ese dato y la pantalla va hasta ahí.

En **Deuda**, el orden es la frase, las personas, con las más frecuentes primero, Guardar y la descripción. Con más de una persona elegida aparece si el monto es entre todas o para cada una, con el resultado escrito debajo. Ajustar el de cada una está plegado. Al final va agregar a alguien, que es lo que menos se usa.

Debajo de Guardar queda lo opcional: descripción, *Con crédito*, que pide las cuotas y el primer pago, dividir y etiquetar. Los dos últimos están plegados, para no frenar la carga habitual.

## Dividir
Es el mismo panel al cargar, al corregir y al pagar un pendiente. Plegado dice con quiénes y cuánto me toca, así se puede confirmar sin abrirlo.

- **Se elige con los mismos círculos que en Deuda**, con las personas más frecuentes primero.
- **Todas las partes están a la vista** y se escriben ahí mismo. No hay que elegir antes entre partes iguales o montos: empieza en iguales, y al tocar un monto cambia solo.
- **Mi parte absorbe la diferencia**, también la del redondeo a $ 100. Se ve en la última fila, y es la única que no se escribe.
- **Volver a partes iguales** aparece solo si algo cambió.
- **Quién pagó** y **Otra persona** van al final, porque se usan menos.
- **Como la última vez** aparece si no hay nadie elegido, y desaparece al elegir.
- Al pagar un pendiente, la fila dice *Con Ana* o *Con 3 personas*: varios nombres la estirarían.

## Dos que pagan juntas
Arriba del saldo se elige qué cuenta se ve: *Juntos*, o la de cada una. El título y el saldo cambian con ella, y el resto de la pantalla es igual. Editar a una persona está solo en su cuenta.

## Buscar
Un campo de búsqueda y filtros en botones debajo. Empieza con el mes que se estaba mirando, así ya hay una lista para filtrar. El mes va a la vista y se quita con un toque; si queda algo afuera, lo dice. Sin nada que acote la búsqueda no hay resultados: se ofrecen las últimas búsquedas, que quedan solo en el dispositivo, y las categorías más usadas. Los activos se ven y se quitan con un toque. El total de los resultados queda fijo mientras se recorre la lista, separada por mes.

## Primer uso
Tres pasos como máximo, con la opción de saltear los que no son imprescindibles. Se llega a cargar el primer gasto en menos de dos minutos.

## Sistema visual

| Elemento | Definición |
|---|---|
| **Color** | Celeste parejo de día, sin degradado, y azul profundo de noche. El durazno va solo en el **+**: en más lugares, nada resaltaría. Guardar y lo elegido usan la tinta de los textos de día, y un durazno claro de noche. Cada grupo de categorías tiene un color suave, todos con la misma intensidad, en su dibujo y en la barra del Mes. Lo que entra va en verde. Todos los valores están en `src/styles/tokens.css` |
| **Tarjetas** | El número principal de cada pantalla va sin tarjeta, así se encuentra enseguida. Lo demás va en una tarjeta amplia y sin borde: de día alcanza con el fondo para distinguirla, y de noche lleva un filo de luz. El borde aparece si el dispositivo pide más contraste |
| **Profundidad** | La barra de abajo y los botones del encabezado flotan: son translúcidos y el contenido pasa por detrás. Es lo único translúcido, para que se note qué está encima. Con más contraste o menos transparencia en el dispositivo son sólidos y con borde |
| **Campos** | El nombre va siempre arriba, y adentro no hay ejemplos: un texto que se borra al escribir se olvida, y parece un dato ya completado. Solo el monto principal muestra un 0. Tienen un fondo distinto al de alrededor, sin borde. El borde vuelve si el dispositivo pide más contraste |
| **Tipografía** | Figtree, con cifras del mismo ancho para que las columnas alineen. Es redondeada y clara en los números, y le da a Mango un aspecto propio e igual en iPhone, Mac y Windows. La del sistema no pesaba nada, pero cambiaba en cada dispositivo. Pesa 19 KB, está alojada en Mango y funciona sin conexión: pedirla a otro sitio le avisaría cada vez que se abre la app. Si no llega a cargar, se usa la del sistema. Cuatro tamaños de monto: el principal de la pantalla, los totales, los de una lista y los de apoyo. Todas las secciones llevan el mismo título |
| **Montos** | Formato argentino: `$ 12.500`. Los centavos se muestran solo si existen |
| **Modo claro y oscuro** | Sigue al dispositivo, o el que se elija en Ajustes |
| **Botones** | Salen de `src/shared/buttons.module.css`. Hay una sola acción principal por pantalla o tarjeta |
| **Dibujos** | Uno por categoría y la inicial de cada persona, siempre junto a su nombre y en un cuadrado redondeado. Un botón lleva solo el dibujo si no hay duda (buscar, editar, ajustes, las secciones); si la hay, lleva la palabra debajo. El mango aparece únicamente al entrar y donde no hay nada para mostrar |
| **Respuesta** | Lo que se toca responde al apoyar el dedo: los botones se hunden apenas y las filas cambian de fondo |
| **Avisos** | Aparecen arriba, para no tapar Guardar, y no se van mientras se los lee ni si se cambia de aplicación. Se cierran con su botón o deslizándolos hacia arriba |
| **Movimiento** | Transiciones breves, para responder, para ubicar o para que algo no aparezca de golpe. Todo lo que se toca responde al apoyar el dedo. Una sección, un mes o una vista de Análisis entra desde el lado hacia el que se fue, en un cuarto de segundo y sin demorar el toque. Lo que marca una opción elegida se desliza hasta la siguiente. Lo que se despliega se abre y se cierra en su lugar, y si se lo toca a mitad de camino sigue desde ahí. La carga crece desde el **+** y vuelve a él. Si el teléfono ya la movió al deslizar el dedo, no se repite. Lo que se paga se tilda, se eleva y los demás ocupan su lugar, sin demorar el guardado. Los dos números del Mes giran cuando cambian, para ver el efecto de lo que se anotó. Si el usuario prefiere menos movimiento, solo cambian el color y la opacidad |

## Accesibilidad
- Contraste mínimo de 4,5:1 en textos, también en los de la barra con cualquier color detrás. Si el dispositivo pide más contraste, aumenta y los campos llevan un borde de al menos 3:1.
- Zonas táctiles de al menos 44 × 44.
- Ningún dato depende solo del color: gastos e ingresos llevan signo y texto.
- Todo se puede usar con teclado y lector de pantalla, y con el texto agrandado al 200 %: si un monto no entra al lado de su nombre, baja de renglón.
- Al cambiar de pantalla, el foco va al título para que un lector anuncie dónde se está.

## Estados
Cada pantalla se diseña con sus cinco estados: con datos, vacía, cargando, sin conexión y con error. Los errores dicen qué pasó y cómo seguir. *Cargando…* aparece solo si tarda más de un segundo, igual en todas, y nunca se dice que no hay nada sin saberlo.

## Cómo se diseña cada pantalla
1. Boceto navegable con datos inventados.
2. Prueba del dueño en su iPhone y su Mac.
3. Ajustes y recién después implementación.
