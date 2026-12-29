# Supabase · reconciliación histórica del dashboard y satisfacción

Se compararon 70 archivos de migración de `main` en `496990722f7b9c5e62f37a5ac4e606d7c1338725` con las 66 versiones registradas en producción. La consulta a producción fue de solo lectura. El ensayo transaccional se ejecutó en staging remoto `sveydlrajszfxyldsuma` y en una réplica local de las 66 versiones, con el valor histórico del enum necesario para reproducir el esquema.

## Qué falta realmente

| Archivo ausente por versión | Evidencia y decisión |
|---|---|
| `20261113180155_dashboard_accuracy_and_filters.sql` | Falta `public.dashboard_kpis_filtrado`. `shared/src/dashboard.ts` la usa para consultas de KPI. El snapshot `dashboard_snapshot_filtrado` ya existe en producción. Se prepara un cambio nuevo que mantiene el contrato de KPI y lo deriva del snapshot. |
| `20261113154258_requester_reopen_and_ticket_satisfaction.sql` | Falta la tabla histórica singular `ticket_satisfaccion`. La app usa la tabla plural `ticket_satisfacciones`, instalada por `20261117005344_ticket_satisfaccion.sql`. La reapertura ya tiene su política efectiva por `20261223153705_reconcile_ticket_transition_policies.sql`. Reejecutar el archivo histórico crearía una encuesta paralela y volvería a definir `ticket_fsm_check`. Excluir del lote. |
| `20261014000000_precreate_pico_esperado_enum.sql` | El valor `pico_esperado` de `public.tipo_alerta_ia` ya existe. Excluir del lote. |
| `20261117120000_cancelacion_solicitante_abierto.sql` | Ya existen los predicados de cancelación para el solicitante y la política antigua sin técnico ya no está. La reconciliación de diciembre conserva ese comportamiento. Excluir del lote. |

Los otros siete identificadores faltantes corresponden a copias de SQL equivalentes al normalizar comentarios y espacios, bajo los identificadores registrados en producción.

| Versión en Git | Registrada en producción |
|---|---|
| `20261023000000` | `20260923234315` |
| `20261024000000` | `20260924000320` |
| `20261113153902` | `20261116213553` |
| `20261113175747` | `20261117174208` |
| `20261113180952` | `20261117174210` |
| `20261116201921` | `20261117013338` |
| `20261117172737` | `20261117174207` |

## Validación en staging

- **Dashboard histórico.** Con tres tickets sintéticos se verificaron totales, abiertos, SLA, agrupaciones, coincidencia de KPI y snapshot, visibilidad del propietario y del técnico asignado. Se probó la combinación de límites de fecha, mesa, categoría, estado, prioridad y técnico. Un jefe inactivo todavía recibió los tres tickets en forma agregada por ambos RPC.
- **Candidato.** Las mismas comprobaciones pasaron y ambas RPC devolvieron cero al jefe inactivo. Se verificó que los roles anónimos no pueden ejecutar las RPC. El candidato acota el cambio a `dashboard_snapshot_filtrado` y `dashboard_kpis_filtrado`. Los demás RPC históricos que utilizan `is_jefe_admin()` conservan su implementación y quedan fuera de esta validación.
- **Satisfacción.** En `ticket_satisfacciones`, el solicitante calificó su ticket cerrado y leyó su propia respuesta. Quedaron bloqueados el ticket abierto, un solicitante ajeno, una segunda respuesta y una nota fuera de 1–5. También se verificaron los permisos de modificación y borrado. La réplica reprodujo el comportamiento con solo la tabla plural.
- **Entornos.** En staging remoto se revirtieron los fixtures y el SQL candidato al terminar. La réplica local instaló el candidato, repitió ambos flujos y aprobó los 18 casos de `supabase/tests/dashboard_security.test.sql`.

## Lote preparado

El directorio `.historical-supabase-rehearsal/rollout` conserva las 66 versiones base y un único candidato, `20261223204436_reconcile_dashboard_filtered_kpis.sql`. SHA-256 `6d070d15f5e626a25fb961212bba719ff6eb8f8c346f750dd292b42efadf74b1`.

El orden dentro del archivo es actualizar el snapshot para exigir perfil activo y luego crear la RPC de KPI que usa ese snapshot. Se preservan los filtros, los campos de salida y los permisos esperados. La simulación local seleccionó exclusivamente ese archivo. La migración histórica de KPI se considera sustituida por el candidato cuando este se despliegue. El registro histórico se conserva tal como está.

Para desplegar, queda revisar e incorporar el candidato al repositorio y autorizar producción. Revalidar el historial y la firma de las RPC, repetir el `db push --dry-run` con el proyecto explícito y el directorio aislado, y comprobar que no seleccione ningún otro archivo, seeds ni roles. Tras aplicar, comprobar las dos RPC, los permisos y la satisfacción con los mismos casos sintéticos. El lote no requiere actualizar Netlify ni una Edge Function.

Evidencias en `.historical-supabase-rehearsal/`: `production-catalog.json`, `staging-catalog.json`, `staging-baseline.log`, `staging-candidate.log`, `local-dry-run.log`, `local-check.log` y `local-pgtap.log`.
