# Mango

App web instalable para registrar gastos personales, controlar cuánta plata debería haber contra la que hay y llevar las deudas con otras personas. Pensada para iPhone, Mac y Windows, con uso sin conexión.

**Estado:** en uso diario. Están terminadas las etapas 0 a 6 de los [casos de uso](docs/casos-de-uso.md#etapas): registro diario, respaldo, control, deudas, planes, análisis, etiquetas e invitados. La 7 reúne lo que se ajusta al usarla.

## Cómo ejecutarla
Hace falta [Node.js](https://nodejs.org/) 24 o posterior.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Antes de `npm run dev` hay que completar `.env.local` con los datos de un proyecto de Firebase que tenga habilitado el ingreso con Google.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre la app en modo desarrollo |
| `npm run lint` | Revisa formato y reglas de código |
| `npm run lint:fix` | Corrige lo que se puede corregir solo |
| `npm run typecheck` | Revisa los tipos |
| `npm test` | Ejecuta las pruebas |
| `npm run test:rules` | Prueba las reglas de acceso a los datos. Necesita Java 25 o posterior |
| `npm run test:watch` | Las repite al guardar un archivo |
| `npm run build` | Genera la versión para publicar en `dist/` |
| `npm run preview` | Muestra la versión generada |

## Documentación
- [Casos de uso](docs/casos-de-uso.md)
- [Diseño y experiencia de uso](docs/diseno.md)
- [Patrones de interfaz](docs/patrones.md): problemas ya resueltos, para revisar otras apps
- [Seguridad y privacidad](docs/seguridad.md)
- [Decisiones de uso](docs/decisiones-de-uso.md): por qué cada cosa funciona así
- [Decisiones técnicas](docs/decisiones/)
- [Flujo de trabajo](CONTRIBUTING.md)
