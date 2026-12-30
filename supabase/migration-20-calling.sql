-- Phase 20: AI Calling Centre. Server-only tables (RLS on, no policies = browser cannot read them; the API uses the service key).
create table if not exists public.call_scripts (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  title text not null,
  purpose text not null,                 -- fills [Call Purpose] in the opening
  guide text not null,                   -- what the assistant may talk about (approved facts only)
  opening_style text not null default 'full' check (opening_style in ('full','short')),
  is_active boolean not null default true,
  updated_by text, updated_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table if not exists public.call_preferences (
  member_id uuid primary key references public.members(id) on delete cascade,
  call_opt_in boolean not null default false,   -- no row, or false = never call
  best_time text, note text, source text, updated_by text, updated_at timestamptz not null default now()
);
create table if not exists public.do_not_call (
  id uuid primary key default gen_random_uuid(),
  phone_key text not null unique,        -- last 10 digits
  member_id uuid references public.members(id) on delete set null,
  reason text, added_by text, created_at timestamptz not null default now()
);
create table if not exists public.call_log (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete set null,
  script_id uuid references public.call_scripts(id) on delete set null,
  script_key text, recipient_name text, phone_key text,
  status text not null default 'queued' check (status in ('queued','calling','completed','no_answer','busy','failed','wrong_number','opted_out','callback_requested','wants_human','cancelled')),
  outcome_note text, duration_seconds int, provider text, provider_call_id text,
  idempotency_key text unique, scheduled_for timestamptz,
  started_at timestamptz, ended_at timestamptz, created_by text, created_at timestamptz not null default now()
);
create index if not exists call_log_created on public.call_log (created_at desc);
create index if not exists call_log_member on public.call_log (member_id);
alter table public.call_scripts enable row level security; alter table public.call_preferences enable row level security;
alter table public.do_not_call enable row level security; alter table public.call_log enable row level security;
revoke all on public.call_scripts, public.call_preferences, public.do_not_call, public.call_log from anon, authenticated;

insert into public.call_scripts (key,title,purpose,guide,opening_style) values
('visitor_welcome','First-time visitor welcome','thanking you for visiting us and welcoming you to the fellowship','Thank them for coming. Invite them to the next service (times are in the approved meeting schedule). Ask if they have any questions or prayer needs. Offer to connect them with a human leader.','full'),
('member_welfare','Member welfare follow-up','checking how you are doing','Ask how they are doing and whether they are well. Listen. If they mention a problem, offer prayer and to arrange contact with a human leader. Do not give advice beyond that.','full'),
('service_reminder','Fellowship service reminder','a reminder about our upcoming fellowship service','Remind them of the next service using ONLY the approved meeting schedule (day, time, venue). Invite them warmly.','short'),
('prayer_reminder','Prayer meeting reminder','a reminder about our prayer meeting','Remind them of the prayer meeting using ONLY the approved meeting schedule.','short'),
('conference_invite','Conference invitation','inviting you to our upcoming conference','Invite them using ONLY the approved event details (title, date, time, venue) supplied for this call. If a detail is not supplied, say a leader will share it.','full'),
('workers_meeting','Workers'' meeting reminder','a reminder about the workers'' meeting','Remind them of the workers'' meeting using ONLY the approved details supplied for this call.','short'),
('department_followup','Departmental follow-up','a follow-up from your fellowship department','Ask how they are settling into their department and whether they need anything. Offer to connect them with the department leader.','full'),
('general_announcement','General fellowship announcement','an announcement from the fellowship','Share ONLY the approved announcement text supplied for this call. Do not add details.','full')
on conflict (key) do nothing;
