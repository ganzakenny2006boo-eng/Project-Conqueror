-- Restore authenticated read access required by the citizen, provider and administrator
-- appointment dashboards. Existing row-level security policies remain the access boundary.
-- No anonymous SELECT privilege is granted.

GRANT SELECT ON TABLE public.appointment_tickets TO authenticated;
GRANT SELECT ON TABLE public.appointment_ticket_history TO authenticated;
GRANT SELECT ON TABLE public.request_status_history TO authenticated;
