# RF-15. Permiso de lectura de comentarios de tickets

## Estado de producción antes de aplicar

La consulta de solo lectura del 28 de diciembre de 2026 encontró 68 versiones registradas. La última es `20261224170035` y aún faltaba el registro `20261228031857` del [PR #93](https://github.com/R4yZerT/Helpdesk/pull/93). `authenticated` ya tiene `SELECT` efectivo en `public.ticket_comentarios`, por lo que en ese momento solo faltaba registrar la migración. El SQL añade únicamente `GRANT SELECT` a `authenticated`. [Documentación de Supabase sobre grants y RLS](https://supabase.com/docs/guides/api/securing-your-api#grants-and-rls)

RLS está activo y las políticas `ticket_comentarios_select_public` y `ticket_comentarios_select_interno` coinciden con staging. `anon` tiene `SELECT` a nivel de tabla en ambos entornos y ninguna de las dos políticas le concede filas. La función `puede_ver_ticket` difiere entre entornos. En producción usa `SECURITY DEFINER` y llama a `is_jefe_or_admin()`. La matriz dinámica corresponde a staging. En producción se inspeccionaron únicamente los metadatos.

## Ensayo en staging

Se creó un ticket sintético con un comentario público y otro interno. El ensayo comparó los conteos bajo los roles PostgreSQL `authenticated` y `anon`, con la identidad JWT de cada caso. Se obtuvieron los mismos valores antes y después de ejecutar el SQL exacto.

| Perfil | Público | Interno |
| --- | ---: | ---: |
| Solicitante del ticket | 1 | 0 |
| Técnico asignado activo | 1 | 1 |
| Otro técnico activo de la misma mesa | 0 | 0 |
| Otro solicitante | 0 | 0 |
| Jefe activo | 1 | 1 |
| Administrador activo | 1 | 1 |
| Jefe inactivo sin asignación | 0 | 0 |
| Técnico inactivo que conserva la asignación | 1 | 0 |
| Anónimo | 0 | 0 |

La lectura pública del técnico inactivo asignado se conserva por `puede_ver_ticket`. La política de comentarios internos también exige un perfil activo. Un segundo ensayo retiró temporalmente `SELECT` a `authenticated`. El solicitante obtuvo `42501` y el SQL del PR restauró el acceso con el mismo filtrado. Ambas transacciones terminaron en `ROLLBACK`. La comprobación posterior confirmó el permiso original, RLS, la ausencia de los datos de prueba y que la versión siguió sin registrar en staging.

## Despliegue preparado

El paquete local `.ticket-comments-rehearsal/rollout` contiene las 68 versiones de la última lectura de producción y un único candidato posterior, `20261228031857_grant_ticket_comments_read.sql`. La comparación de conjuntos se ejecutó sin conectar el paquete a producción. El SHA-256 del candidato exacto de `main` es `502f8c4c8899725030e8d4617465f0a6bc6435b7bb6edf26a0d0f5511c2b1af4`. Las evidencias de catálogo, ensayos y selección están en `.ticket-comments-rehearsal/evidence`.

Con autorización de despliegue, comprobar primero el proyecto destino, el historial, RLS y los permisos vigentes. Ejecutar un `supabase db push --dry-run` desde el paquete aislado y continuar solo si selecciona ese archivo y ningún seed o rol. Tras aplicar, verificar que la versión quedó registrada, que `authenticated` conserva `SELECT` y que siguen vigentes las dos políticas. La migración de base de datos se puede registrar sin publicar la web. Retirar `SELECT` revertiría un permiso que ya existía antes del lote.

## Resultado en producción

El `dry-run` remoto seleccionó únicamente `20261228031857_grant_ticket_comments_read.sql`, con listas vacías de seeds y roles. Se aplicó ese archivo y el historial pasó de 68 a 69 versiones. La consulta posterior de solo lectura confirmó que el único registro nuevo es `20261228031857` y que `authenticated` conserva `SELECT`. La ACL de la tabla, RLS, las políticas y las funciones de visibilidad coinciden con la comprobación previa.

Netlify siguió sirviendo el despliegue `6b31dac7e07c6a56efe2f796`. La evidencia está en `.ticket-comments-rehearsal/evidence/production-deploy-verification.json`, `production-dry-run.log` y `production-applied.log`.
