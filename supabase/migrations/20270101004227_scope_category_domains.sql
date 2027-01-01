-- RF-29/30/32. La asignación sobrevive a renombres. Las mesas nuevas nacen sin dominio.
alter table public.mesas add column dominio_categoria text unique
  check (dominio_categoria in ('tic','comunicaciones','infraestructura','general'));

update public.mesas m set dominio_categoria = d.dominio
from (values ('tic','tic'), ('comunicaciones','comunicaciones'),
             ('infraestructura','infraestructura'), ('eapsa','general')) d(nombre,dominio)
where lower(btrim(m.nombre)) = d.nombre;

-- Solo el servidor puede vincular dominios. El cliente gestiona nombre y estado.
revoke all on public.mesas, public.ticket_categories from public, anon, authenticated;
grant select on public.mesas, public.ticket_categories to authenticated;
grant insert (nombre, activa), update (nombre, activa) on public.mesas to authenticated;
grant insert (dominio, subcategoria, orden, activa), update (dominio, subcategoria, orden, activa)
  on public.ticket_categories to authenticated;
grant usage on sequence public.mesas_id_seq, public.ticket_categories_id_seq to authenticated;

-- Conservar las políticas de lectura del catálogo para todas las bandejas.
drop policy mesas_write_admin on public.mesas;
create policy mesas_write_general on public.mesas for all to authenticated
  using (exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.activo and p.rol = 'administrador' and p.mesa_id is null))
  with check (exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.activo and p.rol = 'administrador' and p.mesa_id is null));

drop policy ticket_categories_write_admin on public.ticket_categories;
create policy ticket_categories_write_scoped on public.ticket_categories for all to authenticated
  using (exists (
    select 1 from public.profiles p left join public.mesas m on m.id = p.mesa_id
    where p.id = (select auth.uid()) and p.activo and p.rol = 'administrador'
      and (p.mesa_id is null or (m.activa and m.dominio_categoria = ticket_categories.dominio))
  ))
  with check (exists (
    select 1 from public.profiles p left join public.mesas m on m.id = p.mesa_id
    where p.id = (select auth.uid()) and p.activo and p.rol = 'administrador'
      and (p.mesa_id is null or (m.activa and m.dominio_categoria = ticket_categories.dominio))
  ));
