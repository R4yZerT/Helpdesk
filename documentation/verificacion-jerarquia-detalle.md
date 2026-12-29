# Revisión de jerarquía del detalle

## Referencia anterior

Se compiló el cliente Expo Web desde el main de partida y se capturaron ambas pantallas a 390 y 1440 px con un servicio sintético local. El sitio staging está protegido por SSO. No se usaron cuentas ni registros reales de staging en estas capturas.

- En 390 px, los datos y las acciones desplazan la conversación hacia abajo. Los nombres de las pestañas y sus áreas son poco destacados.
- En 1440 px, los controles de acción compiten con la descripción y las pestañas carecen de una superficie que las agrupe.
- El editor aparece separado de la lista de comentarios. La acción de enviar deshabilitada pierde legibilidad.
- Los archivos se identifican con etiquetas genéricas y la acción de apertura resulta poco visible.
- El resumen presenta etiquetas y valores en una misma línea con escasa separación visual.

## Cambios

Ambos roles comparten el resumen, la descripción y la disposición adaptable. El estado se muestra una sola vez en la cabecera. La dependencia y el SLA aparecen una sola vez en el resumen. La acción principal usa azul sólido, las secundarias un contorno y la cancelación un tratamiento de peligro. Los controles de acción muestran foco y deshabilitado.

La actividad agrupa conversación, adjuntos e historial. El editor permanece dentro de la conversación. Cada archivo muestra nombre, tipo, tamaño y acción de apertura. En pantallas amplias, la actividad ocupa la columna principal y las acciones y el resumen quedan al lado. En compacto se apilan sin desplazamiento horizontal.

## Evidencias y pruebas

Las capturas de 390 y 1440 px de ambos roles están en `documentation/evidencia-detalle`. Los archivos `antes-*` corresponden al main de partida y los `despues-*` a la versión corregida. Las capturas adicionales muestran conversación, adjuntos e historial después de desplazarse hasta la sección.

Se verificaron en Chrome los comentarios, la apertura de un PDF, el historial, el cambio de estado y la reasignación del técnico, además del cierre, la reapertura, la edición y la cancelación del solicitante. Se comprobaron ambos tamaños y la ausencia de desbordamiento horizontal. Las pruebas usan un cliente simulado en memoria y no verifican RLS ni conexiones reales.

Pasaron TypeScript en shared, web y móvil. Vitest aprobó 444 pruebas y omitió una. El recorrido de navegador aprobó los seis escenarios de rol y tamaño, incluidas las acciones del solicitante.

## Borrador privado

[Vista de revisión](https://ticket-detail-hierarchy-review--helpdesk-staging.netlify.app) · despliegue `6b33b7a35c52071f96c213f8`.

El borrador usa datos sintéticos locales y permite alternar entre roles. Los parámetros `?estado=abierto`, `?estado=solucionado` y `?estado=cerrado` permiten revisar otras acciones. El alias requiere SSO y respondió HTTP 401 sin sesión. El despliegue publicado de staging permaneció en `6b32c38dab7e6e9473c0e823`. No se conectó ni modificó Supabase. No se usaron datos reales de staging por falta de una sesión de prueba autorizada.
