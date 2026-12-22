# supabase/

Configuracion y backend de Supabase. Este directorio es lo que se importa
al crear el proyecto en el dashboard de Supabase.

## Estructura

- `config.toml` — configuracion del proyecto (CLI / GitHub import).
- `migrations/` — esquema de la base de datos, versionado en orden.
  - `*_ticket_categories.sql` — tabla maestra de categorias + inserts.
  - `*_schema_inicial.sql` — enums, tablas, RLS, triggers e indices.
- `seed.sql` — datos de desarrollo (opcional).

## Flujo de trabajo

1. Crear el proyecto en Supabase (dashboard) e importar este repositorio.
2. `supabase link --project-ref <ref>` para conectar el CLI local.
3. `supabase db push` para aplicar las migraciones al proyecto remoto.
4. La IA predictiva (RF-19/20/21) corre como batch via `pg_cron`
   (habilitado en `20261117031826_pg_cron_operativo.sql`); el dashboard lee
   tablas y RPCs, no el modelo.

## Autorización de perfiles

La migración `20261218195902_harden_profile_privileges.sql` mantiene
`public.profiles.rol` como fuente de autorización. RLS delimita las filas
editables. El disparador `profiles_guard_update` protege los campos
administrativos, mientras que `profiles_update_own` conserva la edición
de campos personales para cuentas activas.

La migración `20261218202555_complete_profile_provisioning.sql` asigna el
rol inicial `usuario` en cada alta. `admin-create-user` valida la mesa y
escribe el rol, la cédula y la mesa con el cliente de servicio antes de
confirmar la cuenta en Auth. Si falla un paso posterior a la creación,
intenta eliminar la cuenta sin confirmar y devuelve un error. La lectura
de mesas se concede a `service_role`.

Coordinar la migración, el ajuste del hook de Auth y la actualización de
la función Edge antes de desplegar. Las migraciones conservan los perfiles
existentes y sus roles. Revisar esos roles frente al registro autorizado de
usuarios por separado.

Desde la raíz, ejecutar la regresión contra PostgreSQL embebido (PGlite).

```sh
pnpm --filter @helpdesk/shared exec vitest run src/profiles-security.test.ts
```

Esta prueba carga las migraciones de perfiles en una base aislada y usa un
esquema Auth mínimo. La integración HTTP de Supabase Auth y PostgREST requiere
una instancia de prueba aparte.

### Validación HTTP local de perfiles

El 18 de diciembre de 2026 se ejecutaron todas las migraciones y el seed
en una instancia desechable con Supabase CLI 2.115.0, PostgreSQL 17.6,
GoTrue 2.195.0 y PostgREST 16.1. Se utilizaron datos sintéticos y el hook de
alta permaneció activo.

| Caso | Resultado observado |
|---|---|
| Alta ordinaria y lectura del perfil | Auth devolvió HTTP 200. Tras confirmar la cuenta sintética por Auth Admin local, el usuario inició sesión y PostgREST devolvió un perfil activo con rol `usuario` y sin cédula administrativa. |
| Contraseña inferior al mínimo | GoTrue devolvió HTTP 422. |
| Campo `password` dentro de los metadatos del alta | El hook devolvió HTTP 400 con un mensaje para usar el campo de autenticación. |
| Edición de perfil propio | El nombre se actualizó con HTTP 200. El cambio de mesa fue denegado con HTTP 403 y SQLSTATE `42501`. |
| Alta administrativa con mesa existente | `admin-create-user` devolvió HTTP 201. La cuenta inició sesión y PostgREST devolvió rol `tecnico`, cédula y mesa esperados. |
| Alta administrativa con mesa inexistente | La función devolvió HTTP 400. |
| Fallo simulado al persistir el perfil | La función devolvió HTTP 500 y la consulta local a `auth.users` confirmó la eliminación de la cuenta temporal. |
| Acceso de un usuario ordinario al alta administrativa | La función devolvió HTTP 403. |
| Gestión de roles por administrador activo | El cambio de rol de otro perfil devolvió HTTP 200. |

La verificación previa mostró que GoTrue 2.195.0 persiste
`app_metadata` después del `INSERT` que dispara `handle_new_user`. La
escritura explícita del perfil antes de confirmar el alta evita depender
de ese orden.

