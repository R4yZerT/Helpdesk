# Verificación del alta y el detalle del solicitante

La vista compartida usa una disposición compacta por debajo de 1024 px y una amplia a partir de ese ancho. En el alta, los campos seleccionados muestran la dependencia y la categoría una vez. La sugerencia de IA aparece junto a esos campos y el formulario puede enviarse mediante selección manual. En el detalle, el estado actual está en el encabezado, la dependencia y el plazo están en **Detalles**, y los cambios anteriores se consultan en **Historial**.

## Ensayo del 28 de diciembre de 2026

Chrome abrió una exportación de Expo Web servida localmente y conectada exclusivamente a Supabase remoto de staging. Se usó una cuenta sintética de solicitante, con Auth y las consultas y escrituras de tickets reales en staging. La respuesta de BETO se simuló en el navegador en el caso compacto. Se eliminó la cuenta de prueba y se verificó que sus tickets se habían eliminado al terminar.

| Tamaño | Alta | Detalle y acciones |
| --- | --- | --- |
| 390 × 844 | La respuesta simulada prellenó la clasificación. Se mostró una sola indicación de IA, sin avisos de 20 caracteres. El alta pasó por `create_ticket_once`. | Un estado, una dependencia y un plazo. Se comprobó la descripción, el envío de un comentario y la pestaña Archivos. |
| 1440 × 960 | La dependencia y la categoría quedaron en la misma fila. El alta pasó por `create_ticket_once` con selección manual y sin llamar al predictor. | Una columna de conversación y un panel lateral de detalles. Se verificaron los mismos tres datos y la transición de Abierto a Cerrado y luego a Devuelto, incluida la entrada de historial. |

Pasaron TypeScript en shared, web y móvil, y 446 pruebas de Vitest, con una omitida. También se exportaron los bundles de iOS y Android con configuración de staging. La comprobación interactiva de este ensayo se realizó en navegador.

## Reproducción

Con las variables públicas de staging configuradas para la exportación web, abrir **Mis solicitudes** con una cuenta de prueba. En vista compacta, crear una solicitud con texto suficiente para que aparezca una sugerencia. En vista amplia, crear otra con selección manual. Abrir cada ticket y verificar el estado, la dependencia y el plazo. Usar un ticket sintético para comprobar los comentarios o la cancelación, reapertura e historial. El flujo local de GitHub Actions comprueba las acciones principales y exige una sola aparición de cada dato en el detalle.
