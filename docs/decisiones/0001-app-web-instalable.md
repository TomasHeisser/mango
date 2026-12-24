# 0001. App web instalable

**Estado:** aceptada

## Contexto
Tiene que funcionar en iPhone, Mac y, si se puede, Windows, sin costo. La desarrolla una sola persona con ayuda de IA.

## Decisión
Una app web instalable (PWA) con React, TypeScript y Vite.

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **App web instalable** | Un solo código para todo, gratis, se actualiza sola | Sin widgets; el navegador limita lo que hace en segundo plano |
| Nativa de Apple | Mejor integración con el iPhone | No corre en Windows; USD 99 por año o reinstalar cada 7 días |
| React Native o Flutter | Un código con acceso nativo | Mismo problema de distribución en iPhone y más complejidad |

React y TypeScript tienen una comunidad muy grande, y los tipos detectan muchos errores antes de ejecutar, algo útil en una app de cuentas.

## Consecuencias
- Hay que instalarla en la pantalla de inicio: Safari puede borrar los datos locales de un sitio sin uso.
- La sincronización ocurre con la app abierta.