### Alcance del hook Before User Created

`public.validate_password_hook(jsonb)` valida la estructura del evento
y rechaza contraseñas incluidas en los metadatos. Auth aplica la longitud
mínima de contraseña en el registro. El evento del hook carece de
contraseña en texto plano, por lo que el hook no puede consultar HIBP.
El alta administrativa desde Edge conserva su comprobación HIBP.
La comprobación de contraseñas filtradas en el registro directo
queda pendiente como requisito independiente.

## Cancelación de tickets abiertos (RF-10)

La migración `20261218202903_enforce_requester_cancellation.sql` permite
al solicitante cerrar su ticket abierto aunque tenga técnico asignado.
El disparador `tickets_guard_requester_cancellation` comprueba que la
solicitud solo cambie el estado. La base conserva mesa y técnico, registra
el evento de historial y deja vacía la fecha de resolución para esta
cancelación. El cliente condiciona la actualización a `abierto` para evitar
cerrar por error un ticket que ya cambió de estado.

Verificación del 18 de diciembre de 2026. La cadena completa de migraciones
y el seed se aplicaron en Supabase local. Pasaron los 28 casos pgTAP,
incluidos el cierre de un ticket asignado y el registro de su autor.
La regresión en PGlite verificó que la mesa permanezca intacta ante una
solicitud que intente cambiarla durante el cierre.

## Reapertura por el solicitante (RF-13)

La migración `20261218203204_protect_requester_reopen.sql` restringe la
transición de `cerrado` a `devuelto` al solicitante registrado para el
ticket. El disparador compara la actualización con la fila anterior
antes de que se ejecuten los disparadores de historial y fechas.
La solicitud solo puede cambiar el estado. La base registra al autor,
actualiza la marca de modificación y limpia la fecha de resolución.

Pruebas locales del 18 de diciembre de 2026, con todas las migraciones y
el seed aplicados en una instancia desechable.

| Caso | Resultado |
|---|---|
| Solicitante reabre su ticket cerrado | PostgREST devolvió HTTP 200. Solo cambiaron el estado, la fecha de resolución y la marca de modificación. pgTAP confirmó un único evento con el solicitante como autor. |
| Técnico asignado o administrador ajeno intenta reabrir | PostgREST devolvió HTTP 403 con SQLSTATE `42501`. pgTAP también verificó el rechazo y que otro solicitante no pudiera modificar la fila. |
| Solicitante intenta cambiar la solución o la asignación durante la reapertura | PostgreSQL rechazó ambas escrituras con SQLSTATE `42501`. PostgREST devolvió HTTP 403 al intentar cambiar la solución. |
| El ticket cambia de estado antes de que llegue la reapertura | Las pruebas de `shared` verificaron que el cliente rechaza el cambio y que el update queda condicionado al estado cerrado. |

Pasaron los 34 casos pgTAP y 441 pruebas Vitest. Una prueba Vitest quedó
omitida. Las pantallas web y móvil pasaron el chequeo de TypeScript.


## Integridad del historial de tickets (RF-09 y RF-13)

La migración `20261221134754_protect_ticket_history.sql` elimina la política
de inserción directa en `ticket_estados` y revoca los permisos de escritura
de los roles de la API, incluido `service_role`. Las sesiones autenticadas
pueden leer el historial según la política existente de acceso al ticket.
El servicio conserva lectura para sus operaciones de servidor.

El disparador registra cambios efectivos de estado, técnico, mesa y
categoría dentro de la transacción del ticket. Obtiene el autor de
`auth.uid()`. Si se rechaza el cambio al ticket, la transacción tampoco
conserva eventos. Se mantiene el requisito existente de identificar un
perfil como autor. Atribuir cambios sin sesión a un actor de sistema
queda fuera de este cambio. La migración conserva el historial previo y
no verifica retroactivamente su procedencia.

Verificación local del 21 de diciembre de 2026 en un proyecto temporal
con todas las migraciones y el seed.

