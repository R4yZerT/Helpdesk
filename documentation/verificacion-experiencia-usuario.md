# Acceso, perfil y bandeja del solicitante

## Revisiones de staging

- [Aplicación completa](https://user-experience-staging--helpdesk-staging.netlify.app) · despliegue 6b33c39332c9289e4d3b3e38. Usa la configuración pública de la publicación de staging.
- [Revisión con datos sintéticos](https://user-experience-review--helpdesk-staging.netlify.app) · despliegue 6b33c31652b7271f80ce06b3. Permite recorrer acceso, perfil y bandeja sin una cuenta de la aplicación.

Los dos alias son borradores privados de Netlify. La publicación principal de staging conservó el identificador 6b32c38dab7e6e9473c0e823.

## Cambios

- Los campos vacíos muestran mensajes junto al campo. Las credenciales incorrectas muestran un mensaje debajo de la contraseña. Los demás errores de acceso se presentan en un modal.
- El perfil agrupa la identidad y los datos de cuenta en una tarjeta. Los datos personales tienen un modo de edición con validación, cancelación y confirmación.
- La bandeja presenta tarjetas con separación y muestra prioridad y estado. La búsqueda admite asunto y número. Los filtros incluyen estado, prioridad, dependencia y categoría, y se aplican a la consulta paginada existente.
- El pie de página usa la marca HelpDesk. Se retiraron las referencias institucionales y los símbolos decorativos del perfil.

## Capturas

| Pantalla | Ancho | Antes | Después |
| --- | --- | --- | --- |
| Acceso con error | 390 | [Antes](evidencia-usuario/antes-error-acceso-390.png) | [Después](evidencia-usuario/despues-error-acceso-390.png) |
| Acceso con error | 1440 | [Antes](evidencia-usuario/antes-error-acceso-1440.png) | [Después](evidencia-usuario/despues-error-acceso-1440.png) |
| Perfil | 390 | [Antes](evidencia-usuario/antes-perfil-390.png) | [Después](evidencia-usuario/despues-perfil-390.png) |
| Perfil | 1440 | [Antes](evidencia-usuario/antes-perfil-1440.png) | [Después](evidencia-usuario/despues-perfil-1440.png) |
| Bandeja | 390 | [Antes](evidencia-usuario/antes-bandeja-390.png) | [Después](evidencia-usuario/despues-bandeja-390.png) |
| Bandeja | 1440 | [Antes](evidencia-usuario/antes-bandeja-1440.png) | [Después](evidencia-usuario/despues-bandeja-1440.png) |

Hay capturas adicionales del modo de edición y de los filtros en [evidencia-usuario](evidencia-usuario).

## Verificación

TypeScript pasó en shared, web y móvil. Vitest aprobó 444 pruebas y omitió una. Chrome verificó las vistas anterior y nueva a 390 y 1440 px. En la nueva se comprobó el error de credenciales, el guardado de perfil en el cliente simulado, la búsqueda y los filtros de dependencia y categoría, así como la ausencia de desplazamiento horizontal.

Las pruebas de interacción usaron datos sintéticos locales. La aplicación completa se compiló con la configuración pública existente de staging. No se hicieron operaciones en Supabase durante esta entrega.
