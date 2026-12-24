# Supabase · permisos de las consultas antiguas del dashboard

Candidato preparado a partir de `main` en `1c404a80836b5374376ce0590a963a7d67bbfc2a`. El ensayo usó el proyecto de staging `sveydlrajszfxyldsuma` y una réplica local reconstruida con las 67 versiones del último inventario. No se abrió conexión a producción.

## Llamadas que hace la app

La traza ejecutó `shared/src/dashboard.ts` con una sesión real de prueba y un filtro de mesa sin datos de staging. El camino de respaldo se activó inyectando un error únicamente en la respuesta del snapshot.

| Caso | RPC observadas |
|---|---|
| Carga habitual sin filtros incompatibles | `dashboard_snapshot_filtrado`, `dashboard_picos_prediccion`, `dashboard_picos_resumen`, `dashboard_patrones_categoria` |
| Error del snapshot con filtros compatibles | `dashboard_kpis_filtrado`, `dashboard_por_estado`, `dashboard_por_prioridad`, `dashboard_evolucion`, `dashboard_carga_horaria` |
| Compatibilidad histórica | `dashboard_kpis` y `dashboard_kpis_compat` siguen expuestas como RPC. No se observaron en los flujos de la app ni se encontraron llamadas al revisar el código. |

El punto de entrada compartido es `shared/src/app/logic/useDashboard.ts`. Con ciertos filtros, los servicios omiten algunas RPC antiguas y calculan el resultado en el cliente con filas que Supabase deja consultar.

## Resultado en staging

Se ejecutaron las nueve consultas antiguas antes y después del candidato, dentro de transacciones separadas. En ambas se reprodujo primero el SQL del PR #85 para disponer de la base con las dos RPC modernas. Cada ensayo usó dos tickets sintéticos de propietarios, categorías y mesas distintas.

| Control | Antes | Con el candidato |
|---|---|---|
| `anon` | Permiso `EXECUTE` en las 9 funciones. | 0 de 9 con permiso. Una llamada directa también recibió error de privilegios. |
| Jefe y administrador activos | 2 tickets. | 2 tickets. |
| Solicitante y técnico activos | 1 ticket propio o asignado, respectivamente. | Mismo alcance. |
| Jefe inactivo | 2 tickets agregados. | 0 en las 9 RPC. |
| Solicitante y técnico desactivados | 1 ticket propio o asignado, respectivamente. | 0 en las 9 RPC. |

También pasaron los filtros combinados y el TTR de un único ticket con dos horas de resolución. Los KPI históricos pasan a usar `dashboard_kpis_filtrado`, que acota el TTR y el resto de indicadores a los tickets visibles que coinciden con los filtros. En los demás RPC se conserva el cálculo y se exige un perfil activo. Las firmas y los campos de salida se preservan.

Los ensayos remotos revirtieron el SQL y sus fixtures. La cuenta usada para la traza de la app fue eliminada. La simulación local seleccionó solo la migración candidata. La réplica la aplicó, repitió el ensayo y pasó las 18 pruebas pgTAP de `supabase/tests/dashboard_security.test.sql`.

## Paquete para revisión

- Archivo: `20261224170035_harden_legacy_dashboard_queries.sql`.
- SHA-256: `8717ecf037c08f12b675471c397aa7d44ea68ca38bfc1919d4ba1339c38854d1`.
- Directorio de despliegue aislado: `.dashboard-legacy-rehearsal/rollout`, con las 67 versiones de base y el candidato.
- Dependencia: `20261223204436_reconcile_dashboard_filtered_kpis.sql` del PR #85.
- Alcance: nueve RPC del dashboard. Se conserva la función general `is_jefe_admin()` para evitar alterar políticas y consumidores de otros dominios.
- Evidencias: `app-trace.log`, `staging-baseline.log`, `staging-candidate.log`, `local-dry-run.log`, `local-check.log` y `local-pgtap.log` en `.dashboard-legacy-rehearsal/`.

La regresión reproducible se incluye en `supabase/tests/dashboard_legacy_permissions.test.sql` y se ejecuta con `supabase test db --local`. Antes de un despliegue autorizado, repetir la simulación contra el proyecto explícito y exigir que seleccione únicamente este archivo. El lote es de Supabase y no requiere publicar la web. [Permisos de funciones en Supabase](https://supabase.com/docs/guides/database/functions)
