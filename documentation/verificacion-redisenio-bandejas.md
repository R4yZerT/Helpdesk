# Verificación de Mis solicitudes y la bandeja técnica

Las dos bandejas usan los mismos componentes de búsqueda, filtros y filas. La vista compacta abre los filtros desde un botón. La vista amplia, a partir de 1024 px, los muestra junto al buscador y presenta los tickets en columnas. El total se muestra una vez. En la bandeja del técnico, la vista amplia incluye el plazo en una columna y la compacta lo muestra para tickets próximos a vencer o vencidos.

## Ensayo en staging

Se sirvió una exportación local de Expo Web conectada exclusivamente a Supabase de staging. Se crearon temporalmente una dependencia, dos cuentas y 22 tickets sintéticos para verificar la segunda página con datos reales. Las cuentas, los tickets y la dependencia de prueba se eliminaron al terminar.

| Rol | 390 × 844 | 1440 × 844 |
| --- | --- | --- |
| Solicitante | Lista y filtros plegados. | Columnas de ticket, dependencia y estado. |
| Técnico | Lista y plazo destacado para el ticket vencido. | Columnas de prioridad y plazo. |

En los cuatro recorridos de Chrome se comprobó la paginación, el total único, la conservación del foco al buscar, los filtros de estado y prioridad, la limpieza de filtros y búsqueda y la apertura del detalle. En ambos tamaños de la bandeja técnica también se marcó y canceló la selección en lote. El ensayo cubrió la selección y conservó los tickets sin ejecutar una operación masiva.

Pasaron TypeScript en shared, web y móvil y 446 pruebas de Vitest, con una omitida. Se exportaron iOS y Android con configuración de staging. El recorrido interactivo se realizó en navegador. El workflow web ejecuta además dos pruebas de búsqueda y filtros de la bandeja con Supabase local, a 390 y 1440 px.

## Regresión detectada por Playwright

La primera ejecución de GitHub pasó las pruebas de filtros y detectó que «Mis solicitudes» conservaba la lista anterior al volver del alta cuando Realtime estaba deshabilitado. Se restauró la recarga de la primera página al recuperar el foco. Los recorridos de creación, cancelación, cierre y reapertura se ejecutan con Realtime excluido, por lo que verifican la corrección sin depender de una notificación de la base de datos.
