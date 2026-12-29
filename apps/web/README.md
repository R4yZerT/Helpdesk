# App web

Entrada Expo Web de HelpDesk. Las vistas comunes están en `shared/src/app/features`. La navegación web y los adaptadores de descarga y selección de archivos permanecen en `apps/web/src`.

## Desarrollo y compilación

Desde la raíz, configura `.env` y ejecuta

```bash
pnpm web
pnpm --filter web build
```

La compilación genera `apps/web/dist`. El Dockerfile de producción sirve el resultado con nginx. Para cambios compartidos usa el compilador en modo watch descrito en la [arquitectura](../../documentation/arquitectura.md).

## Pruebas

```bash
pnpm test:e2e
```

Playwright sirve un build estático en el puerto 3100. Configura Supabase y cuentas de prueba para los casos autenticados. Algunos casos requieren `E2E_TEST_PASSWORD` y otros `E2E_TEST_PASS`. Las pruebas pueden modificar tickets.

## Demo E2E por perfiles

El recorrido `e2e/demo-flujo.spec.ts` automatiza en un solo video la creación de
un ticket por el solicitante, el seguimiento de sus cambios por el técnico, la
devolución/retrabajo, la confirmación del cierre y la variación de los KPI de
jefatura.

Configura estas variables en la terminal antes de ejecutar la demo:

```sh
export E2E_TEST_USER="correo-o-cedula-solicitante"
export E2E_TEST_PASS="contraseña-solicitante"
export E2E_TECNICO_USER="correo-o-cedula-tecnico"
export E2E_TECNICO_PASS="contraseña-tecnico"
export E2E_TECNICO_NOMBRE="Nombre visible del técnico en la app"
export E2E_JEFE_USER="correo-o-cedula-jefatura"
export E2E_JEFE_PASS="contraseña-jefatura"
export E2E_ADMIN_USER="correo-o-cedula-administrador"
export E2E_ADMIN_PASS="contraseña-administrador"
export E2E_DEMO_MESA="Nombre exacto de la dependencia"
export E2E_DEMO_CATEGORIA="Nombre exacto de la categoría"
pnpm --filter web test:e2e:demo
```

La mesa y categoría deben existir y estar activas. El formulario no permite
seleccionar un técnico: un trigger de la base asigna automáticamente uno activo
de esa mesa según carga de trabajo y riesgo de SLA. `E2E_TECNICO_NOMBRE` y sus
credenciales deben corresponder al técnico que se asignará al ticket después de
la reasignación administrada del flujo de demo.
Para que la demo sea reproducible, usa un entorno controlado con carga estable
y sin otras altas/cierres simultáneos. El test crea un ticket real y lo deja
cerrado, no lo elimina. Playwright guarda el video en `apps/web/test-results/`
(junto con los artefactos de prueba).

El proyecto Supabase usado por la demo debe tener aplicada la migración `supabase/migrations/20261113153902_automatic_ticket_assignment_and_remove_affinities.sql`. Sin ella, el trigger que registra el feedback de IA puede fallar por RLS al crear el ticket.
