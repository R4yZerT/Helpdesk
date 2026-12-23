# Supabase · cancelación, reapertura e historial de tickets

Ensayo del 23 de diciembre de 2026 en staging remoto `sveydlrajszfxyldsuma` y una réplica Docker aislada con datos sintéticos. Se reconstruyó la réplica a partir de las 59 versiones registradas conocidas tras el lote de perfiles, más el alta local del valor histórico `pico_esperado` necesario para reproducir la base. No se consultó producción ni se publicó la web.

## Orden preparado

| Orden | Archivo en `supabase/migrations/` | Dependencia o efecto | SHA-256 |
|---:|---|---|---|
| 1 | `20261218202903_enforce_requester_cancellation.sql` | Crea el guard de cancelación y actualiza `ticket_fsm_check`. | `03403ccf11606f3853fa07c0a348ca33edb5a0b3387e0295be7e8d97511b50d0` |
| 2 | `20261218203204_protect_requester_reopen.sql` | Renombra el guard de la primera migración y añade el disparador de reapertura. | `4ab017eb05dfb77c47f33d471cc5c5ffb41426595c1eae2773be34d1b3ca31f1` |
| 3 | `20261221134754_protect_ticket_history.sql` | Revoca la escritura directa en `ticket_estados` y registra los eventos desde `ticket_cambio_trigger`. | `2796ef4cfc87cdb5f829a2010b0cecd8665371abe0841dc20c3caf1b3013c0ee` |
| 4 | `20261223153705_reconcile_ticket_transition_policies.sql` | Reconciliación propuesta para igualar las políticas activas en staging. Reutiliza `ticket_inmutables_ok`. | `a5ab2800f429c75d19fafbd9ea8b551e4f80a768ceb92b59d4cc7fb9d7a1a36f` |

Las primeras tres versiones están en el commit `293119f95f7e4e16c4ba2739fc4050de76f9ec9e`. Este cambio incorpora el cuarto archivo a `supabase/migrations/`. El ensayo utilizó un directorio aislado con las 59 versiones base y los cuatro archivos del lote.

## Resultado

Staging remoto registra las primeras tres migraciones y ya tiene políticas equivalentes a la reconciliación. Pasaron **25 comprobaciones HTTP** en staging remoto y las mismas **25** en la réplica local tras aplicar el cuarto archivo. Se usaron sesiones de Auth, PostgREST y `create_ticket_once`. Se limpiaron los dos tickets y las cuatro cuentas sintéticas creadas en staging remoto.

| Flujo | Resultado verificado |
|---|---|
| Cancelación | El solicitante canceló un ticket con técnico asignado. Se preservaron los demás datos de negocio, la fecha de resolución quedó vacía y se agregó un evento con el solicitante como autor. Una cuenta ajena no modificó filas. El intento de cambiar al técnico durante la cancelación recibió HTTP 403. |
| Reapertura | El solicitante reabrió su ticket cerrado. Se preservaron los demás datos de negocio, se limpió la fecha de resolución y se agregó un evento con el solicitante como autor. El técnico, un administrador ajeno, otro solicitante y un intento de cambiar la solución quedaron bloqueados. |
| Historial | Los cambios rechazados y una actualización sin cambio efectivo dejaron los eventos intactos. RLS ocultó el historial al solicitante ajeno. Las escrituras directas POST, PATCH y DELETE recibieron HTTP 403 con sesión de usuario y con credenciales de servicio. |

La simulación local seleccionó primero las tres migraciones de `main` en el orden indicado. Se aplicaron, pero la réplica devolvió `42P17` al actualizar tickets. En el historial reconstruido, `20261018000001_tecnico_update_inmutables.sql` volvía a definir `tickets_update_tecnico` con subconsultas a `public.tickets` después del alias `20260924000320_fix_tecnico_update_recursion.sql`. También faltaban las políticas finales de cancelación asignada y reapertura. La reconciliación reproduce las definiciones observadas en staging remoto. La prueba local pasó tras aplicarla. El ensayo no establece qué políticas tiene actualmente producción.

## Estado y despliegue pendiente de autorización

La integración en GitHub no confirma su aplicación en producción. La migración de retiro de inserción directa es `20261223150625_retire_legacy_direct_ticket_creation.sql`.


1. Confirmar la integración del cuarto archivo. Este reemplaza las políticas de técnico, cancelación y reapertura y retira la política antigua de cancelación sin técnico. Mantener fuera del lote la migración histórica que también crea la tabla singular de satisfacción.
2. Al autorizar el despliegue, verificar el proyecto `stzcqexdivuzmfizvbwp`, el historial y las definiciones actuales de `tickets_update_tecnico`, `tickets_update_solicitante_cancelar`, `tickets_update_solicitante_reopen` y `ticket_inmutables_ok`. Conciliar cualquier diferencia respecto al esquema de partida antes de aplicar.
3. Con CLI 2.115.0, simular desde el directorio aislado con `db push --linked --project-ref stzcqexdivuzmfizvbwp --include-all --dry-run`. Comprobar que solo enumere los archivos esperados, en el orden de la tabla y sin seeds ni roles.
4. Aplicar en una ventana coordinada. Verificar el registro, las políticas, los disparadores y los permisos de `ticket_estados`. Repetir las pruebas con cuentas sintéticas autorizadas y limpiar sus datos. Si la CLI informa un fallo parcial, comprobar qué versiones quedaron registradas antes de reintentar.

Para reproducir las comprobaciones, crear dos tickets como solicitante mediante `create_ticket_once`, asignarlos a un técnico activo y probar ambos estados con sesiones de solicitante, técnico, administrador y un usuario ajeno. Comparar la fila y los eventos antes y después de cada actualización. Ejecutar las escrituras directas contra `ticket_estados` solo con datos sintéticos. En PostgreSQL, consultar `pg_policies` y los privilegios de tabla para corroborar los resultados HTTP.
