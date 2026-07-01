create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  channel text,
  niche text,
  daily_time text,
  experience text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  legacy_id text,
  title text not null,
  original_url text not null default '',
  affiliate_url text not null default '',
  price_memo text not null default '',
  review_memo text not null default '',
  rating_memo text not null default '',
  note text not null default '',
  image_url text,
  imported_from text,
  imported_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_user_legacy_id_unique unique (user_id, legacy_id)
);

create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  legacy_id text,
  topic text not null,
  title_candidates text[] not null default '{}',
  selected_title text,
  body text not null,
  prompt text,
  prompt_preset text check (prompt_preset in ('single-product', 'comparison') or prompt_preset is null),
  source text not null default 'template' check (source in ('template', 'openai', 'manual', 'sample')),
  status text not null default 'draft' check (status in ('draft', 'copied', 'published', 'archived')),
  published_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drafts_user_legacy_id_unique unique (user_id, legacy_id)
);

create table if not exists public.draft_products (
  draft_id uuid not null references public.drafts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (draft_id, product_id)
);

create table if not exists public.publish_checklists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  draft_id uuid references public.drafts(id) on delete cascade,
  scope text not null default 'global',
  values jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint publish_checklists_user_scope_unique unique (user_id, scope)
);

create table if not exists public.draft_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  draft_id uuid references public.drafts(id) on delete cascade,
  rating text check (rating in ('ready', 'stiff', 'natural', 'search', 'shorter', 'detail') or rating is null),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists products_user_created_at_idx on public.products (user_id, created_at desc);
create index if not exists drafts_user_created_at_idx on public.drafts (user_id, created_at desc);
create index if not exists draft_products_user_draft_idx on public.draft_products (user_id, draft_id, position);
create index if not exists publish_checklists_user_scope_idx on public.publish_checklists (user_id, scope);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists drafts_set_updated_at on public.drafts;
create trigger drafts_set_updated_at
before update on public.drafts
for each row execute function public.set_updated_at();

drop trigger if exists publish_checklists_set_updated_at on public.publish_checklists;
create trigger publish_checklists_set_updated_at
before update on public.publish_checklists
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.drafts enable row level security;
alter table public.draft_products enable row level security;
alter table public.publish_checklists enable row level security;
alter table public.draft_feedback enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "products_select_own" on public.products;
create policy "products_select_own" on public.products
for select using (auth.uid() = user_id);

drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products
for insert with check (auth.uid() = user_id);

drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products
for delete using (auth.uid() = user_id);

drop policy if exists "drafts_select_own" on public.drafts;
create policy "drafts_select_own" on public.drafts
for select using (auth.uid() = user_id);

drop policy if exists "drafts_insert_own" on public.drafts;
create policy "drafts_insert_own" on public.drafts
for insert with check (auth.uid() = user_id);

drop policy if exists "drafts_update_own" on public.drafts;
create policy "drafts_update_own" on public.drafts
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "drafts_delete_own" on public.drafts;
create policy "drafts_delete_own" on public.drafts
for delete using (auth.uid() = user_id);

drop policy if exists "draft_products_select_own" on public.draft_products;
create policy "draft_products_select_own" on public.draft_products
for select using (auth.uid() = user_id);

drop policy if exists "draft_products_insert_own" on public.draft_products;
create policy "draft_products_insert_own" on public.draft_products
for insert with check (auth.uid() = user_id);

drop policy if exists "draft_products_update_own" on public.draft_products;
create policy "draft_products_update_own" on public.draft_products
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "draft_products_delete_own" on public.draft_products;
create policy "draft_products_delete_own" on public.draft_products
for delete using (auth.uid() = user_id);

drop policy if exists "publish_checklists_select_own" on public.publish_checklists;
create policy "publish_checklists_select_own" on public.publish_checklists
for select using (auth.uid() = user_id);

drop policy if exists "publish_checklists_insert_own" on public.publish_checklists;
create policy "publish_checklists_insert_own" on public.publish_checklists
for insert with check (auth.uid() = user_id);

drop policy if exists "publish_checklists_update_own" on public.publish_checklists;
create policy "publish_checklists_update_own" on public.publish_checklists
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "publish_checklists_delete_own" on public.publish_checklists;
create policy "publish_checklists_delete_own" on public.publish_checklists
for delete using (auth.uid() = user_id);

drop policy if exists "draft_feedback_select_own" on public.draft_feedback;
create policy "draft_feedback_select_own" on public.draft_feedback
for select using (auth.uid() = user_id);

drop policy if exists "draft_feedback_insert_own" on public.draft_feedback;
create policy "draft_feedback_insert_own" on public.draft_feedback
for insert with check (auth.uid() = user_id);

drop policy if exists "draft_feedback_update_own" on public.draft_feedback;
create policy "draft_feedback_update_own" on public.draft_feedback
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "draft_feedback_delete_own" on public.draft_feedback;
create policy "draft_feedback_delete_own" on public.draft_feedback
for delete using (auth.uid() = user_id);
