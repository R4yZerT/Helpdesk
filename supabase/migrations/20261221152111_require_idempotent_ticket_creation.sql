-- Normal ticket creation goes through create_ticket_once, which checks the
-- requester and reserves the idempotency key before inserting the ticket.
-- Retain the INSERT grant for the active-admin historical import policy.
drop policy if exists tickets_insert_owner on public.tickets;
