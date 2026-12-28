# Verificación del detalle técnico

El estado actual aparece junto al asunto. Los detalles reúnen dependencia, categoría, prioridad, técnico y plazo. El historial conserva las transiciones registradas. La tarjeta de BETO muestra las diferencias de la sugerencia con la clasificación que figura en el resumen.

«Cambiar estado» presenta las transiciones disponibles y solicita la solución al resolver o cerrar. «Reasignar» permite escoger la dependencia y un técnico activo de esa dependencia, o dejar el ticket en su cola. En la vista amplia los detalles y las acciones quedan al lado de la conversación. En la compacta aparecen entre la descripción y las pestañas.

## Staging

Se sirvió una exportación de Expo Web conectada exclusivamente al Supabase remoto de staging. Se prepararon cuatro tickets, dos dependencias y cuatro cuentas sintéticas. Se comprobó en Chrome que el estado, la dependencia actual y el plazo tienen una única ubicación en ambos tamaños.

| Vista | Recorrido verificado |
| --- | --- |
| Compacta, 390 × 844 | Confirmación de una sugerencia coincidente. Inicio sin solución, rechazo de cierre sin solución y cierre con solución. Reasignación a un técnico activo de la dependencia destino. |
| Amplia, 1440 × 844 | Sugerencia de una dependencia distinta a la actual. Inicio y cierre con solución. Envío a la cola de la dependencia destino con técnico nulo. |

En ambos recorridos se verificaron el historial del cierre, el envío de un comentario, el estado vacío de archivos, la exclusión de técnicos inactivos o de otra dependencia y el regreso a una sola bandeja tras reasignar. Se comprobó en la base de staging el resultado de las asignaciones. Los datos temporales se eliminaron al terminar.

## Comprobaciones locales

Pasaron TypeScript en shared, web y móvil, 446 pruebas de Vitest con una omitida y los 11 recorridos de Playwright con Supabase local inicializado desde las migraciones de `main`. El recorrido crítico en Playwright cubre el inicio, cierre y reapertura del ticket. Se exportaron las aplicaciones iOS y Android con configuración de staging. Las pruebas interactivas se hicieron en Chrome.
