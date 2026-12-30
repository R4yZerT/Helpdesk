# Documento de Requisitos — Sistema de Mesa de Ayuda (HelpDesk)

> **Etapa 1 del SLC:** Análisis y Definición de Requisitos.
> Aplicación móvil de mesa de ayuda con modelos predictivos de IA. Usuarios **solo internos** (funcionarios de la empresa (usuarios internos)).

---

## 1. Visión y alcance

Sistema móvil de mesa de ayuda municipal que permite a los usuarios crear y dar seguimiento a solicitudes de soporte, a los técnicos gestionar su bandeja de trabajo y al jefe supervisar la operación en tiempo real, apoyado por modelos de IA que predicen picos de carga, detectan patrones por categoría y alertan anomalías.

**Datos para IA:** provienen de la propia aplicación y de fuentes externas.

**Alcance de la versión 1:** usuario, técnico, jefe y administrador con las funciones descritas en los requisitos funcionales (RF). La implementación utiliza Expo, React Native, React Native Web y Supabase. Las vistas y los flujos comunes se comparten en `shared/`. Consulta la [arquitectura](arquitectura.md).

---

## 2. Stakeholders y roles

| Rol | Descripción |
|---|---|
| **Usuario** | Crea y da seguimiento a sus solicitudes (funcionario solicitante), recibe notificaciones de cambios de estado. |
| **Técnico** | Gestiona la bandeja de tickets asignados, cambia estados, resuelve solicitudes y comenta. |
| **Jefe** | Supervisa la operación en tiempo real mediante dashboard con filtros y recibe alertas del sistema de IA. |
| **Administrador** | Crea usuarios, asigna roles y mesas, gestiona las mesas y el catálogo de categorías. Gestiona tickets de su dependencia según los permisos del servidor y puede recibir notificaciones de alertas. |

---

## 3. Requisitos funcionales

### Módulo 1 — Autenticación y seguridad

| ID | Requisito | Prio |
|---|---|---|
| RF-01 | Inicio de sesión del usuario con correo corporativo + contraseña siguiendo NIST SP 800-63B (mín. 8 chars, sin composición forzada, check contra listas de contraseñas comprometidas) | M |
| RF-02 | Modales de confirmación/error tras cada creación o modificación | M |
| RF-03 | Cambio y recuperación de contraseña con validación de la política segura en el front | M |
| RF-04 | Sesión persistente con token (JWT) y cierre de sesión | M |
| RF-05 | Control de acceso por rol: **usuario**, **técnico**, **jefe**, **administrador** | M |

### Módulo 2 — Gestión de tickets

| ID | Requisito | Prio |
|---|---|---|
| RF-06 | Crear solicitud de mesa de ayuda (categoría, asunto, descripción, prioridad, dependencia). Los reintentos con la misma clave del solicitante y los mismos datos de la solicitud devuelven el ticket original. | M |
| RF-07 | Adjuntar imágenes/documentos a la solicitud | S |
| RF-08 | Listado de "mis solicitudes" con estado, filtros y búsqueda | M |
| RF-09 | Ver detalle de una solicitud con historial de estados y comentarios | M |
| RF-10 | Editar una solicitud propia abierta sin técnico asignado. Cancelar una solicitud propia mientras siga **abierta**, incluso si ya tiene técnico. La cancelación registra el historial y conserva la mesa y el técnico. El ticket cancelado queda sin fecha de resolución. | S |
| RF-11 | Registro de **fecha/hora de resolución** y solución aplicada (dato clave para IA) | M |

### Módulo 3 — Flujo de trabajo del técnico

| ID | Requisito | Prio |
|---|---|---|
| RF-12 | Bandeja de tickets asignados al técnico con orden por prioridad/antigüedad | M |
| RF-13 | Transiciones de estado con FSM validada (ver §9: matriz permitida, solución obligatoria, historial) | M |
| RF-14 | Reasignar un ticket a otro técnico o mesa. Cuando se elige un técnico, debe tener rol técnico, estar activo y pertenecer a la mesa destino. Si se omite el técnico, el ticket queda en la cola de destino sin asignar. | M |
| RF-15 | Comentarios en el detalle con visibilidad interna según rol y políticas de acceso | M |