| Caso | Resultado |
|---|---|
| Escritura directa de historial y acceso de la API al disparador | pgTAP confirmó que `anon`, `authenticated` y `service_role` carecen de esos privilegios. |
| Cambios autorizados | pgTAP confirmó que la asignación automática y los cambios de estado, técnico, mesa y categoría registran el actor esperado. |
| Cambio rechazado o escritura sin cambio de estado | pgTAP confirmó que no se agrega un evento. |
| Lectura desde el cliente | PostgREST devolvió tres eventos al solicitante en el flujo de asignación, cierre y reapertura. Un usuario ajeno recibió HTTP 200 con una lista vacía. |

Pasaron los 43 casos pgTAP, el chequeo de TypeScript y 441 pruebas Vitest.
Una prueba Vitest quedó omitida.

## Reasignación y cola de destino (RF-14)

La migración `20261221142223_enforce_ticket_reassignment.sql` incorpora
la RPC `reassign_ticket`. Puede usarla un técnico activo sobre un ticket
que tiene asignado, o un jefe o administrador activo. La función comprueba
la autorización sobre el ticket antes del cambio y guarda mesa y técnico
en la misma actualización. Si se omite el técnico, el ticket queda en
la mesa destino con `tecnico_asignado_id = null`. El filtro «Sin asignar»
de la mesa permite localizarlo. La reasignación no dispara la asignación
automática del alta.

El disparador `tickets_validate_assignment_destination` también valida
las actualizaciones directas. Cuando se asigna un técnico o se cambia
de mesa con un técnico seleccionado, el perfil debe estar activo y
pertenecer a la mesa final. PostgreSQL mantiene estable ese perfil hasta
confirmar la transacción. La validación se ejecuta al reasignar y conserva
los datos históricos.

El 21 de diciembre de 2026 se aplicaron todas las migraciones y el seed en
Supabase local. Pasaron 52 casos pgTAP y 442 pruebas Vitest, con una
omitida. TypeScript pasó en web, móvil y `shared`.

| Caso | Resultado local |
|---|---|
| Técnico inactivo, de otra mesa o perfil con otro rol | pgTAP confirmó el rechazo con SQLSTATE `23514`. PostgREST devolvió HTTP 400 para el técnico inactivo. |
| Reasignación rechazada o solicitante sin permiso | pgTAP confirmó que el ticket y su historial se conservan. PostgREST devolvió HTTP 403 al solicitante. |
| Traslado del técnico asignado a otro técnico activo | PostgREST devolvió HTTP 200. El ticket pasó a la nueva mesa y dejó de ser visible para el técnico anterior. |
| Traslado con técnico omitido | PostgREST devolvió HTTP 200 y el filtro por mesa con técnico nulo devolvió el ticket. |

Las pantallas se comprobaron mediante TypeScript. La verificación HTTP
utilizó datos sintéticos y la instancia temporal de Supabase.

## Creación idempotente de tickets (RF-06)

Web y móvil generan una clave por envío y la conservan mientras ese
formulario siga abierto y el resultado esté pendiente. En PostgreSQL,
`create_ticket_once` reserva la combinación de solicitante y clave en una
tabla privada antes de crear el ticket. La reserva y la creación se
confirman en la misma transacción.

