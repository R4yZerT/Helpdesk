# HelpDesk

Mesa de ayuda interna con solicitudes, asignación técnica, seguimiento, administración, tablero y clasificación asistida por IA. Monorepo Expo, React Native y Supabase.

## Por dónde empezar

Lee el [índice de documentación](documentation/README.md), la [arquitectura](documentation/arquitectura.md) y la [guía de operación](documentation/operaciones.md). Los requisitos se conservan en el [documento de requisitos](documentation/documento-requisitos.md).

## Inicio rápido

Requiere Node.js 22 o superior, pnpm 9 y un Supabase de desarrollo. Configura `.env` a partir de `.env.example` con la URL y la clave pública del entorno de desarrollo.

```bash
pnpm install --frozen-lockfile
pnpm --filter @helpdesk/shared build
pnpm web
# O para móvil
pnpm mobile
```

Los comandos de inicio compilan `shared`. Para recompilarlo al editarlo ejecuta en otra terminal

```bash
pnpm --filter @helpdesk/shared exec tsc -p tsconfig.build.json --watch
```

## Verificación local sin servicios

```bash
pnpm --filter @helpdesk/shared build
pnpm typecheck
pnpm lint
EXPO_PUBLIC_SUPABASE_URL= EXPO_PUBLIC_SUPABASE_ANON_KEY= pnpm test
```

Los E2E autenticados pueden escribir datos. Consulta la [guía de operación](documentation/operaciones.md) para usar una instancia local desechable y las instrucciones de compilación.

## Dónde cambiar algo

- Vistas comunes en `shared/src/app/features` y coordinación de interfaz en `shared/src/app/logic`.
- Validaciones de tickets en `shared/src/tickets.ts`, selección de mesa y categoría en [ticket-category-selection.ts](shared/src/app/logic/ticket-category-selection.ts) y prioridad por categoría en `shared/src/ia.ts` y `shared/src/types.ts`.
- Consultas y RPC en `shared/src` y `shared/src/app/data`. Las reglas de autorización y transiciones se aplican también en PostgreSQL mediante `supabase/migrations`.
- Entradas, navegación y adaptadores de plataforma en `apps/web` y `apps/mobile`.

Consulta [la arquitectura](documentation/arquitectura.md) para seguir el flujo de alta y [el índice](documentation/README.md) para identificar guías e informes históricos.