### Módulo 4 — Dashboard del jefe (tiempo real)

| ID | Requisito | Prio |
|---|---|---|
| RF-16 | Dashboard en tiempo real: volumen, estado, prioridad, tiempos de resolución | M |
| RF-17 | Filtros combinables por dependencia, técnico, categoría, prioridad, estado y rango de fechas | M |
| RF-18 | Exportación de reportes (PDF/CSV) del dashboard filtrado | S |

### Módulo 5 — IA predictiva

| ID | Requisito | Prio |
|---|---|---|
| RF-19 | Predecir picos de carga por hora/día/mes por mesa y dependencia | S |
| RF-20 | Detectar patrones de demanda por categoría normalizada (usa la tabla maestra `ticket_categories`) | S |
| RF-21 | Alertar anomalías: picos inusuales y tickets estancados (sin resolver > X días) | S |
| RF-22 | Sugerencia automática de categoría/prioridad al crear ticket (modelo supervisado). Estado cierre: BETO-primero con fallback a reglas (`shared/src/ia.ts predecirCategoria`, fuente visible en UI web+móvil) + telemetría de la sugerencia disponible para el texto enviado al confirmar la primera alta (véase [persistencia y reintentos](../supabase/README.md#persistencia-transaccional-de-sugerencias-ia-rf-22)), con una sola fila por ticket en `ticket_ia_feedback` (fuente/confianza/sugerido) con validación del técnico asignado y activo (`IaValidationCard`: confirma una sugerencia coincidente o reclasifica dentro de la misma transacción; `dataset_entrenamiento_ia` + `ml/src/export_dataset_validado.py` solo con validados). Resta desplegar `ml/src/serve.py` + `EXPO_PUBLIC_BETO_URL`; sin eso opera solo con reglas | C |

### Módulo 6 — Notificaciones y catálogos

| ID | Requisito | Prio |
|---|---|---|
| RF-23 | Notificaciones push al usuario ante cambios de estado. Alcance decidido Fase 3: **móvil (Expo push remoto) + in-app realtime** en ambas plataformas; **web = solo in-app** (campana `NotificationBell` con `subscribeNotificaciones`, sin push remoto). Despliegue sender (prod): habilitar `pg_net` + `pg_cron`, definir `app.settings.functions_url` y `app.settings.service_role_key`, verificar job `send_push_cada_5min` (`*/5 * * * *`); sin eso, el Edge `send-push` no se dispara y solo funciona el in-app. Runbook: `documentation/runbook-push.md` | S |
| RF-24 | Alertas del sistema de IA dirigidas al jefe | S |
| RF-25 | Administración de catálogos: categorías, dependencias, técnicos | S |
| RF-26 | Importación del histórico CSV normalizado (latin-1 → UTF-8, NFD) como datos de entrenamiento | M |

### Módulo 7 — Administración (rol administrador)

| ID | Requisito | Prio |
|---|---|---|
| RF-27 | Crear, editar y desactivar usuarios del sistema (usuarios solicitantes, técnicos, jefes) | M |
| RF-28 | Asignar y reasignar a cada usuario su rol y su mesa | M |
| RF-29 | Crear y gestionar las **mesas** (dependencias: TIC, Comunicaciones, Infraestructura Física, EAPSA, etc.) | M |
| RF-30 | Ver **todas** las mesas y su configuración, independientemente de su cargo | M |
| RF-31 | Asignar técnicos a mesas (cada dependencia atiende lo suyo; no hay respaldos entre áreas por realidad operativa — `mesa_respaldos` eliminado en `20260918000000`) | S |
| RF-32 | Gestionar el catálogo de categorías normalizadas (`ticket_categories`) | S |

**Totales: 32 RF** (20 Must, 11 Should, 1 Could).

Los estados de las tablas detalladas son declaraciones del documento original. Consulta la [verificación por rol](auditoria-funcional-por-rol.md) para distinguir evidencia, discrepancias y pruebas pendientes.

---

## 4. Modelo de datos (inicial)

### Tabla maestra: categorías normalizadas

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | serial PK | Identificador |
| `dominio` | text | `tic`, `comunicaciones`, `infraestructura`, `general` |
| `subcategoria` | text | Subcategoría normalizada |
| `orden` | int | Orden de presentación |
| `activa` | boolean | Habilita/deshabilita la categoría |
| `creado_en` | timestamptz | Marca temporal de creación |

`unique (dominio, subcategoria)`.

### Catálogo de subcategorías por dominio

**TIC (tic):**
1. Gestión de usuarios
2. Permisos y accesos
3. Contraseñas y seguridad
4. Correo electrónico
5. Conectividad y redes
6. Equipos y hardware
7. Impresoras y escáneres
8. Software y aplicaciones
9. Datos y respaldos
10. Soporte y aplicaciones institucionales

**Comunicaciones (comunicaciones):**
1. Piezas gráficas y diseño
2. Audiovisual
3. Web y publicaciones
4. Eventos y branding

**Infraestructura (infraestructura):**
1. Eléctrica
2. Hidrosanitaria
3. Carpintería y mobiliario
4. Obra civil y mantenimiento locativo

**General (general):**
1. Sin clasificar / Otros

### Mapeo de tipos de ticket históricos → categorías

**Dominio TIC:**
- **Gestión de usuarios:** Creación de usuario; Creación de usuarios; Creación / Activación de usuarios; Activación de usuario; Habilitación de usuario; Desbloqueo de usuario; Deshabilitación de usuario; Eliminación de usuario
- **Permisos y accesos:** Permisos de acceso; Solicitud de permisos de acceso; Permiso de acceso a sitio web
- **Contraseñas y seguridad:** Cambio de contraseña; Verificar correo sospechoso; Seguridad de Sophos E-mail; Reporte de Virus
- **Correo electrónico:** Configuración de Outlook
- **Conectividad y redes:** Sin Internet; Sin servicio de Internet; Internet Lento; Conexión a WIFI; Instalación de WIFI; Falla de punto de red; Cable de red; Instalación puntos de red; Instalación punto de red nuevo; Telefonía IP; Teléfono no funciona; Reconfiguración de VPN; Creación de VPN
- **Equipos y hardware:** Equipo no prende; No enciende; Sistema lento; Formatear equipo; Mantenimiento; Mantenimiento preventivo; Mover equipo de puesto de trabajo; Traslado de equipos; Baja de equipos; Salida de equipos; Instalación de periféricos; Otros equipos de oficina
- **Impresoras y escáneres:** No imprime; Atasco de papel; Cambio de tonner; Muestra error (impresora)
- **Software y aplicaciones:** Instalación de software; Reinstalación de software; Instalación del sistema; Desinstalación de software; Actualización de software; Actualización de módulos; Configuración; Configuración de Software; Mantenimiento de software; Análisis de errores; Error de acceso al sistema; Mejora/Modificación al sistema; Solicitud de nuevos requerimientos
- **Datos y respaldos:** Backup y respaldo de información; Copias de bases de datos
- **Soporte y aplicaciones institucionales:** Soporte; Soporte / Capacitación; Creación de carpetas; Creación de espacios de información; Actualización de información; Actualzación de información; Solicitud de información / Reporte; Acompañamiento para rendición de informes; Consultas de información

**Dominio Comunicaciones:**
- **Piezas gráficas y diseño:** Pieza Gráfica invitación/historia/efeméride; Diseño de impresos gran formato; Diseño de presentaciones PPT; Fondo de pantalla; Placas/reconocimientos/certificados; Carrusel; Carrusel texto y video
- **Audiovisual:** Acompañamiento / Cubrimiento; Reel; Edición foto/video/pieza editorial; Video Campaña; Tomas Dron; Presentador / Animador
- **Web y publicaciones:** Solicitud de publicación
- **Eventos y branding:** Branding y eventos faldón/Roll up/backing virtual/habladores; Préstamo bandera/atril/roll up/dummie/himnos; Souvenirs; Apoyo logístico con personal; Préstamo de volqueta; Préstamo de herramientas o equipos

**Dominio Infraestructura:**
- **Eléctrica:** Reparación o cambio de luminarias; Reparación de redes eléctricas; Reparación o instalación de tomas
- **Hidrosanitaria:** Fugas de agua en baños; Reparación de Greca; Griferías en mal estado; Reparación o limpieza de canoas; Daños en redes de acueducto; Llaves de pocetas dañadas; Lavamanos o pocetas obstruidos; Baños obstruidos; Reparación o limpieza de bajantes; MH (Man Hole) obstruidos; Limpieza de cunetas
- **Carpintería y mobiliario:** Sillas; Mesas; Archivadores; Estanterías; Reparación de mesas o escritorios de madera; Reparación e instalación de chapas; Chapas para escritorios/puertas de madera; Instalación de puertas de madera/metálicas; Reparación de ventanería/ventanas; Traslado de mobiliario
- **Obra civil y mantenimiento:** Pintura; Reparación de goteras; Humedad; Soldadura; Cerramiento temporal; Vaciados de pisos en concreto; Mantenimiento de adoquines o franja táctil; Pasamanos; Rejas; Huecos en la vía; Instalación de muros en drywall; Instalación de enchapes en pisos y muros; Muros o divisiones en ladrillo; Instalación/reubicación de divisiones modulares

**Dominio General:**
- **Sin clasificar / Otros:** N/A; Traslado e instalación de carpa

> **Nota de calidad:** el histórico `tickets_2026-08-04_19-36-29.csv` (7083 tickets) está en **latin-1 con doble codificación**. Al cargarlo aplicar normalización NFD (U+0300-U+036f: quitar marcas de combinación) y el diccionario debe vivir como tabla maestra `ticket_categories`, no como free-text.

---

## 5. Datos de referencia del histórico (para entrenamiento IA)

- **Estados:** Solucionado 59.9%, Cerrado 33.3%, Abierto 5.4%, En Proceso 0.6%, Devuelto 0.5%, Programado 0.3%.
- **Prioridades:** Media 60.6% · Alta 24.0% · Crítica 11.3% · Baja 4.1%.
- **Dependencias/mesas:** Oficina TIC 50.4%, Comunicaciones 37.2%, Infraestructura Física 7.9%, EAPSA 1.9%, Servicios Administrativos 1.7%, otros.
- **Pico de volumen:** 08:00-13:00 (hora 11 máx. 1057 tickets).
- **Estacionalidad:** diciembre bajo (385), febrero pico (932).
- **Campo faltante en histórico:** fecha/hora de resolución (a capturar en el nuevo sistema).

---

## 6. Extensiones de administración — Usuarios (implementado 2026-09)

> Refinamientos de RF-27/RF-28 surgidos de validación de UX con volumen alto de usuarios. Se mantienen 32 RF base; estas extensiones documentan el comportamiento esperado ya implementado.

### RF-05 / RF-27 / RF-28 — Autorización de perfiles

- El perfil de un alta ordinaria comienza con rol `usuario`. En un alta administrativa, la función Edge verifica que quien solicita el alta sea un administrador activo. Luego usa la API administrativa de Auth para suministrar el rol y la cédula.
- El rol efectivo se consulta en `public.profiles`. Todas las cuentas empiezan con rol `usuario`. En el alta administrativa, la función Edge guarda el rol solicitado, la cédula y la mesa en el perfil antes de confirmar la cuenta en Auth. Véase la [validación HTTP local](../supabase/README.md#validación-http-local-de-perfiles).
- Un usuario activo puede modificar su nombre, correo del perfil, teléfono y avatar. El cambio de correo en Auth mantiene su propio flujo de confirmación.
- La gestión de roles, mesas, cédulas y estados de cuentas se reserva a administradores activos y operaciones de servidor autorizadas.

### RF-27.1 — Listado de usuarios en formato tabla

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-27.1 | La vista **Usuarios** del administrador debe presentarse como **tabla** (no tarjetas) para optimizar densidad y escaneo con grandes volúmenes | M | Implementado |
| RF-27.2 | Columnas: **Usuario** (avatar iniciales + nombre + dependencia secundaria), **Correo**, **Rol** (pill), **Dependencia** (mesa), **Estado** (Activo/Inactivo), **Acciones** | M | Implementado |
| RF-27.3 | Paginación servidor (pageSize 20), infinite scroll + pull-to-refresh, filtros combinables (búsqueda nombre, rol, dependencia, estado) y contador de resultados | M | Implementado |

### RF-27.4 — Acciones rápidas por fila

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-27.4 | Cada fila expone **botones de icono pequeño** (28×28) para acciones rápidas sin abrir menú contextual | M | Implementado |
| RF-27.5 | **Cambiar estado** (activar/desactivar) con icono ●/◯ y confirmación optimista; toggle inverso inmediato en tabla | M | Implementado |
| RF-27.6 | **Editar** con icono lápiz ✎ que abre la interfaz de edición dedicada | M | Implementado |

### RF-27.7 — Interfaz de edición de usuario

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-27.7 | La interfaz de edición permite modificar: **correo electrónico**, **rol** (usuario/tecnico/jefe/administrador), **estado** (activo/inactivo), **nombre completo**, **Dependencia** (selector de mesas) | M | Implementado |
| RF-27.8 | Validaciones: nombre 3–80, email RFC, rol ∈ ROLES, mesaId entero >0 o null | M | Implementado |
| RF-27.9 | Al guardar, solo se envían campos modificados (patch) vía `updateUser` + Edge Function `admin-update-user` (fallback `auth.admin.updateUserById` con service_role) | M | Implementado |

### RF-27.10 — Cambio de contraseña desde edición

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-27.10 | En la parte inferior de la UI de edición existe la opción **"Cambiar contraseña"** deshabilitada por defecto | M | Implementado |
| RF-27.11 | Al activarla se habilitan dos campos: **Nueva contraseña** y **Repetir contraseña** | M | Implementado |
| RF-27.12 | Aplica los **requisitos mínimos definidos para la contraseña** (NIST SP 800-63B §5.1.1.2 + OWASP ASVS 2.1): 8–64 chars (NFKC), sin truncar, sin composición forzada, no común (Top 10k), sin secuencias/repeticiones 4+, no contener email/nombre/rol, estimación fuerza ≥ aceptable; feedback en vivo con `validatePasswordSync` | M | Implementado |
| RF-27.13 | Se exige coincidencia exacta entre ambos campos; error "Las contraseñas no coinciden" si difieren | M | Implementado |
| RF-27.14 | El cambio se persiste vía `admin-update-user` (service_role) y no expone la contraseña en logs | M | Implementado |

---

## 7. Extensiones Dashboard — Exportación (implementado 2026-09)

> Refinamientos de RF-18 surgidos de validar export con filtros combinables (RF-17). CSV respeta los 6 filtros, PDF/PNG usan snapshot del dashboard.

### RF-18.1 — Exportación CSV filtrada

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-18.1 | El dashboard debe permitir **Exportar CSV** con los **6 filtros combinables** aplicados (rango/dependencia/categoría/estado/prioridad/técnico) vía `fetchTicketsFiltrados` + `applyFilters` centralizado | S | Implementado |
| RF-18.2 | El CSV incluye **metadatos en comentarios `#`**: fecha generación, resumen de filtros legible (`formatFiltrosResumen`) y conteo de registros; header fijo `numero,asunto,estado,prioridad,mesa,categoria,creado,actualizado` con escape `""` y BOM UTF-8 | S | Implementado |
| RF-18.3 | Nombre de archivo `dashboard-YYYY-MM-DD.csv` vía `buildExportFilename`; `ticketsToRows` acepta tanto `Ticket` camelCase como filas crudas snake_case y resuelve `mesa_id → nombre` | S | Implementado |
| RF-18.4 | En web `downloadCsv` inicia la descarga. En iOS y Android [shareCsvNativo](../apps/mobile/src/lib/share-csv.ts) abre la hoja de compartir. Si el adaptador devuelve éxito, se informa el número de filas generadas. Si devuelve `false`, se avisa que la exportación no está disponible. | S | Implementado |

El contador como única salida móvil era provisional hasta integrar Sharing. El número de filas se refiere al CSV generado. Abrir la hoja de compartir no confirma la entrega a otra aplicación.

### RF-18.5 — Exportación gráfica PNG/PDF

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-18.5 | Botones **PNG gráficas** y **PDF gráficas** capturan `dashboard-export-root` con `html2canvas` (scale 2) y generan PNG (`canvas.toDataURL`) o PDF (`jsPDF` landscape/portrait) — solo en web | S | Implementado |
| RF-18.6 | `nativeID="dashboard-export-root"` presente en web y móvil para consistencia; en móvil PNG/PDF muestran mensaje “solo en web — usa CSV” | S | Implementado |
| RF-18.7 | Manejo de errores con `try/catch` + `alert/window.alert` y `FeedbackModal` (RF-02) para confirmación/error tras cada exportación | S | Implementado |
| RF-18.8 | Tests en `shared/src/export.test.ts` cubren `ticketsToRows`, `toCsv`, `buildExportFilename`, `formatFiltrosResumen` y `toCsvWithMeta` | S | Implementado |

---

## 8. Control de compromiso SLA (implementado 2026-09)

> Sistema de compromiso por prioridad: **crítica 60m, alta 4h, media 24h, baja 72h** (espejo `ticket_sla_config` / `shared/src/sla.ts`). Cada ticket calcula `sla_vence_en = creado_en + duración` vía trigger `trg_set_sla_vence_en` (backfill + índices).

### RF-11.1 — Cálculo y estado SLA

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-11.1 | Al crear ticket fijar `sla_vence_en`; helpers `getSlaVencimiento`, `getSlaMinutosRestantes`, `getSlaProgreso`, `formatSlaRestante` y `getSlaEstado` (vigente/por_vencer/vencido/cumplido/vencido_tarde) en `shared/src/sla.ts` | M | Implementado |
| RF-11.2 | `por_vencer` = queda ≤25% de duración (cap 60 min para SLA largos); `vencido` = `now() > vence`; cerrados distinguen `cumplido` vs `vencido_tarde` | M | Implementado |
| RF-11.3 | Función SQL `sla_estado` y `sla_interval` para queries/alertas; índices `sla_vence_en` y `estado+sla` | M | Implementado |

### RF-16.1 — KPIs y alertas por SLA

| ID | Requisito | Prio | Estado |
|---|---|---|---|
| RF-16.1 | `dashboard_kpis` redefine `sla_riesgo = vencidos + por_vencer` (no stub 0.06); retorna además `sla_vencidos`/`sla_por_vencer`; compat wrapper `dashboard_kpis_compat` | M | Implementado |
| RF-16.2 | `getKPIs` fallback web/móvil calcula riesgo con `sla_vence_en` y umbral `min(60, dur/4)` por prioridad; card SLA muestra `vencidos · por vencer` con deltaTone danger/warn/success | M | Implementado |
| RF-16.3 | Detalle de ticket muestra semáforo SLA (color/tone por estado), progreso % y `Vence … / 35 min restantes / Vencido hace…` usando `slaVenceEn ?? getSlaVencimiento` | M | Implementado |
| RF-16.4 | `generar_alertas_ia` extendida: bloque C inserta alerta `ticket_estancado` con mensaje `SLA vencido — Ticket #…` (dedup 12h) para tickets con `now() > vence` | S | Implementado |
| RF-16.5 | Tests `shared/src/sla.test.ts` cubren duraciones, vencimiento, estados vigente/por_vencer/vencido/cumplido/vencido_tarde, `formatSlaRestante` y `getSlaProgreso`; migración `20260911000000_sla_compromiso.sql` | M | Implementado |

---

## 9. Pulido RF-13 — Transiciones de estado con FSM (implementado 2026-09)

> El ciclo de vida del ticket es una **máquina de estados finita** validada en cliente (`shared/src/tickets.ts`: `ESTADOS_TRANSICION`, `canTransition`, `transitionTicket`) y reforzada por RLS en BD. Cada cambio queda registrado en `ticket_estados` (historial visible en el detalle, RF-09).

### RF-13.1 — Estados y matriz de transiciones permitidas

Estados: `abierto`, `en_proceso`, `programado`, `solucionado`, `devuelto`, `cerrado`. Desde `cerrado`, solo el solicitante del ticket puede pasar a `devuelto`.

| Desde \ Hacia | abierto | en_proceso | programado | solucionado | devuelto | cerrado |
|---|---|---|---|---|---|---|
| **abierto** | — | ✅ | ✅ | ❌ | ❌ | ✅ |
| **en_proceso** | ❌ | — | ✅ | ✅ | ✅ | ✅ |
| **programado** | ❌ | ✅ | — | ✅ | ❌ | ✅ |
| **solucionado** | ❌ | ❌ | ❌ | — | ✅ | ✅ |
| **devuelto** | ❌ | ✅ | ✅ | ❌ | — | ✅ |
| **cerrado** | ❌ | ❌ | ❌ | ❌ | ✅ Solo solicitante | — |

### RF-13.2 — Reglas de negocio

| ID | Regla | Prio | Estado |
|---|---|---|---|
| RF-13.2 | Toda transición fuera de la matriz se rechaza fail-fast con error `Transición no permitida: {origen} → {destino}` antes de tocar la BD | M | Implementado |
| RF-13.3 | `solucionado` y `cerrado` exigen **solución aplicada** de 5–5000 caracteres (dato clave para IA, RF-11); en el resto es opcional pero si se envía respeta los mismos límites | M | Implementado |
| RF-13.4 | Roles: **técnico** (sus asignados), **jefe** y **administrador** pueden transicionar; el solicitante puede confirmar un cierre o devolver una solución, cancelar mientras esté `abierto` (RF-10) y reabrir su propio ticket cerrado | M | Implementado |
| RF-13.5 | Cada transición puede llevar un **comentario** opcional; si su guardado falla, la transición **no** se revierte (no bloquea) | S | Implementado |
| RF-13.6 | PostgreSQL registra los cambios efectivos y autorizados de estado, técnico, mesa o categoría en la misma transacción. El autor proviene de la sesión que hizo el cambio. La API ofrece lectura del historial según el acceso al ticket (RF-09). | M | Implementado |

### RF-13.3 — Criterios de aceptación

1. Intentar `cerrado → en_proceso` (o cualquier ❌ de la matriz) devuelve error y el ticket conserva su estado.
2. Pasar a `solucionado` sin solución, o con menos de 5 caracteres, es rechazado con mensaje claro.
3. Pasar a `solucionado` con solución válida actualiza `estado` + `solucion_aplicada` y crea la entrada de historial.
4. La UI ofrece los estados permitidos y muestra la reapertura solo al solicitante del ticket.
5. Solo el solicitante puede reabrir su ticket. La base conserva la solución, la asignación y los demás datos previos. Registra el cambio en el historial, actualiza la marca de modificación y limpia la fecha de resolución.