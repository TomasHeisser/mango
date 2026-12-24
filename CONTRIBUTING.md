# Flujo de trabajo

Usamos GitHub Flow: `main` siempre funciona y cada cambio entra por un pull request corto.

## De la idea a la app
1. **Issue:** describe el problema, el caso de uso y cómo se sabe que está terminado.
2. **Rama** desde `main`: `feat/12-carga-rapida`, con el número del issue.
3. **Commits** chicos, cada uno con un solo propósito.
4. **Pull request:** explica qué cambia, por qué se hizo así y cómo probarlo. Cierra el issue con `Closes #12`.
5. **Verificaciones automáticas:** formato, tipos, pruebas y build.
6. **Prueba:** cada pull request genera una versión de prueba con datos ficticios.
7. **Aprobación e integración:** el dueño del proyecto prueba y decide. Se integra con *squash*, así cada cambio queda como un solo commit en `main`.

## Commits
Formato [Conventional Commits](https://www.conventionalcommits.org/es/), con el tipo en inglés y la descripción en español:

```text
feat: agregar carga rápida de gastos
fix: corregir el saldo al borrar un gasto dividido
```

Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.

## Idioma
El código va en inglés. La interfaz, la documentación, los issues y los commits van en español.

## Pruebas
- **Cálculos** (control, cierre, deudas, cuotas): siempre con pruebas unitarias.
- **Reglas de seguridad:** contra el emulador de Firebase.
- **Recorridos principales:** pruebas en el navegador.
- Un error corregido suma una prueba que lo reproduce.

## Decisiones
Una decisión difícil de revertir se documenta en `docs/decisiones/`, con las alternativas y el motivo. Si cambia, se escribe una nueva que reemplaza a la anterior.

## Versiones
Cada etapa es un *milestone*. Al publicar se crea una versión `v0.1.0`, `v0.2.0`, etc. con sus notas. La `v1.0.0` es la que reemplaza la planilla.

## Datos personales
Nunca se suben datos reales, planillas ni credenciales. Los ejemplos y las pruebas usan datos inventados. Lo privado va en `private/` o `data/`, que git ignora.
