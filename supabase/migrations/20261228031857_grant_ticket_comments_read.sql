-- PostgREST needs a table grant in addition to the existing SELECT policies.
-- RLS still limits public comments to visible tickets and internal comments
-- to authorized staff.
grant select on table public.ticket_comentarios to authenticated;
