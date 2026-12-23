# HelpDesk

Mesa de ayuda interna con solicitudes, asignación técnica, seguimiento, administración, tablero y clasificación asistida por IA. Aplicación multiplataforma con Expo, React Native y Supabase.

## Inicio rápido

Requiere Node.js 22 o superior, pnpm 9 y Supabase de desarrollo. Para Docker y ML consulta las guías enlazadas.

```bash
pnpm install --frozen-lockfile
cp .env.example .env
# Configura la URL y la clave pública de Supabase en .env
pnpm --filter @helpdesk/shared build
pnpm web
# O para móvil
pnpm mobile
```

Los comandos de inicio compilan `shared`. Para recompilarlo al editarlo ejecuta `pnpm --filter @helpdesk/shared exec tsc -p tsconfig.build.json --watch` en otra terminal.

## Estructura

| Ruta | Contenido |
|---|---|
| `apps/web` y `apps/mobile` | Entradas, navegación y adaptadores de plataforma |
| `shared/src/app/features` | Vistas compartidas |
| `shared/src/app/logic` | Hooks de negocio y estado |
| `shared/src/app/data` y `shared/src` | Acceso a datos, contratos y validaciones |
| `shared/src/ui` | Componentes visuales y temas |
| `supabase` | Migraciones, funciones y pruebas |
| `ml` | Clasificador BETO, entrenamiento y pronóstico |

## Documentación

- [Arquitectura y flujo de tickets](documentation/arquitectura.md)
- [Operación, despliegue y pruebas](documentation/operaciones.md)
- [Paridad web y móvil](documentation/paridad-web-movil.md)
- [Requisitos](documentation/documento-requisitos.md) y [sistema de diseño](documentation/design-system.md)
- [Supabase](supabase/README.md) y [runbook del ciclo de tickets](documentation/runbook-supabase-ciclo-tickets.md)
- [Modelos de IA](documentation/modelos-ia.md), [reentrenamiento](documentation/reentrenamiento-ia.md) y [ML](ml/README.md)
- [Push](documentation/runbook-push.md) y [Jenkins](docs/jenkins-setup.md)
- [Web y E2E](apps/web/README.md) y [móvil](apps/mobile/README.md)
- [Auditoría técnica histórica](documentation/auditoria-tecnica-integral.md)

## Verificación

```bash
pnpm --filter @helpdesk/shared build
pnpm typecheck
pnpm test
```

Consulta la guía de operación para pruebas de integración y despliegue. Los E2E autenticados requieren cuentas de prueba y pueden modificar datos.
