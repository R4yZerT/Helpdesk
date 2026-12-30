# Supabase · reasignación y feedback de BETO

Lote de RF-14 y RF-22 preparado desde `50986d18e4d8079e8fcc2d57fa231d3bdde3199e`. Se ensayó sobre una réplica de las 63 versiones de producción confirmadas en el despliegue anterior, con datos sintéticos. La réplica añadió el valor histórico `pico_esperado` para reproducir la base. El ensayo previo se hizo en staging y en la réplica local.

## Orden confirmado

| Orden | Archivo de `supabase/migrations/` | Efecto y SHA-256 |
|---:|---|---|
| 1 | `20261221142223_enforce_ticket_reassignment.sql` | Instala `reassign_ticket` y el disparador que valida el técnico destino. `8ad23a00d4edcb4147e8424ea38d4e93d08e5b37d817e00ff9e301dc0a880ccd` |
| 2 | `20261221144644_validate_ticket_ai_feedback_atomically.sql` | Instala `validate_ticket_ai_feedback`, protege el feedback contra cambios directos de la API autenticada y guarda la reclasificación con su decisión. `64cc7b63f00ecb658f3c50a72343ea581cf709559457e079df96f74a984ef821` |
| 3 | `20261221151230_restrict_beto_training_export.sql` | Restringe la lectura de `dataset_entrenamiento_ia` a `service_role` y concede la lectura de las columnas requeridas. `747345019053b559e309b15bfbc843141da17346c32944ea141486037b66b35d` |

La simulación sobre la réplica seleccionó exclusivamente estos tres archivos, con la lista anterior. Las migraciones de alta idempotente, sugerencia persistida e historial ya están incluidas en la base. Staging remoto `sveydlrajszfxyldsuma` ya registra los tres identificadores y se verificaron el disparador y los permisos de exportación y validación.

## Evidencia de pruebas

Pasaron 26 comprobaciones HTTP en staging remoto y 27 en la réplica local, incluida la generación del CSV. También pasaron 16 pruebas pgTAP y 2 pruebas unitarias del exportador. Se limpiaron los tickets, las cuentas y las mesas sintéticas en ambas instancias. La lectura en staging se limitó a los UUID del ensayo.

| Flujo | Casos comprobados |
|---|---|
| Reasignación | Se rechazaron el solicitante y los destinos inactivos, de otra mesa o de otro rol. La escritura directa con destino inválido también se rechazó. El técnico asignado pudo transferir el ticket a un técnico válido. Sin técnico, el ticket quedó en la cola destino. Se conservaron los datos y el historial en los rechazos. Los movimientos autorizados registraron el actor. |
| Validación BETO | Se rechazaron el solicitante, el técnico ajeno, el administrador ajeno y el técnico asignado inactivo. La confirmación conservó las etiquetas y registró al autor. Dos correcciones concurrentes produjeron HTTP 200 y 409, con un único evento. El cambio de mesa dejó el ticket en cola. Los 16 casos de `supabase/tests/ticket_ai_validation.test.sql` incluyeron la reversión conjunta del ticket, feedback e historial si falla la escritura del feedback. |
| Exportación | La vista denegó lectura a sesiones anónimas, solicitantes, técnicos y administradores de la aplicación. El servicio recuperó dos confirmaciones y dos correcciones en páginas de dos filas. Se verificaron cuatro UUID únicos, etiquetas finales, texto íntegro y exclusión de tickets pendientes y manuales. Dos tickets de contenido idéntico conservaron sus UUID distintos. La réplica aislada también verificó el CSV generado por `ml/src/export_dataset_validado.py` y pasaron las dos pruebas unitarias del exportador. |

## Procedimiento de despliegue

1. Verificar el proyecto de producción `stzcqexdivuzmfizvbwp`, las versiones aplicadas y el contenido de los archivos. El directorio aislado `.ticket-beto-rehearsal/rollout` tiene las 63 versiones de partida y los tres archivos del lote. Si el historial difiere, conciliarlo antes de seguir.
2. Con Supabase CLI 2.115.0, repetir la simulación desde ese directorio con `db push --linked --project-ref stzcqexdivuzmfizvbwp --include-all --dry-run`. Los identificadores del lote son anteriores al último ya registrado, por lo que se usa `--include-all` solo con el directorio aislado. Exigir exactamente los tres archivos de la tabla, en orden, sin seeds ni roles. [Referencia de la CLI](https://supabase.com/docs/reference/cli/supabase-status#supabase-db-push)
3. Aplicar desde ese mismo directorio tras la autorización. Comprobar el historial, las dos RPC, el disparador y la revocación de lectura de la vista a clientes. Ante un fallo parcial, consultar qué identificadores se registraron antes de reintentar.
4. Hacer la prueba funcional con fixtures acordados, limitar las consultas de exportación a esos UUID y limpiar los datos de prueba. El cambio es de base de datos. La publicación web y la ejecución del workflow manual de reentrenamiento quedan fuera de este lote.

Evidencias de trabajo en `.ticket-beto-rehearsal/`: `dry-run.log`, `local-applied.log`, `pgtap.log`, `local.log`, `remote.log` y `export-unit.log`.

## Resultado en producción

Supabase registró los tres archivos en el orden de la tabla y el historial pasó de 63 a 66 versiones. Se verificaron las dos RPC, el disparador de destino y la lectura de la vista reservada al rol de servicio.

Una prueba SQL con cuentas, mesas y tickets sintéticos comprobó el rechazo al solicitante y a destinos inválidos, la reasignación válida, el paso a la cola, la confirmación, la corrección y el rechazo de una validación repetida. Para los cinco UUID del ensayo, la vista de exportación devolvió exactamente las dos filas confirmada y corregida, con sus etiquetas finales. La transacción revirtió las filas sintéticas. La generación de CSV se verificó en la réplica de staging.

Netlify conservó el deploy `6b2bf00f0d941daec98c1a83` del commit `50986d1` en `release`. No se ejecutó el reentrenamiento. Los resultados se guardaron en `.ticket-beto-rehearsal/production-applied.log`, `production-postflight.json` y `production-smoke.log`.
