# HelpDesk — Mesa de Servicio

Monorepo Expo + Supabase. 4 roles (usuario/técnico/jefe/admin) con clasificación IA (BETO + reglas), SLA, realtime y telemetría.

## Estructura
```
apps/mobile  # Expo RN
apps/web     # Expo Web (react-native-web) + Dockerfile prod/dev
shared       # @helpdesk/shared (datos, lógica y vistas compartidas)
supabase     # migrations, config, functions
```

## Arquitectura de la app

- `shared/src` contiene contratos y operaciones de datos de Supabase, como `tickets.ts`, `admin.ts` y `dashboard.ts`.
- `shared/src/app/data` contiene operaciones de acceso a datos de la aplicación, como la creación de tickets con adjuntos.
- `shared/src/app/logic` contiene hooks de estado y flujos de negocio.
- `shared/src/app/features` contiene las pantallas y componentes React Native usados por web, iOS y Android.
- `apps/web` y `apps/mobile` contienen la navegación, el inicio de sesión y los adaptadores de plataforma. Los selectores de archivos, el almacenamiento de sesión y las exportaciones usan las API disponibles en cada entorno.

Las entradas de pantalla de cada app reexportan la implementación compartida. Las pantallas de importación web y la recuperación de contraseña conservan sus integraciones específicas.

## Stack
Expo 57 / RN 0.86 / React 19 / TS 6 / pnpm 9 — Supabase (Postgres, RLS, Auth, Realtime)

## Dev
```bash
pnpm install
pnpm typecheck && pnpm test
pnpm --filter @helpdesk/shared test:coverage  # coverage shared (~89% líneas)
pnpm mobile   # Expo
pnpm web      # Expo web
```
Los comandos de inicio compilan `shared` antes de abrir Expo. Para recargar cambios en el código compartido durante el desarrollo, ejecuta también en otra terminal

```bash
pnpm --filter @helpdesk/shared exec tsc -p tsconfig.build.json --watch
```

Backend: Supabase Cloud (proyecto linkeado via `supabase link`).

Env: `cp .env.example .env` → `EXPO_PUBLIC_SUPABASE_URL` / `ANON_KEY` (https://*.supabase.co).
Opcional: `EXPO_PUBLIC_SENTRY_DSN` (observabilidad; vacío = desactivado), `EXPO_PUBLIC_BETO_URL` (default http://localhost:8001).

### E2E web
```bash
pnpm test:e2e
```
Los flujos autenticados requieren cuentas de prueba dedicadas y omiten los casos cuyo par de credenciales no esté configurado:
`E2E_TEST_USER` / `E2E_TEST_PASSWORD` (solicitante), `E2E_TECNICO_USER` / `E2E_TECNICO_PASS`,
`E2E_JEFE_USER` / `E2E_JEFE_PASS` y `E2E_ADMIN_USER` / `E2E_ADMIN_PASS`.
Configura estas variables en el entorno local o en secretos de CI; no uses credenciales de producción. Los E2E pueden crear o modificar tickets de prueba.

## Docker
```bash
docker compose up --build  # web :3000 + beto :8001 (verificado 2026-09-22: build OK, ambos healthy)
```
Ver `apps/web/Dockerfile` y `docker-compose.yml`.
