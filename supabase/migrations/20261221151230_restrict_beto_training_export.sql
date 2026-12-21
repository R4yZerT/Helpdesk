-- El exportador se ejecuta con service_role y la vista conserva security_invoker.
revoke select on public.dataset_entrenamiento_ia from public, anon, authenticated;
grant select on public.dataset_entrenamiento_ia to service_role;

grant select (id, asunto, descripcion, mesa_id, categoria_id)
  on public.tickets to service_role;
grant select (ticket_id, final_mesa_id, final_categoria_id, fuente, confianza, estado, validado_en)
  on public.ticket_ia_feedback to service_role;
grant select (id, dominio, subcategoria)
  on public.ticket_categories to service_role;
-- service_role ya tiene SELECT en public.mesas.
