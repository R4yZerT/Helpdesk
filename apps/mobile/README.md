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

### Regresión de notificaciones y Mis solicitudes en Expo Go

Para repetir la prueba, inicia la app con `pnpm --filter mobile start --go --lan`,
configura Supabase de staging y entra con una cuenta de solicitante.
Abre **Mis solicitudes**, usa el filtro **Estado**, abre la campana y cambia de
pantalla. Vuelve a **Mis solicitudes** y repite la secuencia.

| Caso | Evidencia |
| --- | --- |
| Remontaje de la campana | En Expo Go, Realtime rechazaba un segundo callback de `postgres_changes` para `notificaciones-own`. En Vitest se reprodujo el error dejando pendiente el cierre del primer canal. Con la corrección, cada montaje tiene su canal, la limpieza se ejecuta una vez y se descartan eventos tardíos. |
| Montaje del filtro | El registro de Expo Go en Android mostró el fallo de `window.addEventListener` al entrar a **Mis solicitudes**. Las pruebas reprodujeron el fallo con el entorno simulado de iOS y Android. Con la corrección, ambos montajes pasan y en web se sigue registrando y retirando `popstate`. |
| Bundles corregidos | Metro generó y sirvió los bundles de iOS y Android para Expo Go con ambas correcciones. Queda pendiente confirmar el recorrido completo en un teléfono con el código corregido. |

Resultado local de la copia del Escritorio: TypeScript en `shared`, web y móvil,
y Vitest con 446 pruebas aprobadas y una omitida.
