# Verificación del dashboard del jefe y del administrador

El tablero compartido reúne el total de tickets, abiertos, SLA en riesgo y resolución media. El total aparece una vez. Las gráficas por estado y prioridad muestran cantidades; la gráfica de ingresos agrega por día. Se retiraron el porcentaje fijo de comparación con ayer, las leyendas sin series y el panel de alertas duplicado. El jefe conserva el acceso a la pantalla de alertas.

Periodo y dependencia quedan visibles. Estado, prioridad, categoría y técnico están en «Más filtros». La exportación se concentra en un menú. El administrador abre el tablero desde su navegación habitual. Si tiene una dependencia asignada, la vista y las exportaciones usan esa dependencia fija. El tablero usa las consultas y los permisos existentes de Supabase.

## Ensayo en staging

Se sirvió una exportación de Expo Web conectada exclusivamente a Supabase de staging. Se prepararon cuatro tickets, dos dependencias y cuatro cuentas sintéticas. El escenario incluía tres tickets en la dependencia seleccionada y un ticket en la otra.

| Rol | 390 × 844 | 1440 × 844 | Alcance comprobado |
| --- | --- | --- | --- |
| Jefe | Pasó | Pasó | Selección de dependencia y exportación filtrada. |
| Administrador delegado | Pasó | Pasó | Dependencia fija y CSV limitado a ella. |
| Administrador general | Pasó | Pasó | Acceso desde el menú y selección de dependencia. |

En los seis recorridos de Chrome se comprobó un único total, la disposición de tarjetas y gráficas, la reducción de tres a dos tickets al elegir los últimos siete días y a uno al filtrar prioridad crítica. El filtro «Cerrado» produjo el estado vacío. Se revisaron el restablecimiento, la disponibilidad de los selectores de fecha personalizada, la apertura del análisis y el CSV. El archivo incluyó los tres tickets de la dependencia activa y excluyó el de la otra. Las cuentas, los tickets y las dependencias de prueba se eliminaron al terminar.

Pasaron TypeScript en shared, web y móvil, y 446 pruebas de Vitest con una omitida. Se exportaron iOS y Android con configuración de staging. Las pruebas interactivas se hicieron en Chrome.
