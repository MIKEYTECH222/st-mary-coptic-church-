-- Preserve client inserts into the identity-backed activity log without
-- exposing sequence reads or allowing activity row edits.
grant usage on sequence public.activity_logs_id_seq to authenticated;
