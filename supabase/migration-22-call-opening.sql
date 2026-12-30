-- Phase 22: editable opening (must still name DCF UNN; enforced by the API)
alter table public.call_scripts add column if not exists opening_text text;