La migración `20261221152111_require_idempotent_ticket_creation.sql`
retira la política de inserción directa para solicitantes. Las altas
normales deben usar `create_ticket_once`. La [importación histórica (RF-26)](#importación-transaccional-del-histórico-rf-26)
usa su propia RPC.

| Petición | Resultado |
|---|---|
| Misma clave, mismo solicitante y mismos datos | Devuelve el identificador y número originales. La prioridad queda fijada en la primera creación aunque el catálogo produzca otra prioridad al reintentar. |
| Misma clave y solicitante, con otro asunto, descripción, mesa o categoría | Devuelve HTTP 409. |
| Misma clave con otro solicitante | Es una solicitud independiente. |
| Error de base de datos al crear | Se revierte la reserva y el formulario puede reintentar con la misma clave. |
| Inserción directa como solicitante o administrador inactivo | PostgREST devuelve HTTP 403. |
| Importación histórica como administrador activo | Usa `import_historical_tickets`. |

La deduplicación cubre la creación del ticket y las acciones que dispara
la base al insertarlo. Los adjuntos se suben después. La [sugerencia IA se guarda con el ticket](#persistencia-transaccional-de-sugerencias-ia-rf-22). Al recargar o abandonar el
formulario se pierde la clave guardada en memoria. Un envío nuevo con otra
clave puede crear otro ticket aunque el texto sea idéntico.

En Supabase local, el 21 de diciembre de 2026, doce llamadas simultáneas por
PostgREST devolvieron el mismo identificador y número. Se guardaron un
ticket, un evento de asignación y una fila inicial de feedback IA.
También se verificaron el conflicto HTTP 409, el uso de la misma clave
por otro solicitante y la recuperación tras un fallo de inserción.
Pasaron 85 casos pgTAP en la instancia local con la cadena completa de
migraciones, incluidos el bloqueo del alta directa y la importación histórica.


## Persistencia transaccional de sugerencias IA (RF-22)

La migración `20261221144253_persist_ticket_ai_suggestion_atomically.sql`
amplía `create_ticket_once`. La RPC escribe la sugerencia BETO o de reglas
locales en la fila `pendiente` que crea el disparador del ticket. Si falla
la escritura del feedback, se revierten el ticket, la asignación inicial
y la reserva de la clave. El alta manual conserva su fila inicial sin
predicción. El técnico asignado puede leer el feedback mediante la
política de acceso existente.

La primera creación confirmada fija la sugerencia. Las llamadas repetidas
con los mismos datos del ticket devuelven el identificador y número
originales y conservan el feedback, incluidas las validaciones
posteriores. La fuente declarada por el cliente identifica el origen
reportado de la sugerencia. La validación técnica de la clasificación
sigue siendo necesaria antes de usarla para entrenamiento.

Pruebas ejecutadas en Supabase local el 21 de diciembre de 2026.

| Caso | Resultado |
|---|---|
| 12 solicitudes simultáneas con datos BETO sintéticos | PostgREST devolvió un mismo ticket. El técnico asignado leyó una sola fila con fuente BETO, confianza, categoría y mesa originales. |
| Reintento con una predicción diferente | PostgREST devolvió el ticket original y conservó la sugerencia BETO. pgTAP comprobó que se conserva también la validación existente. |
| Error de referencia al guardar feedback | PostgreSQL revirtió el ticket y la reserva. El siguiente intento válido pudo usar la misma clave. |
| Predicción de reglas sin mesa sugerida | pgTAP confirmó que se guardan la fuente y la confianza. |

Pasaron 65 casos pgTAP y 438 pruebas Vitest, con una omitida. TypeScript
pasó en web, móvil y `shared`. La verificación de esta sección cubre la persistencia. La corrección
manual se verifica en la sección siguiente.


## Validación y corrección de sugerencias IA (RF-22)

La migración `20261221144644_validate_ticket_ai_feedback_atomically.sql`
centraliza las decisiones en `validate_ticket_ai_feedback`. Solo el
técnico asignado y activo puede validar. La RPC registra el autor y la fecha
en PostgreSQL. La confirmación requiere que la sugerencia coincida con la
clasificación del ticket. Si la sugerencia no incluye mesa, se compara la
categoría y se registra la mesa actual como resultado final.

Al corregir, la RPC valida una mesa y categoría activas, guarda los
cambios del ticket y el resultado en una sola transacción. Un cambio de
mesa deja el ticket en la cola de destino. En la misma mesa conserva la
asignación. El feedback inicial queda disponible para comparar la
predicción con la decisión técnica.

Verificación local del 21 de diciembre de 2026, con todas las migraciones
y el seed en una instancia desechable.

| Caso | Resultado |
|---|---|
| Confirmación y corrección por el técnico asignado | PostgREST devolvió HTTP 200 y registró al técnico como autor. |
| Solicitante, técnico ajeno, administrador ajeno o técnico asignado inactivo | PostgREST devolvió HTTP 403. |
| Dos correcciones concurrentes | Una obtuvo HTTP 200 y la otra HTTP 409. El historial contiene un solo evento de esa corrección. |
| Fallo al guardar el feedback después de modificar el ticket | pgTAP confirmó que ticket, feedback e historial conservaron sus valores anteriores. |
| Corrección a otra mesa | PostgREST confirmó que el ticket quedó en la cola destino sin técnico asignado. |

Pasaron 78 casos pgTAP y 438 pruebas Vitest, con una omitida.
TypeScript pasó en web, móvil y `shared`.

## Exportación del dataset validado (RF-22)

`dataset_entrenamiento_ia` filtra `confirmada` y `corregida`. La clave
primaria `ticket_ia_feedback.ticket_id` y las uniones por clave de la vista
garantizan una fila por ticket. Las etiquetas finales del feedback tienen
prioridad sobre la clasificación actual del ticket. La migración
`20261221151230_restrict_beto_training_export.sql` conserva
`security_invoker` y concede a `service_role` lectura de la vista y de las
columnas requeridas.

Verificación del 21 de diciembre de 2026 con todas las migraciones y el
seed en Supabase local. Las cuentas y los tickets fueron sintéticos.

| Caso | Resultado local |
|---|---|
| Dos confirmaciones, una corrección y dos tickets pendientes, uno con sugerencia y otro manual | El CSV contiene tres UUID distintos y solo los estados `confirmada` y `corregida`. La fila corregida lleva la mesa y categoría finales. |
| Dos tickets confirmados de texto idéntico | El CSV conserva ambos UUID. La deduplicación por texto y etiqueta se aplica al combinar con el histórico. |
| PostgREST limitado a dos filas por respuesta | La primera consulta devolvió dos filas y el exportador recuperó las tres. |
| Consulta de la vista con y sin acceso del servicio | HTTP 200 con `service_role`, HTTP 401 sin sesión y HTTP 403 con sesiones de solicitante, técnico o administrador de la aplicación. |

Pasaron 81 casos pgTAP, dos pruebas unitarias del exportador y 438 pruebas
Vitest, con una omitida. Las pruebas Python se pueden repetir desde la raíz
con `python3 -B -m unittest discover -s ml/tests -v`.

## Importación transaccional del histórico (RF-26)

La migración `20261221154839_import_historical_tickets_atomically.sql`
centraliza la importación en `import_historical_tickets`. PostgreSQL autoriza
al administrador activo y toma el autor de su sesión. La bitácora y los
tickets se confirman en una sola transacción. El registro cuenta solo las
categorías de las filas importadas y calcula la cuarentena por diferencia
con el total que leyó el cliente. Los jefes y administradores activos
pueden consultar el historial.

La web mantiene una clave mientras el CSV sigue seleccionado. Repetir el
envío con la misma clave y contenido devuelve la corrida original. Enviar
contenido distinto con esa clave devuelve HTTP 409.

El 21 de diciembre de 2026, en un entorno de staging local aislado,
pasaron 95 pruebas pgTAP. Una categoría inexistente revirtió todos los
tickets y su bitácora. Desde la pantalla web se importaron 205 tickets
sintéticos de un CSV con 206 filas. La pérdida simulada de la primera
respuesta y el reintento dejaron 205 tickets y una sola corrida visible,
con una fila en cuarentena.

### Orden de publicación

El [runbook de publicación](../docs/release-netlify-supabase.md) describe
cómo separar la integración en Git de las publicaciones en Netlify y Supabase.

1. Pausar las importaciones y esperar a que terminen las que estén en curso.
2. Aplicar primero la migración `20261221154839_import_historical_tickets_atomically.sql`.
3. Publicar la web nueva. Recargar la pantalla de importación y comprobar
   que una corrida de prueba muestra el total importado y su entrada en
   la bitácora.

El ensayo de actualización aplicó la migración pendiente con
`supabase migration up --local` sobre el esquema anterior, con una bitácora
ya poblada. Durante el cambio, la web anterior recibió HTTP 403 al intentar
importar y dejó cero filas nuevas. La web actualizada importó dos tickets
en una sola corrida y mostró también la entrada histórica.

Si la web nueva se publica primero, PostgREST responde con `PGRST202`.
La pantalla conserva el CSV y permite reintentar cuando la RPC esté
disponible. Volver únicamente a la web anterior vuelve a bloquear la
importación mientras la migración siga aplicada.
