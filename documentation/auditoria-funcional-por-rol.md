# Auditoría funcional por rol

Auditoría iniciada en `067388a` y revisada sobre `0fd3351` con los cambios funcionales. Las historias resumen el objetivo de cada actor según los [requisitos](documento-requisitos.md). La prioridad indica impacto operativo de la brecha y es independiente de Must, Should o Could. Las pruebas cubren escenarios concretos. Una ruta presente en código por sí sola no demuestra cumplimiento.

## Cambios aplicados por impacto

- **P1, información operativa y asignación.** Se eliminó la tendencia inventada y se separó la falta de datos de un resultado cero. Volver al tablero recupera la pantalla original y conserva el rango. Cada suscripción nueva usa un canal distinto para evitar reutilizarlo durante la baja asíncrona. La asignación de un técnico solo comunica éxito si el servidor devuelve la fila y la dependencia esperadas.
- **P2, ejecución diaria.** Se corrigieron búsqueda numérica, progreso SLA, asociación de filtros al catálogo, resultados tardíos, cálculo semanal y avisos por exportación parcial. La gestión de equipos recorre todas las páginas y el administrador general tiene accesos móviles. La campana distingue un fallo de una bandeja vacía.
- **P3, verificabilidad.** Se corrigió el recuento de prioridades, se identifican los botones de navegación y el rango activo, y el guion local incorpora jefe y administrador.

- **RF-16/21/23/24.** Las migraciones de [Realtime](../supabase/migrations/20261230050000_scope_ticket_realtime.sql) y [permisos](../supabase/migrations/20261230050100_scope_alerts_notifications.sql) corrigen las dos brechas de acceso detectadas inicialmente. El [recorrido entre sesiones](../apps/web/e2e/realtime-scope.spec.ts) comprueba la separación entre dos dependencias y el marcado de notificaciones.

### Dependencias y catálogo

La [migración de ámbitos](../supabase/migrations/20270101004227_scope_category_domains.sql) vincula cada dominio a una dependencia. El vínculo sobrevive a cambios de nombre. EAPSA conserva el dominio general. Una dependencia nueva queda sin vínculo hasta que el servidor lo asigne. El catálogo sigue disponible para crear tickets. Los permisos de edición se comprueban en PostgreSQL, incluso cuando la sesión conserva una pantalla anterior.

| Rol | Resultado de la revisión |
|---|---|
| Solicitante | RF-06/22. La sugerencia no rellena una dependencia ausente por un ID del seed. |
| Técnico | Conserva lectura del catálogo. Sin permisos para modificar categorías. |
| Jefe | RF-17. Los filtros resuelven el mismo vínculo que el alta. Conserva lectura sin edición. |
| Administrador asignado | RF-30/32. Consulta todas las dependencias. Gestiona categorías solo en el dominio de su mesa activa. Si no está vinculada, la pantalla indica el problema y permite reintentar. |
| Administrador general | RF-29/32. Mantiene altas, cambios y desactivaciones en dependencias y categorías. La vinculación de dominios queda reservada al servidor. |

### Contraseñas comunes y supervisión

