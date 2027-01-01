# Operación y verificación

## Preparación

Se necesitan pnpm 9, Node.js 22.13 o posterior compatible con React Native 0.86 y un proyecto Supabase de desarrollo. Copia `.env.example` a `.env` y configura `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. `EXPO_PUBLIC_BETO_URL` debe ser accesible desde el dispositivo o navegador. En un teléfono físico, `localhost` apunta al teléfono. `EXPO_PUBLIC_SENTRY_DSN` es opcional.

```bash
pnpm install --frozen-lockfile
pnpm --filter @helpdesk/shared build
pnpm web
# O iniciar la app móvil en otra terminal
pnpm mobile
```

Para reproducir CI usa Node 22. Los Dockerfiles [web](../apps/web/Dockerfile) y [de desarrollo](../apps/web/Dockerfile.dev) usan la misma versión mayor. El cliente Supabase 2.112.3 exige Node 22 o superior. El [Jenkinsfile](../Jenkinsfile) configura una ruta local a Node 24.14.1. Comprueba la versión efectiva en la etapa Toolchain antes de cambiar ese agente.

No guardes secretos en el repositorio. Las variables `EXPO_PUBLIC_*` se incorporan al paquete de cliente durante la compilación.

## Validación

En cada PR hacia `main`, `.github/workflows/client-pr.yml` verifica
TypeScript en `shared`, web y móvil, ejecuta Vitest y compila Expo Web.
La compilación usa valores sintéticos para Supabase y queda en el runner.

```bash
pnpm --filter @helpdesk/shared build
pnpm typecheck
pnpm lint
EXPO_PUBLIC_SUPABASE_URL= EXPO_PUBLIC_SUPABASE_ANON_KEY= pnpm test
python3 -B -m unittest discover -s ml/tests -v
```

El lint es una comprobación local adicional. Con las variables vacías se omite el smoke de Realtime. Para revisar solo la creación y los adjuntos sin base externa ejecuta

```bash
pnpm --filter @helpdesk/shared exec vitest run src/create-ticket-screen.test.ts src/create-ticket-workflow.test.ts src/tickets.test.ts
```

El workflow `.github/workflows/web-e2e-pr.yml` prueba el inicio de sesión,
alta, cancelación, cierre, reapertura e historial de tickets, búsqueda del técnico,
tablero y navegación del jefe, y listado y descarga CSV del administrador en cada PR a
`main`. Playwright ejecuta Chromium contra la exportación de Expo y una
instancia local desechable de Supabase. Las cuentas se provisionan en el
runner y el build no se publica. El [script local](../scripts/run-web-e2e-local.ts) crea cinco usuarios sintéticos por ejecución. Solo admite una API HTTP en loopback. Usa una instancia desechable. La prueba de lectura denegada simula HTTP 403 para validar los mensajes de error. El recorrido de Realtime verifica permisos reales entre dos dependencias sin interceptar las respuestas.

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

Los tres workflows de PR se definen en [cliente](../.github/workflows/client-pr.yml), [Supabase](../.github/workflows/supabase-pr.yml) y [E2E](../.github/workflows/web-e2e-pr.yml). Para confirmar si son obligatorios al fusionar, revisa la protección de la rama en GitHub.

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

## Dependencias y dominios

Aplica la migración de RF-32 antes de desplegar la web. Verifica los cuatro vínculos en cada entorno. Un nombre nuevo conserva su dominio. Al crear una dependencia adicional, el servidor debe asignarle explícitamente un dominio disponible antes de habilitar su catálogo. Reasignar uno ocupado cambia el destino de las sugerencias y el alcance de edición. Requiere una decisión funcional previa.

## Web y producción

Para Netlify, compila el commit candidato con las variables públicas de staging y publica la exportación en `helpdesk-staging`. Comprueba el contenido publicado y ejecuta los recorridos con cuentas sintéticas en Supabase de staging. Si la protección del sitio exige iniciar sesión, compara cada archivo por su hash mediante la API autenticada y sirve esa misma exportación en loopback para las pruebas. Mantén activa la protección.

Tras validar staging, promueve el mismo commit a `release`. Comprueba en `helpdesk-ai` el SHA publicado, la configuración de Supabase y el acceso a la pantalla de inicio en escritorio y móvil. La integración en `main` se gestiona por PR.

### Docker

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
