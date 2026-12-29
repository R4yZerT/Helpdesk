# Revisión de acceso y bandejas

Capturas a 390 y 1440 px. Los datos de bandejas son sintéticos. Las capturas de acceso corresponden a la aplicación completa compilada con respuestas de autenticación simuladas localmente.

| Pantalla | 390 px | 1440 px |
| --- | --- | --- |
| Acceso | [Antes](antes-acceso-real-local-390.png) · [Después](despues-acceso-real-local-390.png) | [Antes](antes-acceso-real-local-1440.png) · [Después](despues-acceso-real-local-1440.png) |
| Solicitante | [Antes](antes-solicitante-390.png) · [Después](despues-solicitante-390.png) | [Antes](antes-solicitante-1440.png) · [Después](despues-solicitante-1440.png) |
| Técnico | [Antes](antes-tecnico-390.png) · [Después](despues-tecnico-390.png) | [Antes](antes-tecnico-1440.png) · [Después](despues-tecnico-1440.png) |
| Administrador | [Antes](antes-admin-390.png) · [Después](despues-admin-390.png) | [Antes](antes-admin-1440.png) · [Después](despues-admin-1440.png) |
| Calendario | [Años](despues-calendario-anios-390.png) | [Años](despues-calendario-anios-1440.png) |

## Verificación

- TypeScript de shared, web y móvil.
- Pruebas de shared y límites de fecha.
- Chrome a ambos tamaños con búsqueda, rangos, selección en lote, historial, adjuntos y comentarios según el rol.
- Acceso de la aplicación completa con la red externa interceptada. Se verifica que el aviso superior desaparece y queda un único mensaje en español.
- El calendario de jefe y las bandejas usan el mismo selector de fechas.
