-- Phase 25: birthday celebrations (graphic + comment + approval + publication). Public sees only published, non-hidden rows.
alter table public.members add column if not exists hide_birthday boolean not null default false;
create table if not exists public.birthday_celebrations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  department text, level text,
  birth_month int not null check (birth_month between 1 and 12),
  birth_day int not null check (birth_day between 1 and 31),
  celebrate_on date not null,
  photo_url text, comment text check (comment is null or char_length(comment) <= 600),
  verse_ref text, verse_text text,
  graphic_url text,
  status text not null default 'draft' check (status in ('draft','approved','published','cancelled')),
  hide_public boolean not null default false,
  approved_by text, approved_at timestamptz, published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists birthday_celebrations_member_day on public.birthday_celebrations(member_id, celebrate_on) where member_id is not null;
create unique index if not exists birthday_celebrations_manual_day on public.birthday_celebrations(lower(full_name), celebrate_on) where member_id is null;
create index if not exists birthday_celebrations_status_day on public.birthday_celebrations(status, celebrate_on);
alter table public.birthday_celebrations enable row level security;
drop policy if exists birthday_public_read on public.birthday_celebrations;
create policy birthday_public_read on public.birthday_celebrations for select to anon, authenticated using (status = 'published' and not hide_public and graphic_url is not null);
revoke insert, update, delete on public.birthday_celebrations from anon, authenticated;
