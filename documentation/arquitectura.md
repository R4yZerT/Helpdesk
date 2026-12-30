# Arquitectura de HelpDesk

## Componentes

HelpDesk es un monorepo TypeScript con Expo, React Native, React Native Web y Supabase. La aplicación atiende a los roles usuario, técnico, jefe y administrador. El servicio BETO y los procesos de pronóstico se encuentran en `ml/`.

| Ruta | Responsabilidad |
|---|---|
| `apps/web` | Entrada Expo Web, navegación, configuración del navegador y exportaciones de escritorio |
| `apps/mobile` | Entrada Expo para iOS y Android, navegación, almacenamiento seguro, enlaces y notificaciones push |
| `shared/src/app/features` | Pantallas y componentes React Native compartidos |
| `shared/src/app/logic` | Hooks de creación y detalle de tickets, administración y tablero |
| `shared/src/app/data` | Operaciones de datos de la aplicación, incluida la creación con adjuntos |
| `shared/src` | Contratos, validaciones, permisos y operaciones Supabase de cada dominio |
| `shared/src/ui` | Componentes visuales, temas y gráficas reutilizables |
| `supabase` | Migraciones, RLS, funciones SQL, Edge Functions y pruebas de base de datos |
| `ml` | Inferencia BETO, entrenamiento y pronósticos |
| `scripts` | Herramientas de importación, carga de pronósticos y operación |

## Flujo de una pantalla

1. En los flujos principales, la pantalla de `shared/src/app/features` representa el estado y recibe acciones de un hook.
2. El hook de `shared/src/app/logic` coordina validación, estado de interfaz y operaciones del dominio.
3. Las operaciones de datos usan el cliente Supabase provisto por `AppServicesProvider`.
4. Supabase aplica RLS, restricciones, disparadores y RPC. La autorización definitiva se comprueba en el servidor.

Las entradas bajo `apps/*/src/features` reexportan las pantallas compartidas. Cada app configura sus servicios en `src/context/SharedServices.tsx`. Los adaptadores de `src/lib` resuelven diferencias de archivos, sesión, exportación y observabilidad. La recuperación de contraseña conserva integraciones específicas de navegador y enlaces móviles. La importación histórica se ofrece en web.

## Tickets

Para el alta, sigue `App.tsx` → `RootNavigator` → `UsuarioNavigator` → `CrearTicket` en [web](../apps/web/src/features/usuario/UsuarioNavigator.tsx) o [móvil](../apps/mobile/src/features/usuario/UsuarioNavigator.tsx). Ambas rutas llegan a [CreateTicketScreen](../shared/src/app/features/tickets/CreateTicketScreen.tsx). El [formulario](../shared/src/app/features/tickets/components/TicketForm.tsx) y el [hook](../shared/src/app/logic/useCreateTicket.ts) comparten [las reglas de selección](../shared/src/app/logic/ticket-category-selection.ts).

`validateCreateTicket` comprueba el formulario antes de enviarlo. [createTicketWithAttachments](../shared/src/app/data/create-ticket.ts) invoca [createTicket](../shared/src/tickets.ts), que repite la validación, consulta `ticket_categories` y llama a la RPC. Consulta los [casos y pruebas por requisito](README.md).

- La creación carga catálogos activos. Con al menos 20 caracteres de asunto y descripción combinados y tras una pausa de 800 ms, el cliente intenta clasificar el texto con BETO y usa reglas locales si el servicio no responde.
- La prioridad deriva del catálogo. El servidor asigna al técnico según sus reglas de asignación.
- `create_ticket_once` usa una clave por intento para deduplicar reintentos del formulario. Si ya existe una sugerencia para el texto enviado, se guarda con el ticket. Un reintento conserva el resultado de la primera creación confirmada, incluso si esa alta fue manual. Los adjuntos se suben después y pueden fallar de forma independiente.
- El detalle consulta historial, comentarios y archivos, y se actualiza mediante Realtime. Las transiciones y reasignaciones se validan en la base.
- El solicitante puede cancelar un ticket abierto y reabrir uno cerrado según las políticas. El técnico asignado y activo puede validar o corregir la sugerencia de IA.

## Seguridad y datos

El perfil de `public.profiles` determina el rol. Los controles de navegación mejoran la experiencia; RLS y las funciones SQL protegen los datos. Nunca se deben incluir claves `service_role` en variables `EXPO_PUBLIC_*`. En móvil se usa SecureStore para la sesión con respaldo en memoria si el almacenamiento no está disponible.

## Desarrollo compartido

Compila `shared` antes de iniciar Expo. Los comandos de inicio de las apps ya lo hacen. Para observar cambios del paquete durante el desarrollo ejecuta en otra terminal

```bash
pnpm --filter @helpdesk/shared exec tsc -p tsconfig.build.json --watch
```

Para una funcionalidad común, modifica primero los contratos y operaciones de datos, después el hook y la vista. Añade un adaptador de plataforma cuando exista una API específica. Consulta la [paridad](paridad-web-movil.md) y la [guía de operaciones](operaciones.md).
