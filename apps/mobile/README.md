# App móvil

Entrada Expo para iOS y Android. Las pantallas comunes viven en [shared/src/app](../../shared/src/app) y la navegación por rol en `src/features` y `src/navigation`.

## Desarrollo

Desde la raíz, configura las variables públicas de Supabase y una URL de BETO accesible desde el dispositivo.

```bash
pnpm mobile
```

Para cambios en `shared`, ejecuta en otra terminal `pnpm --filter @helpdesk/shared exec tsc -p tsconfig.build.json --watch`.

## Integraciones

- `src/lib/secure-storage.ts` adapta SecureStore para la sesión.
- `src/lib/recovery-link.ts` procesa los enlaces `helpdesk://reset-password`.
- `src/hooks/usePushNotificaciones.ts` registra tokens y atiende notificaciones.
- `src/lib/pick-image.ts`, `table-exports.ts` y `share-csv.ts` adaptan archivos y exportaciones.

El push remoto requiere un dispositivo compatible y la configuración de [Supabase](../../documentation/runbook-push.md). La exportación CSV usa la hoja de compartir. PNG y PDF están disponibles en web.

## Verificación

```bash
pnpm --filter mobile typecheck
pnpm --filter mobile exec expo export --platform ios --platform android
```

`maestro/smoke.yaml` comprueba el arranque con una app instalada en un dispositivo o emulador. Los perfiles EAS están en `eas.json`. Configura la cuenta y el proyecto Expo antes de usar EAS.
