-- Inbox summary per chat. 2026-12-02.
--
-- The Ops inbox used to rebuild every chat's preview from the messages on each
-- page load. Now each chat's row in whatsapp_chats carries its latest message,
-- whether it needs a reply and where the customer came from, kept current by the
-- triggers below as each message, lead or source change is saved. One small
-- update per message; the inbox reads rows and counts them.
--
-- Safe to run more than once. Adds columns, indexes, functions and triggers;
-- changes no existing data. After running it, fill the columns once:
--   python3 scripts/whatsapp-chat-summary.py          (from web/)
-- and use `--check` any time to confirm nothing has drifted.

alter table public.whatsapp_chats
  add column if not exists last_at       timestamptz,          -- time of the latest message shown in the list
  add column if not exists last_from     text,                 -- customer | you | bot | auto
  add column if not exists last_type     text,
  add column if not exists last_body     text,                 -- first 400 characters
  add column if not exists needs_reply   boolean not null default false,
  add column if not exists last_in_at    timestamptz,          -- the customer's latest message
  add column if not exists first_seen_at timestamptz,
  add column if not exists profile_name  text,
  add column if not exists src_channel   text,                 -- ad | website | direct (detected)
  add column if not exists src_label     text,                 -- Facebook ad | Instagram ad | Meta ad | Website | Wrote in directly
  add column if not exists src_detail    text,                 -- the ad's headline
  add column if not exists ad_id         text,
  add column if not exists src_manual    text;                 -- a source set by hand in the inbox, else null

create index if not exists whatsapp_chats_last_at  on public.whatsapp_chats (last_at desc nulls last);
create index if not exists whatsapp_chats_needs    on public.whatsapp_chats (last_at desc) where needs_reply;
create index if not exists whatsapp_chats_last_in  on public.whatsapp_chats (last_in_at desc nulls last);
create index if not exists whatsapp_messages_wa_created on public.whatsapp_messages (wa_id, created_at desc);
create index if not exists whatsapp_messages_created    on public.whatsapp_messages (created_at desc);
create index if not exists whatsapp_leads_wa            on public.whatsapp_leads (wa_id);

-- Who a stored message is from, exactly as the inbox shows it (senderOf in
-- ops/lib/whatsapp.ts): null = bookkeeping, not a message; 'draft' = not sent.
create or replace function public.whatsapp_sender(p_direction text, p_type text, p_sent_at timestamptz)
returns text language sql immutable as $$
  select case
    when p_direction = 'in' then 'customer'
    when coalesce(p_type, '') like 'human:%' then 'you'
    when coalesce(p_type, '') like 'auto:%' then case when p_sent_at is not null then 'auto' end
    when coalesce(p_type, '') in ('assistant:pending', 'assistant:superseded') or coalesce(p_type, '') like '%ignore' then null
    when coalesce(p_type, '') like 'assistant:%' then case when p_sent_at is not null then 'bot' else 'draft' end
    else case when p_sent_at is not null then 'you' end
  end
$$;

-- A message saved (or sent, or its type settled): if it is the chat's latest, it
-- becomes the preview, and a customer message leaves the chat needing a reply.
create or replace function public.whatsapp_chat_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  who text;
  t   timestamptz;
begin
  who := public.whatsapp_sender(new.direction, new.type, new.sent_at);
  if who is null or who = 'draft' then
    return new;
  end if;
  t := case when who <> 'customer' and new.sent_at is not null then new.sent_at else new.created_at end;
  insert into public.whatsapp_chats as c (wa_id, last_at, last_from, last_type, last_body, needs_reply, last_in_at)
  values (
    new.wa_id, t, who, new.type, left(new.body, 400),
    -- before the phone's own replies were captured (echoes), a customer message may have been answered from the phone
    who = 'customer' and new.created_at >= timestamptz '2026-12-01 21:46:00+00',
    case when who = 'customer' then new.created_at end
  )
  on conflict (wa_id) do update set
    last_at = excluded.last_at,
    last_from = excluded.last_from,
    last_type = excluded.last_type,
    last_body = excluded.last_body,
    needs_reply = excluded.needs_reply
  where c.last_at is null or excluded.last_at >= c.last_at;
  if who = 'customer' then
    update public.whatsapp_chats set last_in_at = new.created_at
    where wa_id = new.wa_id and (last_in_at is null or last_in_at < new.created_at);
  end if;
  return new;
end
$$;

drop trigger if exists whatsapp_chat_on_message on public.whatsapp_messages;
create trigger whatsapp_chat_on_message
  after insert or update of type, sent_at, body on public.whatsapp_messages
  for each row execute function public.whatsapp_chat_on_message();

-- A lead row saved: where the chat came from (the first ad click, else a website
-- button, else they wrote in), when they first wrote, and their WhatsApp name.
create or replace function public.whatsapp_chat_on_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ad_id_v   text;
  ad_url    text;
  ad_head   text;
  is_ad     boolean;
  is_web    boolean;
  first_at  timestamptz;
  nm        text;
begin
  select l.source_id, l.source_url, l.headline into ad_id_v, ad_url, ad_head
  from public.whatsapp_leads l
  where l.wa_id = new.wa_id and l.ctwa_clid is not null
  order by l.first_seen_at asc
  limit 1;
  is_ad := found;
  select bool_or(coalesce(l.first_message, '') ~* '^\s*hi voltec!'),
         min(l.first_seen_at),
         (array_agg(l.profile_name order by l.last_seen_at desc) filter (where l.profile_name is not null))[1]
    into is_web, first_at, nm
  from public.whatsapp_leads l
  where l.wa_id = new.wa_id;
  insert into public.whatsapp_chats as c (wa_id, src_channel, src_label, src_detail, ad_id, first_seen_at, profile_name)
  values (
    new.wa_id,
    case when is_ad then 'ad' when is_web then 'website' else 'direct' end,
    case
      when is_ad and coalesce(ad_url, '') ~* 'instagram|ig\.me' then 'Instagram ad'
      when is_ad and coalesce(ad_url, '') ~* 'fb\.me|facebook' then 'Facebook ad'
      when is_ad then 'Meta ad'
      when is_web then 'Website'
      else 'Wrote in directly'
    end,
    case when is_ad then ad_head end,
    case when is_ad then ad_id_v end,
    first_at,
    nm
  )
  on conflict (wa_id) do update set
    src_channel = excluded.src_channel,
    src_label = excluded.src_label,
    src_detail = excluded.src_detail,
    ad_id = excluded.ad_id,
    first_seen_at = excluded.first_seen_at,
    profile_name = coalesce(excluded.profile_name, c.profile_name);
  return new;
end
$$;

drop trigger if exists whatsapp_chat_on_lead on public.whatsapp_leads;
create trigger whatsapp_chat_on_lead
  after insert or update on public.whatsapp_leads
  for each row execute function public.whatsapp_chat_on_lead();

-- A source set (or cleared) by hand in the inbox's lead details.
create or replace function public.whatsapp_chat_on_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'lead' and new.detail ->> 'field' = 'source' then
    insert into public.whatsapp_chats as c (wa_id, src_manual)
    values (new.wa_id, nullif(new.detail ->> 'to', ''))
    on conflict (wa_id) do update set src_manual = excluded.src_manual;
  end if;
  return new;
end
$$;

drop trigger if exists whatsapp_chat_on_event on public.whatsapp_chat_events;
create trigger whatsapp_chat_on_event
  after insert on public.whatsapp_chat_events
  for each row execute function public.whatsapp_chat_on_event();
