-- Phase 26: which flyer layout a celebration uses (editorial | royal | institutional).
alter table public.birthday_celebrations add column if not exists layout text not null default 'royal' check (layout in ('editorial','royal','institutional'));
