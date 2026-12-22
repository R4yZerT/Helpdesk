# Integración de código y publicación

| Operación | Qué cambia | Cómo se autoriza |
|---|---|---|
| Fusionar un PR en `main` | El historial de Git incorpora el código revisado. | Revisión y comprobaciones del PR. |
| Aplicar migraciones en Supabase | Cambian el esquema, las funciones de PostgreSQL y las políticas de acceso del proyecto elegido. | Ejecución explícita contra el proyecto del entorno. |
| Publicar la web en Netlify | Cambia la versión de la aplicación que descarga el navegador. | Promoción explícita del commit aprobado a la rama de publicación del entorno. |

Una salida a producción puede requerir ambas publicaciones. Para RF-26,
la web nueva llama a una RPC que debe existir al publicar el cliente.
Versionar ambas piezas juntas en Git permite revisarlas juntas. Publicarlas
por separado permite confirmar un paso antes de iniciar el siguiente.

## Configuración preparada

En Netlify, `helpdesk-ai` publica actualmente desde `main`. El #80 se fusionó
como `c32afe0` y Netlify publicó ese mismo commit en producción. El Deploy
Preview del #81 usa la misma referencia Supabase que la web publicada.
Estos ajustes solo se consultaron durante el ensayo.

| Servicio | Staging | Producción |
|---|---|---|
| Git | Promover un commit probado a `staging`. | Mantener `main` para integración y avanzar `release` con una decisión de publicación. |
| Netlify | Usar un sitio separado configurado para publicar desde `staging`. Configurar `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` para el proyecto de staging en los contextos que se usen. | Usar `release` como **Production branch** del sitio existente. Inicializar esa rama desde el commit que Netlify esté sirviendo cuando se autorice el cambio. |
| Supabase | Usar un proyecto separado. Aplicar las migraciones del commit candidato y verificar su historial antes de promover la web. | Confirmar que **Deploy to production** esté desactivado en la integración de GitHub. Aplicar migraciones mediante una operación explícita dirigida al proyecto de producción, si se autoriza la publicación. |

La configuración de producción queda para un cambio autorizado por separado.
El PR #81 sigue en borrador y el ensayo se limitó a la instancia local.

Antes de usar un preview para pruebas con escrituras, verificar que la URL
Supabase incluida en el bundle corresponda al proyecto de staging. El sitio
de staging y su base usan cuentas y datos sintéticos.

Referencias de configuración del proveedor en
[Netlify, Production branch controls](https://docs.netlify.com/deploy/deploy-overview/#production-branch-controls)
y [Supabase, Deploying changes to production](https://supabase.com/docs/guides/deployment/branching/github-integration#deploying-changes-to-production).

## Secuencia de RF-26 ensayada

1. Integrar el candidato en Git. Comprobar que el commit de integración
   avance mientras la web publicada y el historial de migraciones conservan
   sus versiones.
2. Pausar las importaciones y esperar a que terminen las que estén en
   curso. Aplicar la migración
   `20261221154839_import_historical_tickets_atomically.sql` al proyecto de
   staging. Confirmar que aparece en su historial y que la web publicada
   aún sirve la versión anterior.
3. Publicar la web de ese mismo candidato y recargar la pantalla de
   importación. Verificar que una corrida sintética persista los tickets y
   su registro, y que la bitácora anterior siga visible.

En el ensayo se integró `5c03658` sobre `c32afe0` en un clon Git sin remoto.
Se verificaron por separado el SHA del código, el historial de migraciones
de Supabase y la huella del HTML servido. Se aplicó la migración mediante
`supabase migration up --local` y luego se sustituyó el artefacto web servido
en el mismo origen local. En el intervalo, la web anterior devolvió HTTP
403 al importar y no dejó escrituras. Con la web nueva, Chrome confirmó dos
tickets, una corrida nueva y la entrada histórica. Pasaron 95 pruebas pgTAP.
La prueba usó Supabase local y un servidor estático. La publicación en
Netlify se simuló en el ensayo.
