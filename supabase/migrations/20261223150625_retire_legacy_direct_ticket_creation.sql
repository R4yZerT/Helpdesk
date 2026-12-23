-- Databases that applied the historical role rename can still carry this
-- policy after tickets_insert_owner is dropped. End-user creation uses the RPC.
drop policy if exists tickets_insert_usuario on public.tickets;
