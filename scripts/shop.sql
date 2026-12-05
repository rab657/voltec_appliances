-- Website shop: carts (for abandoned-cart follow-up) + richer website orders.
-- Raheel, 2026-12-05: "handle add to cart + cart + abandoned cart + buy now".
-- Additive only: creates one table and adds columns to `orders`. Safe to run twice.
-- Run in the Supabase SQL editor (website project). The site works without it (it falls back
-- to the old order columns and keeps the cart in the browser only), but abandoned carts and the
-- Ops list need it.

create table if not exists public.carts (
  id            uuid primary key,                 -- made in the browser (localStorage vt_cart_id)
  items         jsonb not null default '[]',      -- [{id, version, qty, price, model}]
  total         numeric not null default 0,
  step          text not null default 'cart',     -- cart → checkout → contact → placed
  name          text,
  phone         text,                             -- 923xxxxxxxxx, once typed at checkout
  email         text,
  city          text,
  delivery      text,                             -- delivery | pickup
  order_ref     text,                             -- set when the order is placed
  ad_ref        jsonb,                            -- utm_* / fbclid from lib/ad-ref.ts
  fbp           text,
  fbc           text,
  ip            text,
  ua            text,
  landing       text,
  reminders     jsonb not null default '[]',      -- [{at, channel, template}] sent by the reminder job
  recovered_at  timestamptz,                      -- placed an order after a reminder
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists carts_abandoned_idx on public.carts (updated_at) where order_ref is null and phone is not null;
alter table public.carts enable row level security; -- service role only (no policies)

alter table public.orders add column if not exists items         jsonb;
alter table public.orders add column if not exists email         text;
alter table public.orders add column if not exists delivery      text;      -- delivery | pickup
alter table public.orders add column if not exists payment       text default 'bank_transfer';
alter table public.orders add column if not exists cart_id       uuid;
alter table public.orders add column if not exists ad_ref        jsonb;
alter table public.orders add column if not exists meta          jsonb;     -- fbp, fbc, ip, ua, event ids
alter table public.orders add column if not exists paid_at       timestamptz;
alter table public.orders add column if not exists dispatched_at timestamptz;
create unique index if not exists orders_order_ref_key on public.orders (order_ref);

-- 2026-12-05 (Raheel: "capture whatever user writes so we can retarget"): keep the address and
-- the number exactly as typed, even before it is a valid phone.
alter table public.carts add column if not exists address   text;
alter table public.carts add column if not exists phone_raw text;

-- 2026-12-05 (Raheel: "qualifying form… kis liay lagana hai? input voltage? city"): the fit
-- questionnaire answers {use, size, low, city} on the cart and on the order.
alter table public.carts  add column if not exists qualify jsonb;
alter table public.orders add column if not exists qualify jsonb;
