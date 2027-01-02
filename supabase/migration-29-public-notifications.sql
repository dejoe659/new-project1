-- Phase 29: notices the administrators send to the public website bell. Visitors can read unexpired ones; only the server writes.
create table if not exists public.public_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 80),
  body text not null check (char_length(body) between 2 and 300),
  link text check (link is null or link ~ '^(/[A-Za-z0-9_./#?=&-]*|https://[^ ]+)$'),
  expires_at timestamptz not null,
  created_by text,
  created_at timestamptz not null default now()
);
alter table public.public_notifications enable row level security;
drop policy if exists "public reads live notices" on public.public_notifications;
create policy "public reads live notices" on public.public_notifications for select to anon, authenticated using (expires_at > now());
revoke insert, update, delete on public.public_notifications from anon, authenticated;