- **RF-01, RF-03 y RF-27.12.** Quien establece una contraseña recibe el motivo del rechazo antes de consultar filtraciones. Se comparan claves completas con NFKC y minúsculas, incluidos los espacios, según el criterio de comparación de [NIST §3.1.1.2](https://pages.nist.gov/800-63-4/sp800-63b.html). El corte de 10.000 es un requisito del producto. Se usa el orden de `passwords-common` de `@zxcvbn-ts/language-common` 4.2.0 y se conservan cuatro exclusiones históricas adicionales. La comprobación local incrementa el tamaño del cliente y evita depender de la red para detectar claves comunes. La validación completa sigue requiriendo HIBP. El inicio de sesión de cuentas existentes se conserva.
- **Cobertura del servidor.** Las funciones de alta, edición y validación explícita usan la misma regla. Al actualizar el paquete hay que comprobar la versión en Deno, el [aviso de distribución](../apps/web/public/password-dictionary-notices.txt) y las [pruebas de paridad](../shared/src/password.test.ts). En recuperación y cambio personal la aplicación valida antes de llamar a Auth. Un cliente que invoque Auth directamente queda fuera de esta garantía. El [hook de alta](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) no recibe la contraseña en claro.
- **RF-05, RF-13 y RF-14.** El jefe necesita pasar de indicadores agregados a un caso concreto. La [bandeja](../shared/src/app/features/jefe/SupervisionScreen.tsx) muestra responsable, prioridad, estado y vencimiento. Un jefe con mesa fija supervisa solo esa mesa, incluso si creó solicitudes en otras. Un jefe sin mesa puede filtrar las dependencias que RLS le permite leer. Las operaciones individuales pasan por el detalle y las reglas de transición y reasignación existentes. Esto evita conceder permisos adicionales o aplicar cambios masivos por error, a cambio de abrir cada caso para intervenir.

## Decisiones ordenadas por impacto

| Prioridad | Brecha y consecuencia | Alternativas y recomendación | Cómo cerrar |
|---|---|---|---|
| P2 | RF-10/13. La cancelación del solicitante cierra sin solución técnica, mientras el criterio general exige solución al cerrar. | Recomiendo documentar la excepción que ya aplica el servidor. Un estado cancelado independiente mejora métricas, pero requiere migración y revisar SLA e histórico. | Acordar si cancelaciones cuentan en tiempo medio y medirlas por separado en una muestra. |
| P2 | RF-18.5/6. El PDF web pagina texto. El PNG intenta capturar gráficas y puede usar tabla. | Conservar PDF tabular por legibilidad y añadir una opción gráfica si se necesita fidelidad visual. Sustituirlo por captura única reduce opciones y pierde texto seleccionable. | Validar contenido y filtros con varias páginas, captura fallida y móvil. |
| P2 | RF-19/26. Una ventana de 30 días difiere del mes calendario. Importar históricos tampoco prueba que alimenten el entrenamiento. | Para turnos, mantener ventana móvil y etiquetarla. Para cierres, agregar por calendario y zona horaria. Recomiendo promover solo históricos validados a un conjunto versionado, aunque añade revisión. | Comparar fin de mes y cobertura por mesa. Trazar una fila de prueba desde importación hasta conjunto de entrenamiento. |
| P3 | RF-02/27.5. Hay feedback en línea y la tabla espera la confirmación de persistencia. | Mantener mensajes en contexto y confirmación del servidor reduce interrupciones y falsos éxitos. Modales universales y cambios optimistas exigen restaurar estado ante fallo. | Precisar qué acciones requieren modal y probar rechazo de escritura con filtros activos. |

## Matriz de evidencia

**Código** indica inspección. **Web** identifica un recorrido Playwright con usuarios sintéticos. **SQL** indica cobertura relacionada en [pgTAP](../supabase/tests). **Unidad** incluye pruebas con dobles. Las rutas cortas se refieren a [shared/src](../shared/src), [lógica de aplicación](../shared/src/app/logic) o [migraciones](../supabase/migrations).

### Todos los roles

Quiero entrar con mi identidad, saber si una acción se guardó y recuperar el acceso sin perder el aislamiento entre roles.

| RF | Evidencia y resultado | Alcance |
|---|---|---|
| RF-01 | [AuthContext](../apps/web/src/context/AuthContext.tsx), resolve-login y password.ts. Acceso por correo, resolución por cédula y comprobación de actividad. | Web con correo. Validación de claves nuevas cubierta por unidad y Deno. |
| RF-02 | useTicketDetail y useDashboard. Hay confirmaciones y errores en línea. Se añadieron avisos de fallo y de recorte. | Código y web. P3. |
| RF-03 | ChangePasswordScreen y UpdatePasswordScreen usan validación compartida. | Código y unidad. Falta entrega real del correo y retorno por enlace. |
| RF-04 | supabase.ts y almacenamiento móvil. Sesión persistente y salida. | Web con cambio de actor. Falta reinicio físico. |
| RF-05 | [Permisos](../shared/src/permissions.ts), RootNavigator y endurecimiento de perfiles. | Web por rol y SQL de tablero. Supervisión por dependencia con RLS. |

### Solicitante

Quiero abrir una solicitud una sola vez, encontrarla por su número, seguir su avance y corregirla dentro de los estados permitidos.

| RF | Evidencia y resultado | Alcance |
|---|---|---|
| RF-06 | [Creación](../shared/src/app/data/create-ticket.ts), useCreateTicket y create_ticket_once. Reintentos con clave de idempotencia. | Web y SQL. |
| RF-07 | El flujo de creación gestiona adjuntos y errores de subida. | Código. Falta recorrido con almacenamiento y descarga reales. |
| RF-08 | tickets.ts permite buscar también el número mostrado con # y ceros iniciales. | Unidad y web de seguimiento. |
| RF-09 | historial.ts y useTicketDetail recuperan historia y comentarios. | Web de reapertura y SQL. |
| RF-10 | Edición propia abierta sin técnico. Cancelación abierta incluso con técnico. | Código de edición, web de cancelación y reapertura. P2. |
| RF-22 | useCreateTicket permite conservar selección manual. ticket_ai_validation valida el registro de IA. | Web con BETO simulado y SQL. Sin medir precisión. |
| RF-23 | [Campana](../shared/src/ui/notificaciones/NotificationBell.tsx), notificaciones.ts y send-push. La campana ahora distingue error de lista vacía y ofrece reintento. | Web con jefe y aislamiento entre cuentas. Falta dispositivo y entrega push. |

### Técnico

Quiero atender primero lo urgente, ver cuánto plazo queda, derivar al responsable correcto y dejar evidencia de la solución.

| RF | Evidencia y resultado | Alcance |
|---|---|---|
| RF-11 | fecha_resolucion_reapertura y TicketDetailParts. Se muestra el porcentaje de SLA en curso con el cálculo compartido. | Web de cierre y reapertura, unidad y SQL. |
| RF-12 | tickets.ts ordena por peso descendente, antigüedad e ID. Ahora exige identidad para consultar asignados y entiende el número visible. | Unidad y web a 390 y 1440 px. |
| RF-13 | canTransition y validación del servidor. El cierre técnico exige solución. | Web y SQL. Excepción P2. |
| RF-14 | reassign_ticket valida destino y técnico en enforce_ticket_reassignment. | Código y SQL de flujo. Sin recorrido web de reasignación en esta tanda. |
| RF-15 | useTicketDetail y políticas de comentarios internos. El permiso de lectura se trata aparte de la visibilidad de filas. | Código y SQL. Falta contrastar todas las combinaciones en interfaz. |

### Jefe

Quiero comparar carga y vencimientos con filtros reproducibles, detectar anomalías y compartir un reporte cuyo alcance conozca.

| RF | Evidencia y resultado | Alcance |
|---|---|---|
| RF-05/13/14 | Supervisión en web y móvil con filtros y detalle individual. | [Web](../apps/web/e2e/realtime-scope.spec.ts) con dos mesas, actualización desde otra sesión, reasignación a la cola, regreso al filtro y selección de dependencia por el jefe general. |
| RF-16 | [useDashboard](../shared/src/app/logic/useDashboard.ts) y KpiRow. Retirada la tendencia fija de +12 %. Error con reintento, sin ceros ficticios y con alertas aisladas. | Web, unidad y SQL. Regreso desde solicitud y alertas con 7 días seleccionados. Realtime verificado entre sesiones. |
| RF-17 | dashboard-repository y FilterBar combinan seis filtros. Las categorías usan el dominio de la mesa. Se descartan respuestas tardías. | Unidad de IDs distintos y cambios rápidos. |
| RF-18 | useDashboard y exportTable. Al superar 2000 registros se anuncia recorte. Las exportaciones administrativas también informan de límites de consulta o formato. | Unidad y web. PDF gráfico P2. |
| RF-19 | dashboard.ts ajusta el promedio semanal alternativo al intervalo consultado. dashboard_picos_resumen y forecast_picos.py cubren horizontes diferentes. | Unidad y código. Calendario P2. |
| RF-20 | getPatronesCategoria compara periodos mediante categorías del catálogo. | Código. No mide calidad predictiva. |
| RF-21 | generar_alertas_ia incluye estancamiento, anomalías y deduplicación de vencimientos. | Código. Lectura verificada. Ejecución programada pendiente. |
| RF-24 | AlertasIAScreen y el tablero distinguen fallo de ausencia de alertas. | Web de navegación y fallo. Permisos cubiertos por SQL. |

### Administrador

Quiero mantener usuarios, técnicos y catálogos sin perder el filtro de trabajo, y confirmar que los cambios llegan a la dependencia correcta.

| RF | Evidencia y resultado | Alcance |
|---|---|---|
| RF-25 | useAdminMesas y useAdminCategorias descartan páginas obsoletas al filtrar o modificar. | Código y pruebas de repositorios. |
| RF-26 | AdminImportScreen e import-historico normalizan CSV. historical_import prueba la RPC. | SQL y unidad. Integración ML pendiente P2. |
| RF-27 | useAdminUsuarios solicita 20 filas, conserva filtros al cambiar estado y evita respuestas obsoletas. admin.ts desempata por ID. | Web de listado y unidad de desactivación. Alta y edición cubiertas por unidad. P3. |
| RF-28 | admin.ts, admin-create-user y admin-update-user gestionan rol y mesa. Se releen los campos actualizados. | Código. La provisión de cuentas E2E no prueba las funciones Edge. |
| RF-29 | mesas.ts y AdminMesasScreen gestionan dependencias. Se añadieron accesos móviles del administrador general a pantallas registradas. | Código y exportación móvil. Falta prueba táctil. |
| RF-30 | AdminNavigator distingue administrador general y de mesa. Este último navega a tickets de su dependencia. | Web de administrador de otra mesa. Consulta global verificada sin controles de edición. |
| RF-31 | MesaEquipoModal recorre páginas, supera los antiguos límites de 8 y 100 candidatos y verifica la fila escrita en mesas.ts. | Unidad con 101 candidatos y actualización de cero filas. |
| RF-32 | useAdminCategorias y categorias.ts permiten gestionar el catálogo. La edición se limita por dominio. | [SQL por rol](../supabase/tests/category_scope.test.sql) y web. |

## Reproducción y límites

Seguir [operaciones](operaciones.md) en una instancia desechable. Consultar [pruebas por rol](../shared/src/role-workflows.test.ts), [equipo](../shared/src/mesa-equipo.test.ts), [tickets](../apps/web/e2e/local-ticket-workflow.spec.ts), [tablero](../apps/web/e2e/dashboard.spec.ts) y [administración](../apps/web/e2e/admin-usuarios.spec.ts). Se prueban un administrador de EAPSA y otro general en local. El navegador comprueba la descarga y la cabecera del CSV administrativo y el aviso del CSV del jefe. Una prueba intercepta las lecturas de alertas y notificaciones para repetir el fallo de forma determinista. Los 403 originales se observaron antes de esa interceptación.

Aplicar la migración del catálogo antes de publicar la web. La compilación de iOS y Android no acredita el comportamiento en dispositivos. Los estados históricos del documento de requisitos quedan sujetos a esta evidencia.

### Resultado de la corrida local

| Comprobación | Resultado |
|---|---|
| `pnpm typecheck`, `pnpm lint` | Sin errores ni advertencias. |
| `pnpm test` | 472 aprobadas y una omitida sin configuración. La omitida, realtime-smoke, pasó por separado con la instancia local. Se corrigió una llamada recursiva al cerrar el canal en la prueba. |
| `pnpm exec supabase test db` | 110 pruebas. |
| `pnpm exec tsx scripts/run-web-e2e-local.ts` | 19 recorridos en Chrome con cuentas sintéticas. |
| `python3 -B -m unittest discover -s ml/tests -v` | Dos pruebas aprobadas. |
| `pnpm --filter @helpdesk/shared build`, `pnpm --filter web build`, `pnpm --filter mobile exec expo export --platform ios --platform android` | Compilación y exportaciones completadas en directorios temporales. |

Una suscripción de control alcanzó `SUBSCRIBED`. Para comprobar por separado la configuración en una base de pruebas migrada, estas consultas leen únicamente metadatos.

```sql
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public';

select relname, relrowsecurity,
       has_table_privilege('authenticated', oid, 'SELECT') as lectura,
       has_table_privilege('authenticated', oid, 'UPDATE') as cambio
from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('alertas_ia', 'notificaciones', 'tickets');
```
