# H7. Validación de Sentry para el alta de tickets

## Alcance

Ensayo de `main` en `a5dc469065401b6555b81515b658946dfe78cfb1`. La consulta autenticada de solo lectura de Netlify confirmó que el sitio privado `helpdesk-staging` sirve el despliegue `6b2aa1eee6127914601eb61a` y que no hay entradas de `EXPO_PUBLIC_SENTRY_DSN` ni de `EXPO_PUBLIC_ENV` para ese sitio. La compilación validada se sirvió en loopback con el backend Supabase real de staging, `EXPO_PUBLIC_ENV=staging` y un colector local compatible con el transporte del SDK. El ensayo no publicó ningún sitio ni envió eventos a Sentry.

## Ensayo inicial

Se inició sesión con una cuenta sintética de Supabase staging. En el formulario normal se introdujeron marcadores únicos en el asunto y la descripción. Playwright devolvió un HTTP 503 con un mensaje sintético en la llamada a `/rest/v1/rpc/create_ticket_once`, antes de que la petición llegara a Supabase. La pantalla mostró «Error al crear». El flujo salió de `reportError(e, { flujo: 'crear-ticket' })` en `shared/src/app/logic/useCreateTicket.ts` hacia el SDK web configurado en `apps/web/src/lib/sentry.ts`.

| Comprobación | Resultado |
| --- | --- |
| Evento de error recibido por el colector local | `a185948e624f4c59acf98954dc0c5640` |
| Entorno | `environment=staging` |
| Plataforma | `platform=javascript` y `tags.plataforma=web` |
| Flujo | `contexts.extra.flujo=crear-ticket` |
| Marcadores del asunto y la descripción | Ausentes del evento completo |
| Correo, contraseña e identificador de la solicitud de prueba | Ausentes del evento completo |
| Identificador de la cuenta de prueba | Presente en dos `breadcrumbs[].data.url` de `/rest/v1/profiles`, como valor del parámetro `id` |
| Escrituras de tickets | Cero para la cuenta de prueba. Se eliminó la cuenta y se verificó HTTP 404 al volver a consultarla |
| Evento consultable en Sentry | Pendiente. El receptor del ensayo fue local |

El resumen inicial sin valores sensibles está en `.sentry-staging-rehearsal/evento-resumen.log`.

## Corrección y nueva prueba

Los SDK de JavaScript de web y móvil usan `beforeBreadcrumb` con el filtro compartido de `shared/src/app/telemetry.ts`. El filtro conserva únicamente breadcrumbs de red con categoría, hora, método HTTP conocido y código de respuesta numérico. Descarta URLs completas, cabeceras, cuerpos, mensajes y breadcrumbs de consola, navegación e interacción. [Configuración de breadcrumbs en Sentry](https://docs.sentry.io/platforms/javascript/configuration/options/#before-breadcrumb)

Se compiló la web corregida y se repitió el mismo HTTP 503 en Chrome, con Supabase de staging y un colector local. El evento `a87020b1a1ab419982458067912a46b9` conservó `environment=staging`, `tags.plataforma=web` y `contexts.extra.flujo=crear-ticket`. Pasaron las comprobaciones sobre los 12 breadcrumbs, incluido el de `POST 503`. Ninguno contenía UUID, URL ni datos de la solicitud. Los marcadores del asunto, descripción, idempotencia, UUID de usuario y credenciales tampoco aparecieron al recorrer el evento completo.

La cuenta sintética se eliminó y el conteo de tickets quedó en cero. Pasaron TypeScript en `shared`, web y móvil, la exportación web y Vitest en `shared` con 442 pruebas aprobadas y una omitida. La ejecución dinámica cubrió la web. La evidencia depurada está en `.sentry-staging-rehearsal/evento-sanitizado.log`.

## Confirmación pendiente en Sentry

Netlify staging sigue sin `EXPO_PUBLIC_SENTRY_DSN` y `EXPO_PUBLIC_ENV`. Para verificar la recepción, se necesita un proyecto Sentry autorizado para staging, su DSN público de ingestión y acceso de lectura a sus eventos. Con el DSN y `EXPO_PUBLIC_ENV=staging` en la compilación de staging, repetir el fallo y buscar el nuevo ID en el proyecto para revisar los campos y los breadcrumbs persistidos. [API de eventos de Sentry](https://docs.sentry.io/api/events/retrieve-an-event-for-a-project/)
