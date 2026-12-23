-- Converge hosted databases with the ticket policies used in canonical staging.
-- Keep the existing hardened helper and the lifecycle triggers.
drop policy if exists tickets_update_tecnico on public.tickets;
create policy tickets_update_tecnico on public.tickets
  for update to authenticated
  using (
    tecnico_asignado_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.activo and p.rol = 'tecnico'
    )
  )
  with check (
    public.ticket_inmutables_ok(id, usuario_id, numero, categoria_id, prioridad, asunto, descripcion, creado_en)
  );

drop policy if exists tickets_update_solicitante_cancelar on public.tickets;
create policy tickets_update_solicitante_cancelar on public.tickets
  for update to authenticated
  using (usuario_id = (select auth.uid()) and estado = 'abierto')
  with check (
    usuario_id = (select auth.uid())
    and estado = 'cerrado'
    and public.ticket_inmutables_ok(id, usuario_id, numero, categoria_id, prioridad, asunto, descripcion, creado_en)
  );

drop policy if exists tickets_update_empleado_cancelar on public.tickets;

drop policy if exists tickets_update_solicitante_reopen on public.tickets;
create policy tickets_update_solicitante_reopen on public.tickets
  for update to authenticated
  using (usuario_id = (select auth.uid()) and estado = 'cerrado')
  with check (usuario_id = (select auth.uid()) and estado = 'devuelto');
