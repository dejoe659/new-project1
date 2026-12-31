-- Phase 23: super-admin control of the site content and per-person module access.
alter table public.admins add column if not exists modules text[];           -- null = everything the role allows
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table public.site_settings enable row level security;
drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings for select to anon, authenticated using (true);
revoke insert, update, delete on public.site_settings from anon, authenticated;  -- writes only through the server (super admin)

insert into public.site_settings(key,value) values
('about_vision', to_jsonb('To raise a generation of Christ-centred, holy and Spirit-empowered believers who will set campuses ablaze for God, transform their generation through the Gospel of Jesus Christ, and become vessels of global revival.'::text)),
('about_mission', to_jsonb('To win students, staff and members of the campus community to Christ; build them into mature, holy and fruitful believers through the Word of God, prayer, discipleship and the power of the Holy Spirit; and commission them as godly leaders, soul winners and agents of transformation in their generation.'::text)),
('about_mandate', '[{"title":"WIN","text":"To reach the campus community with the Gospel of Jesus Christ, leading people to repentance, salvation and a personal encounter with God."},{"title":"BUILD","text":"To establish believers in the Word of God, prayer, holiness, spiritual maturity and godly character, equipping them for fruitful Christian living."},{"title":"COMMISSION","text":"To raise, equip and send forth Spirit-empowered believers who will fulfil the Great Commission, influence their world and become vessels of generational and global impact."}]'::jsonb),
('about_commitment', to_jsonb('We are committed to raising a generation that knows God, walks in holiness, lives by His Word, demonstrates the power of the Holy Spirit and carries the message of Jesus Christ beyond the walls of the campus.'::text)),
('about_taglines', '[{"label":"Our Mandate","text":"WIN. BUILD. COMMISSION."},{"label":"Our Burden","text":"CAMPUS REVIVAL."},{"label":"Our Mission","text":"GENERATIONAL IMPACT."}]'::jsonb),
('contact_info', '{"phone":"0903 379 0211","email":"dunamiscampusfellowshipunn80@gmail.com","times":"Tuesday 5:30 PM · Thursday 5:00 PM · Friday 5:00 PM · Saturday 3:00 PM"}'::jsonb),
('site_notice', '{"enabled":false,"text":""}'::jsonb)
on conflict (key) do nothing;
