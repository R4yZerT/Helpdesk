# Operación y verificación

## Preparación

Se necesitan pnpm 9, Node.js 22 o superior y un proyecto Supabase de desarrollo. Copia `.env.example` a `.env` y configura `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. `EXPO_PUBLIC_BETO_URL` debe ser accesible desde el dispositivo o navegador. En un teléfono físico, `localhost` apunta al teléfono. `EXPO_PUBLIC_SENTRY_DSN` es opcional.

```bash
pnpm install --frozen-lockfile
pnpm --filter @helpdesk/shared build
pnpm web
# O iniciar la app móvil en otra terminal
pnpm mobile
```

No guardes secretos en el repositorio. Las variables `EXPO_PUBLIC_*` se incorporan al paquete de cliente durante la compilación.

## Validación

En cada PR hacia `main`, `.github/workflows/client-pr.yml` verifica
TypeScript en `shared`, web y móvil, ejecuta Vitest y compila Expo Web.
La compilación usa valores sintéticos para Supabase y queda en el runner.

```bash
pnpm --filter @helpdesk/shared build
pnpm typecheck
pnpm test
python3 -B -m unittest discover -s ml/tests -v
```

El workflow `.github/workflows/web-e2e-pr.yml` prueba el inicio de sesión,
alta, cancelación, cierre, reapertura e historial de tickets en cada PR a
`main`. Playwright ejecuta Chromium contra la exportación de Expo y una
instancia local desechable de Supabase. Las cuentas se provisionan en el
runner y el build no se publica.

Para reproducir el flujo con una instancia local nueva:

```bash
pnpm --filter web exec playwright install chromium
pnpm exec supabase start
pnpm exec tsx scripts/run-web-e2e-local.ts
pnpm exec supabase stop
```

Para las pruebas web, configura cuentas dedicadas y un proyecto de prueba. `pnpm test:e2e` puede crear o modificar tickets. Consulta la [guía web](../apps/web/README.md). Las pruebas de tipos y la exportación de Expo no sustituyen las pruebas en dispositivos físicos.

```bash
pnpm --filter web build
pnpm --filter mobile exec expo export --platform ios --platform android
```

## Supabase

El workflow `.github/workflows/supabase-pr.yml` ejecuta todas las pruebas
pgTAP de `supabase/tests/` en cada PR hacia `main`. Arranca Supabase en el
runner con las migraciones y el seed del PR. Cubre los permisos del
dashboard, el ciclo de tickets, la importación y la validación y exportación
del feedback de BETO. Usa una instancia local desechable y no requiere
credenciales de Supabase.

Antes de fusionar un PR en `main`, GitHub exige que pasen estas tres
comprobaciones de GitHub Actions:

- **Cliente / TypeScript, Vitest y build web**
- **Supabase local / pgTAP**
- **Web E2E / Playwright y Supabase local**

Si falla alguna, la fusión queda bloqueada. Abre la pestaña Checks del PR
para revisar el paso marcado en rojo.

Para reproducir la comprobación con Supabase CLI 2.115.0 y Docker:

```bash
supabase start
supabase test db --local
```

Para desarrollo local, inicia Supabase con el CLI y Docker. `supabase db reset` recrea la base local y aplica migraciones y seed. Es destructivo para los datos locales. Antes de un despliegue remoto, verifica el proyecto enlazado y revisa el plan

```bash
supabase migration list --linked
supabase db push --linked --dry-run
```

Aplica migraciones solo tras revisar el historial y autorizar el entorno destino. La [guía de Supabase](../supabase/README.md) describe las políticas y RPC. Para push consulta el [runbook](runbook-push.md).

## Web y producción

`docker-compose.yml` construye web y espera a que BETO esté saludable. Requiere las variables públicas y el modelo montado en `ml/models/beto-smoke`. El Compose de desarrollo usa Expo en el puerto 19006.

```bash
pnpm docker:dev
# Entorno Docker web + BETO, con configuración del entorno destino
docker compose build web
docker compose up -d web
docker compose ps
```

Verifica la respuesta HTTP de la web y `/health` de BETO. Define la URL pública de BETO al compilar la web. Una actualización de `main` no confirma un despliegue. Jenkins local dispone de un paso de despliegue web y una compilación EAS opcional. Revisa la rama configurada y las credenciales antes de ejecutar el job. Consulta [Jenkins](../docs/jenkins-setup.md).

## IA y tareas programadas

`forecast-semanal.yml` exporta tickets vivos, calcula el pronóstico y lo publica en Supabase los lunes a las 06:00 UTC. Requiere secretos de servicio en Actions. `retrain-beto.yml` se ejecuta manualmente y requiere el histórico limpio y el bucket de modelos. Publicar un modelo aprobado al bucket y activar el modelo servido son pasos distintos. Consulta [reentrenamiento](reentrenamiento-ia.md) y [modelos](modelos-ia.md).

## Incidencias

- **Pantalla de configuración faltante** — revisa las variables públicas y reconstruye el paquete.
- **Cambios compartidos invisibles** — recompila `shared` o deja activo el compilador en modo watch.
- **Clasificación solo por reglas** — comprueba `/health`, la URL de BETO y CORS.
- **HTTP 403 o resultados vacíos** — verifica sesión, rol y políticas RLS del entorno.
- **Push ausente** — revisa token del dispositivo, cron y Edge Function siguiendo el runbook.
