# Diseño y experiencia de uso

Estilo minimalista, cercano a iOS: mucho aire, números protagonistas y un solo color de acento. Las referencias son las [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) de Apple, las [heurísticas de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/) y [WCAG 2.2](https://www.w3.org/TR/WCAG22/) nivel AA.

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
| **Movimientos** | ¿En qué gasté? | CU-02, 03 |
| **Personas** | ¿Quién me debe y a quién le debo? | CU-11 a 15 |
| **Análisis** | ¿Cómo cambió con el tiempo? | CU-19, 20, 22 a 24 |

- **iPhone:** barra inferior con las cuatro secciones y el botón **+** al centro, al alcance del pulgar.
- **Mac y Windows:** menú lateral, tabla editable y atajos de teclado.
- Planes, categorías, fijos, datos y cuenta están en Ajustes.

## Carga rápida
Se abre con el teclado numérico listo. Después del monto aparecen las categorías más usadas. Tocar una alcanza para poder guardar; fecha, medio, descripción y división quedan a la vista con sus valores por defecto.

## Sistema visual

| Elemento | Definición |
|---|---|
| **Color** | Neutros y acento mango. En claro, `#B45309` para textos y enlaces; `#FFB020` para rellenos con texto oscuro. En oscuro, `#FFB020` |
| **Tipografía** | La del sistema, con cifras del mismo ancho para que las columnas alineen |
| **Montos** | Formato argentino: `$ 12.500`. Los centavos se muestran solo si existen |
| **Modo claro y oscuro** | Sigue al dispositivo |
| **Movimiento** | Transiciones breves, desactivadas si el usuario prefiere menos animación |

## Accesibilidad
- Contraste mínimo de 4,5:1 en textos.
- Zonas táctiles de al menos 44 × 44.
- Ningún dato depende solo del color: gastos e ingresos llevan signo y texto.
- Todo se puede usar con teclado y lector de pantalla, y con el texto agrandado.

## Estados
Cada pantalla se diseña con sus cinco estados: con datos, vacía, cargando, sin conexión y con error. Los errores dicen qué pasó y cómo seguir.

## Cómo se diseña cada pantalla
1. Boceto navegable con datos inventados.
2. Prueba del dueño en su iPhone y su Mac.
3. Ajustes y recién después implementación.
