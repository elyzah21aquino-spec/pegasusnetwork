-- PEGASUSPVP reports, appeals, support tickets, and staff access.
-- Run this in the Supabase SQL Editor. It does not touch LiteBans/MySQL.

create extension if not exists pgcrypto;

create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'manager', 'moderator', 'staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reporter_minecraft_username varchar(16) not null,
  target_minecraft_username varchar(16) not null,
  category text not null check (category in (
    'Hacking / Cheats', 'Kill Aura', 'Fly Hacks', 'Speed Hacks', 'Auto Clicker', 'Exploiting',
    'Abusing Bugs', 'Chat Abuse', 'Harassment', 'Scamming', 'Teaming / Cross-Teaming', 'Other'
  )),
  explanation text not null check (char_length(explanation) between 20 and 2500),
  incident_at timestamptz not null,
  evidence_url text,
  status text not null default 'Pending' check (status in ('Pending', 'Under Review', 'Accepted', 'Rejected', 'Resolved')),
  staff_response text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists player_reports_reporter_created_idx on public.player_reports (reporter_id, created_at desc);
create index if not exists player_reports_target_idx on public.player_reports (lower(target_minecraft_username));
create index if not exists player_reports_status_created_idx on public.player_reports (status, created_at desc);

create table if not exists public.punishment_appeals (
  id uuid primary key default gen_random_uuid(),
  appellant_id uuid not null references auth.users(id) on delete cascade,
  minecraft_username varchar(16) not null,
  punishment_type text not null check (punishment_type in ('ban', 'mute', 'warning', 'kick')),
  punishment_id varchar(32) not null,
  explanation text not null check (char_length(explanation) between 30 and 3000),
  evidence_url text,
  identity_verified boolean not null default false,
  status text not null default 'Pending' check (status in ('Pending', 'Under Review', 'Accepted', 'Denied')),
  staff_response text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.punishment_appeals alter column punishment_id type varchar(32);

create index if not exists punishment_appeals_appellant_created_idx on public.punishment_appeals (appellant_id, created_at desc);
create index if not exists punishment_appeals_status_created_idx on public.punishment_appeals (status, created_at desc);
create unique index if not exists punishment_appeals_one_open_per_user_idx
  on public.punishment_appeals (appellant_id, punishment_type, punishment_id)
  where status in ('Pending', 'Under Review');

create table if not exists public.report_private_notes (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.player_reports(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete restrict,
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.appeal_private_notes (
  id uuid primary key default gen_random_uuid(),
  appeal_id uuid not null references public.punishment_appeals(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete restrict,
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now()
);

create or replace function public.is_pegasus_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff_members
    where user_id = auth.uid()
      and role in ('owner', 'admin', 'manager', 'moderator', 'staff')
  );
$$;

revoke all on function public.is_pegasus_staff() from public;
grant execute on function public.is_pegasus_staff() to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists player_reports_set_updated_at on public.player_reports;
create trigger player_reports_set_updated_at before update on public.player_reports
for each row execute function public.set_updated_at();

drop trigger if exists punishment_appeals_set_updated_at on public.punishment_appeals;
create trigger punishment_appeals_set_updated_at before update on public.punishment_appeals
for each row execute function public.set_updated_at();

alter table public.staff_members enable row level security;
alter table public.player_reports enable row level security;
alter table public.punishment_appeals enable row level security;
alter table public.report_private_notes enable row level security;
alter table public.appeal_private_notes enable row level security;

-- Staff roster is only queried from the trusted server using the Supabase secret key.
revoke all on public.staff_members from anon, authenticated;
grant all on public.staff_members to service_role;

revoke all on public.player_reports from anon, authenticated;
grant select on public.player_reports to authenticated;
grant insert (reporter_id, reporter_minecraft_username, target_minecraft_username, category, explanation, incident_at, evidence_url) on public.player_reports to authenticated;
drop policy if exists "report owner or staff can read" on public.player_reports;
drop policy if exists "authenticated users create own reports" on public.player_reports;
drop policy if exists "staff can review reports" on public.player_reports;
create policy "report owner or staff can read" on public.player_reports
  for select to authenticated
  using (reporter_id = auth.uid() or public.is_pegasus_staff());
create policy "authenticated users create own reports" on public.player_reports
  for insert to authenticated
  with check (reporter_id = auth.uid());
create policy "staff can review reports" on public.player_reports
  for update to authenticated
  using (public.is_pegasus_staff())
  with check (public.is_pegasus_staff());

grant all on public.player_reports to service_role;

revoke all on public.punishment_appeals from anon, authenticated;
grant select on public.punishment_appeals to authenticated;
grant insert (appellant_id, minecraft_username, punishment_type, punishment_id, explanation, evidence_url) on public.punishment_appeals to authenticated;
drop policy if exists "appeal owner or staff can read" on public.punishment_appeals;
drop policy if exists "authenticated users create own appeals" on public.punishment_appeals;
drop policy if exists "staff can review appeals" on public.punishment_appeals;
create policy "appeal owner or staff can read" on public.punishment_appeals
  for select to authenticated
  using (appellant_id = auth.uid() or public.is_pegasus_staff());
create policy "authenticated users create own appeals" on public.punishment_appeals
  for insert to authenticated
  with check (appellant_id = auth.uid());
create policy "staff can review appeals" on public.punishment_appeals
  for update to authenticated
  using (public.is_pegasus_staff())
  with check (public.is_pegasus_staff());
grant all on public.punishment_appeals to service_role;

revoke all on public.report_private_notes from anon, authenticated;
grant select, insert on public.report_private_notes to authenticated;
drop policy if exists "staff can read private report notes" on public.report_private_notes;
drop policy if exists "staff can write private report notes" on public.report_private_notes;
create policy "staff can read private report notes" on public.report_private_notes
  for select to authenticated using (public.is_pegasus_staff());
create policy "staff can write private report notes" on public.report_private_notes
  for insert to authenticated with check (public.is_pegasus_staff() and staff_user_id = auth.uid());
grant all on public.report_private_notes to service_role;

revoke all on public.appeal_private_notes from anon, authenticated;
grant select, insert on public.appeal_private_notes to authenticated;
drop policy if exists "staff can read private appeal notes" on public.appeal_private_notes;
drop policy if exists "staff can write private appeal notes" on public.appeal_private_notes;
create policy "staff can read private appeal notes" on public.appeal_private_notes
  for select to authenticated using (public.is_pegasus_staff());
create policy "staff can write private appeal notes" on public.appeal_private_notes
  for insert to authenticated with check (public.is_pegasus_staff() and staff_user_id = auth.uid());
grant all on public.appeal_private_notes to service_role;

-- ---------------------------------------------------------------------------
-- PLAYER SUPPORT TICKETS
-- Private account-owned cases and threaded staff replies. All writes go through
-- narrowly scoped RPCs or the trusted server-side staff API.
-- ---------------------------------------------------------------------------

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number bigint generated always as identity unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject varchar(100) not null check (char_length(btrim(subject)) between 5 and 100),
  category text not null check (category in (
    'Account & Login', 'Store & Payments', 'Website / Technical Issue',
    'Server Gameplay', 'Purchase Delivery', 'Other'
  )),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Waiting on Player', 'Resolved', 'Closed')),
  priority text not null default 'Normal' check (priority in ('Low', 'Normal', 'High', 'Urgent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_role text not null check (sender_role in ('player', 'staff')),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists support_tickets_user_updated_idx
  on public.support_tickets (user_id, updated_at desc);
create index if not exists support_tickets_status_updated_idx
  on public.support_tickets (status, updated_at desc);
create index if not exists support_tickets_number_idx
  on public.support_tickets (ticket_number desc);
create index if not exists support_ticket_messages_ticket_created_idx
  on public.support_ticket_messages (ticket_id, created_at asc);

create or replace function public.touch_support_ticket_after_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_tickets
  set last_message_at = now(), updated_at = now()
  where id = new.ticket_id;
  return new;
end;
$$;

drop trigger if exists support_ticket_messages_touch_ticket on public.support_ticket_messages;
create trigger support_ticket_messages_touch_ticket
after insert on public.support_ticket_messages
for each row execute function public.touch_support_ticket_after_message();

create or replace function public.create_support_ticket(
  p_subject text,
  p_category text,
  p_message text
)
returns table (id uuid, ticket_number bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ticket_id uuid;
  v_ticket_number bigint;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'authentication required';
  end if;
  if char_length(btrim(coalesce(p_subject, ''))) not between 5 and 100 then
    raise exception 'subject must be between 5 and 100 characters';
  end if;
  if p_category not in (
    'Account & Login', 'Store & Payments', 'Website / Technical Issue',
    'Server Gameplay', 'Purchase Delivery', 'Other'
  ) then
    raise exception 'invalid support category';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 20 and 4000 then
    raise exception 'message must be between 20 and 4000 characters';
  end if;

  insert into public.support_tickets (user_id, subject, category)
  values (v_user_id, btrim(p_subject), p_category)
  returning support_tickets.id, support_tickets.ticket_number
  into v_ticket_id, v_ticket_number;

  insert into public.support_ticket_messages (ticket_id, sender_id, sender_role, body)
  values (v_ticket_id, v_user_id, 'player', btrim(p_message));

  return query select v_ticket_id, v_ticket_number;
end;
$$;

create or replace function public.reply_support_ticket(
  p_ticket_id uuid,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ticket_user_id uuid;
  v_ticket_status text;
  v_message_id uuid;
begin
  if v_user_id is null then
    raise exception 'authentication required';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 1 and 4000 then
    raise exception 'message must be between 1 and 4000 characters';
  end if;

  select user_id, status into v_ticket_user_id, v_ticket_status
  from public.support_tickets where id = p_ticket_id;
  if not found or v_ticket_user_id <> v_user_id then
    raise exception 'ticket not found';
  end if;
  if v_ticket_status = 'Closed' then
    raise exception 'ticket is closed';
  end if;

  insert into public.support_ticket_messages (ticket_id, sender_id, sender_role, body)
  values (p_ticket_id, v_user_id, 'player', btrim(p_message))
  returning id into v_message_id;

  if v_ticket_status in ('Resolved', 'Waiting on Player') then
    update public.support_tickets set status = 'Open' where id = p_ticket_id;
  end if;

  return v_message_id;
end;
$$;

revoke all on function public.create_support_ticket(text, text, text) from public;
revoke all on function public.reply_support_ticket(uuid, text) from public;
grant execute on function public.create_support_ticket(text, text, text) to authenticated;
grant execute on function public.reply_support_ticket(uuid, text) to authenticated;

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

revoke all on public.support_tickets from anon, authenticated;
revoke all on public.support_ticket_messages from anon, authenticated;
grant select on public.support_tickets to authenticated;
grant select on public.support_ticket_messages to authenticated;
grant all on public.support_tickets to service_role;
grant all on public.support_ticket_messages to service_role;

drop policy if exists "players and staff read permitted tickets" on public.support_tickets;
create policy "players and staff read permitted tickets" on public.support_tickets
  for select to authenticated
  using (user_id = auth.uid() or public.is_pegasus_staff());

drop policy if exists "players and staff read permitted ticket messages" on public.support_ticket_messages;
create policy "players and staff read permitted ticket messages" on public.support_ticket_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.support_tickets ticket
      where ticket.id = support_ticket_messages.ticket_id
        and (ticket.user_id = auth.uid() or public.is_pegasus_staff())
    )
  );
