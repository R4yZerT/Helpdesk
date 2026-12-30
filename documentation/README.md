# Índice de documentación

## Lectura inicial

1. [README raíz](../README.md) para preparar el entorno.
2. [Arquitectura](arquitectura.md) para localizar componentes y seguir un ticket.
3. [Operación](operaciones.md) para comprobaciones, Supabase local y despliegue.
4. [Requisitos](documento-requisitos.md) para conocer las reglas esperadas. Contrástalos con el código y las migraciones antes de cambiar comportamiento.
5. [Auditoría por rol](auditoria-funcional-por-rol.md) para contrastar los 32 requisitos con recorridos, pruebas y decisiones pendientes.

## Guías y fuentes

| Tema | Fuente | Alcance |
|---|---|---|
| Código común y límites | [Arquitectura](arquitectura.md) | Mapa de implementación |
| Web y móvil | [Paridad](paridad-web-movil.md), [web](../apps/web/README.md), [móvil](../apps/mobile/README.md) | Diferencias de plataforma y pruebas específicas |
| Base de datos | [Supabase](../supabase/README.md) | Migraciones, funciones y políticas del checkout |
| Diseño | [Sistema de diseño](design-system.md) | Tokens y componentes visuales |
| IA | [Modelos](modelos-ia.md), [reentrenamiento](reentrenamiento-ia.md), [ML](../ml/README.md) | Clasificación y procesos de entrenamiento |
| Notificaciones | [Push](runbook-push.md) | Configuración operativa del proveedor |
| CI y publicación | [Jenkins](../docs/jenkins-setup.md), [integración y publicación](../docs/release-netlify-supabase.md) | Consultar parámetros reales en Jenkinsfile y workflows antes de operar |

## Ensayos y antecedentes

Los resultados de staging describen el entorno y momento del ensayo. No acreditan el estado actual de producción.

| Documento | Estado | Evidencia y uso |
|---|---|---|
| [Telemetría de Sentry](runbook-sentry-staging.md) | histórico | Ensayo con colector local y datos sintéticos. |
| [Lectura de comentarios](runbook-supabase-lectura-comentarios.md) | histórico | Permisos y políticas antes de la migración. |
| [Reasignación y BETO](runbook-supabase-reasignacion-feedback-beto.md) | histórico | Orden de migraciones y pruebas de la réplica. |
| [Auditoría técnica](auditoria-tecnica-integral.md) | histórico | Cita ramas, conteos y rutas de revisiones anteriores. Para estructura actual usa [arquitectura](arquitectura.md). |
| [Ciclo de tickets](runbook-supabase-ciclo-tickets.md) | histórico | Describe un lote ensayado y pasos pendientes de autorización. Las migraciones de reconciliación ya existen en `supabase/migrations`. |
| [Dashboard legado](runbook-supabase-permisos-dashboard-legado.md) | histórico | Conserva evidencia de ensayo de permisos. Contrastar con la migración `20261224170035_harden_legacy_dashboard_queries.sql`. |
| [Dashboard y satisfacción](runbook-supabase-historico-dashboard-satisfaccion.md) | histórico | Conserva el lote y las comprobaciones de reconciliación. |
| [Experiencia de usuario](verificacion-experiencia-usuario.md) | histórico | Evidencias de revisiones de staging de acceso y perfil. |
| [Jerarquía del detalle](verificacion-jerarquia-detalle.md) | histórico | Capturas y comprobaciones visuales del detalle. |
| [Bandejas](verificacion-redisenio-bandejas.md) | histórico | Capturas y regresión observada en el rediseño. |
| [Detalle técnico](verificacion-redisenio-detalle-tecnico.md) | histórico | Evidencia visual de una revisión del detalle. |
| [Solicitante](verificacion-redisenio-solicitante.md) | histórico | Evidencia visual de una revisión del solicitante. |
| [Acciones](evidencia-acciones/README.md), [filtros](evidencia-filtros/README.md) | histórico | Capturas antes y después para comparar revisiones. |

Los PDF y capturas se conservan como antecedentes. El [PDF de mesa de servicio](HELPDESK-MESA%20DE%20SERVICIO.pdf) queda pendiente de confirmar como fuente normativa. Para los requisitos consultados aquí usa el documento de requisitos en texto.

## Casos de uso y pruebas

Las historias siguientes resumen los RF para navegar el código. Los criterios completos siguen en [requisitos](documento-requisitos.md).

