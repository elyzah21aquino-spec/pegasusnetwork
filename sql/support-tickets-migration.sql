-- PEGASUSPVP private support ticket tables, security policies, and RPC functions.
-- Run this file when the existing reports/appeals Supabase migration is already installed.
-- It does not modify LiteBans/MySQL or expose private ticket content.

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
