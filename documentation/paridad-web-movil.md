# Paridad web y móvil

Las vistas comunes se implementan en `shared/src/app/features` y se reexportan desde cada app. La lógica de tickets, administración y tablero reside en `shared/src/app/logic`. Consulta la [arquitectura](arquitectura.md).

| Capacidad | Web | iOS y Android |
|---|---|---|
| Tickets, administración y tablero | Vistas compartidas | Vistas compartidas |
| Importación histórica | Disponible en escritorio | No disponible |
| Sesión | Almacenamiento del cliente web | SecureStore, con respaldo en memoria |
| Selección de archivos | Selector del navegador | Selectores de Expo |
| Notificaciones | Campana y Realtime | Campana, Realtime y push de Expo |
| CSV | Descarga | Hoja de compartir |
| PNG y PDF | Exportación web | Usa CSV |
| Recuperación de contraseña | Enlace web | Enlace profundo `helpdesk://reset-password` |

La navegación y las integraciones de dispositivo pueden variar. Al cambiar una regla de negocio, actualiza la implementación compartida y verifica las tres plataformas. Las exportaciones de Expo comprueban el empaquetado; los permisos y enlaces deben probarse también en dispositivos.