| Quién y para qué | Dónde intervenir | Qué comprobar |
|---|---|---|
| Como solicitante quiero elegir una dependencia y conservar el control de la clasificación, incluso si llega una sugerencia tardía (RF-06 y RF-22). | [Selección](../shared/src/app/logic/ticket-category-selection.ts), [predicción](../shared/src/ia.ts) y [prioridades](../shared/src/types.ts) | Al cambiar de mesa se limpia la categoría. Una sugerencia posterior respeta la selección manual. [Prueba de pantalla](../shared/src/create-ticket-screen.test.ts) |
| Como solicitante quiero reintentar un alta incierta sin duplicarla y saber qué adjuntos fallaron (RF-06 y RF-07). | [Hook](../shared/src/app/logic/useCreateTicket.ts), [alta y adjuntos](../shared/src/app/data/create-ticket.ts) y [RPC](../supabase/migrations/20261221144253_persist_ticket_ai_suggestion_atomically.sql) | Misma clave y datos devuelven el mismo ticket. Otros datos con esa clave producen PT409. La subida posterior puede fallar parcialmente. [Vitest](../shared/src/create-ticket-workflow.test.ts) y [pgTAP](../supabase/tests/ticket_workflow.test.sql) |
| Como técnico quiero encontrar mis asignados y registrar una solución. Como solicitante quiero poder reabrir y ver su historial (RF-09, RF-12 y RF-13). | [Bandeja](../shared/src/app/logic/useTicketInbox.ts), [detalle](../shared/src/app/logic/useTicketDetail.ts) y [transiciones](../shared/src/tickets.ts) | [Playwright](../apps/web/e2e/local-ticket-workflow.spec.ts) recorre cierre y reapertura. [Políticas](../supabase/migrations/20261223153705_reconcile_ticket_transition_policies.sql) y pgTAP cubren permisos. |
| Como usuario quiero ver el nombre de mi dependencia en el perfil (caso observado en la interfaz, sin RF específico de lectura de mesa). | [Perfil](../shared/src/app/features/perfil/PerfilScreen.tsx) y [consulta](../shared/src/app/data/profile-mesa.ts) | [Prueba de lectura](../shared/src/app/data/profile-mesa.test.ts) con y sin fila visible y [prueba de pantalla](../shared/src/profile-mesa-screen.test.ts) con cambio de cuenta y respuestas tardías. |

### Decisiones de producto verificadas

- **RF-22.** [TicketForm](../shared/src/app/features/tickets/components/TicketForm.tsx) muestra el origen y el porcentaje de confianza tanto al coincidir con la selección como al proponer cambios. Las reglas calculan una puntuación por palabras clave. Su porcentaje no mide la precisión observada del modelo.
- **RF-06 y RF-22.** Al enviar, solo se incluye una predicción disponible para el texto actual. Si sigue pendiente, el alta manual puede continuar. La [primera creación confirmada](../supabase/README.md#persistencia-transaccional-de-sugerencias-ia-rf-22) fija el feedback. Los reintentos preservan incluso las validaciones posteriores del técnico. Véanse el [flujo del modelo](modelos-ia.md) y las [pruebas SQL](../supabase/tests/ticket_workflow.test.sql).
- **RF-18.4.** [useDashboard](../shared/src/app/logic/useDashboard.ts) genera el CSV filtrado. [Web](../apps/web/src/context/SharedServices.tsx) descarga el archivo y [móvil](../apps/mobile/src/lib/share-csv.ts) abre la hoja de compartir. El aviso de éxito cuenta filas generadas.

### Límites que conviene mantener

Las dos apps reexportan la pantalla compilada desde `shared/dist`. Sus navegadores y selectores de archivos siguen siendo específicos. Edita los fuentes en `shared/src` y recompila. El [índice público](../shared/src/index.ts) agrupa UI y datos. Para evitar ciclos, los componentes que exporta deben importar sus dependencias internas directamente.

La selección es una función pura. El hook conserva el temporizador, el estado del formulario y la clave del intento. El cliente vuelve a consultar la subcategoría al enviar, por lo que el catálogo puede haber cambiado desde la selección. La autorización y la deduplicación pertenecen a PostgreSQL. La transacción del alta no cubre Storage. Consulta la [arquitectura](arquitectura.md) para seguir el recorrido.
