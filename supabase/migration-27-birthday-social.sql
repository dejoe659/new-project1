-- Phase 27: result of posting each birthday flyer to Facebook / Instagram ({facebook:{status,at,id|error}, instagram:{...}}).
alter table public.birthday_celebrations add column if not exists social jsonb not null default '{}'::jsonb;
