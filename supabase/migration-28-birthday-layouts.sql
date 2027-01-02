-- Phase 28: three more flyer layouts.
alter table public.birthday_celebrations drop constraint if exists birthday_celebrations_layout_check;
alter table public.birthday_celebrations add constraint birthday_celebrations_layout_check check (layout in ('editorial','royal','institutional','classic','cover','ribbon'));
