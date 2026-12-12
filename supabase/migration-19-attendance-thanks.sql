-- Phase 19: birthday, service reminder and attendance thank-you automations (applied live as "phase19_attendance_thanks").
alter table public.automation_rules drop constraint automation_rules_key_check;
alter table public.automation_rules add constraint automation_rules_key_check check (key in ('welcome','visitor_followup','meeting_reminder','birthday','absent_followup','announcement','attendance_thanks'));
alter table public.message_queue drop constraint message_queue_category_check;
alter table public.message_queue add constraint message_queue_category_check check (category in ('welcome','visitor_thanks','visitor_followup','meeting_reminder','meeting_cancelled','meeting_venue_changed','birthday','absent_followup','announcement','manual','attendance_thanks'));
insert into public.automation_rules (key, mode, channels, config) values ('attendance_thanks','automatic','{email}','{"intended_mode":"automatic"}') on conflict (key) do nothing;
update public.automation_rules set mode='automatic', channels='{email}' where key in ('birthday','meeting_reminder');
