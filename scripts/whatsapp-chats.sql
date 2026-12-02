-- WhatsApp chat state, shared by the Ops inbox (ops/lib/whatsapp.ts) and the
-- website's reply assistant (lib/whatsapp-assistant.ts). 2026-12-02.
-- Adds two tables; changes nothing that exists. Service-role access only (RLS on,
-- no policies), like whatsapp_leads / whatsapp_messages.

create table if not exists public.whatsapp_chats (
  wa_id            text primary key,                 -- customer's WhatsApp number, digits only
  stage            text not null default 'new',      -- new | qualifying | quoted | negotiating | won | lost
  labels           text[] not null default '{}',     -- e.g. Dealer, Big unit, Medical, Factory, Home, Repair
  handler          text not null default 'auto'      -- auto: assistant follows its global mode
                   check (handler in ('auto', 'ai', 'human')),  -- ai: assistant replies here · human: assistant stays out
  ai_instructions  text,                             -- extra instructions for the assistant in this chat
  starred          boolean not null default false,
  read_at          jsonb not null default '{}'::jsonb, -- { "<ops handle>": "<iso time>" } for unread badges
  updated_by       text,
  updated_at       timestamptz not null default now()
);
alter table public.whatsapp_chats enable row level security;

create table if not exists public.whatsapp_chat_events (
  id      bigint generated always as identity primary key,
  wa_id   text not null,
  kind    text not null,   -- stage | labels | handler | instructions | star
  detail  jsonb,
  by      text,            -- ops handle, or "assistant"
  at      timestamptz not null default now()
);
create index if not exists whatsapp_chat_events_wa_at on public.whatsapp_chat_events (wa_id, at desc);
alter table public.whatsapp_chat_events enable row level security;

-- Settings the reply assistant reads at run time, edited on the Ops "WhatsApp AI"
-- page: price list, standing instructions, knowledge (Q&A), fixed-reply texts.
-- One row per key. 2026-12-02.
create table if not exists public.whatsapp_ai_config (
  key         text primary key,                 -- prices | instructions | knowledge | replies
  value       jsonb not null default '{}'::jsonb,
  updated_by  text,
  updated_at  timestamptz not null default now()
);
alter table public.whatsapp_ai_config enable row level security;
