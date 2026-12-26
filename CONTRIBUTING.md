# Flujo de trabajo

Usamos GitHub Flow: `main` siempre funciona y cada cambio entra por un pull request corto.

## Cómo se divide el trabajo

| Nivel | Qué es | Ejemplo |
|---|---|---|
| **Milestone** | Una etapa | `Etapa 1: Registro diario` |
| **Issue** | Un caso de uso o una tarea técnica, con criterios para darlo por terminado | `CU-01 Cargar un movimiento rápido` |
| **Pull request** | Un paso que se puede revisar solo | `feat(movements): validar los datos de un movimiento` |
| **Commit** | Un cambio con un único propósito | `test(movements): rechazar montos en cero` |

Un issue puede necesitar varios pull requests. Los intermedios lo mencionan con `Refs #12` y el último lo cierra con `Closes #12`.

Los issues de cada etapa se crean al empezarla, para aprovechar lo aprendido en la anterior.

## De la idea a la app
1. **Issue** en el milestone de su etapa.
2. **Rama** desde `main`, con tipo, número de issue y tema: `feat/12-validar-movimiento`.
3. **Commits** chicos.
4. **Pull request:** explica qué cambia, por qué se hizo así y cómo probarlo.
5. **Verificaciones automáticas:** formato, tipos, pruebas y build. Un aviso indica si se superan las 400 líneas, sin bloquear la integración.
6. **Prueba:** los cambios visibles incluyen un enlace a una versión con datos ficticios. Los técnicos, un resumen corto de qué mirar.
7. **Aprobación:** el dueño del proyecto aprueba todos los pull requests.
8. **Integración** con *squash*: cada pull request queda como un solo commit en `main`, y la rama se borra.

## Reglas de los pull requests
- **Tamaño:** menos de 200 líneas como meta y 400 como máximo, sin contar archivos generados. Si se pasa, se divide. La documentación que se lee junta puede ser una excepción, justificada en la descripción.
- **Un solo tema:** una función nueva no se mezcla con un arreglo, un refactor o un cambio de formato.
- **`main` siempre funciona:** lo que está a medias no se ve en la app hasta estar completo.
- **Dos abiertos como máximo**, para que las revisiones no se acumulen.

Un caso de uso suele dividirse en este orden: datos y validación, reglas de seguridad, guardado, pantalla y prueba del recorrido completo.

## Commits y títulos
Formato [Conventional Commits](https://www.conventionalcommits.org/es/): `tipo(área): descripción`. El título del pull request usa el mismo formato, porque se convierte en el commit de `main`.

```text
feat(movements): agregar la carga rápida
fix(people): corregir el saldo al borrar un gasto dividido
```

- **Tipos:** `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.
- **Áreas:** `app`, `auth`, `ui`, `movements`, `month`, `control`, `people`, `plans`, `analytics`, `data`, `backup`. Un cambio general usa `app`.
- La descripción empieza con un verbo en infinitivo, en minúscula y sin punto final. Título de hasta 72 caracteres.
- El cuerpo explica el porqué cuando no es evidente.

## Idioma
El código va en inglés. La interfaz, la documentación, los issues y los commits van en español.

## Pruebas
- **Cálculos** (control, cierre, deudas, cuotas): siempre con pruebas unitarias.
- **Reglas de seguridad:** contra el emulador de Firebase.
- **Recorridos principales:** pruebas en el navegador.
- Un error corregido suma una prueba que lo reproduce.

## Decisiones
Una decisión difícil de revertir se documenta en `docs/decisiones/`, con las alternativas y el motivo. Si cambia, se escribe una nueva que reemplaza a la anterior.

Lo que se puede cambiar sin tocar los datos va en `docs/decisiones-de-uso.md`, y ahí se corrige. Un problema de interfaz que también le puede pasar a otra app se suma a `docs/patrones.md`, con la forma de comprobarlo.

## Versiones
Al terminar una etapa se publica una versión con sus notas: `v0.1.0` para la etapa 1, `v0.2.0` para la 2 y `v1.0.0` para la 3, que reemplaza la planilla. Desde ahí, cada etapa suma una versión menor (`v1.1.0`) y los arreglos una de corrección (`v1.1.1`).

## Datos personales
Nunca se suben datos reales, planillas ni credenciales. Los ejemplos y las pruebas usan datos inventados. Lo privado va en `private/` o `data/`, que git ignora.
