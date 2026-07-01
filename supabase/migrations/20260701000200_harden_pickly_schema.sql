create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create index if not exists draft_feedback_draft_id_idx on public.draft_feedback (draft_id);
create index if not exists draft_feedback_user_id_idx on public.draft_feedback (user_id);
create index if not exists draft_products_product_id_idx on public.draft_products (product_id);
create index if not exists publish_checklists_draft_id_idx on public.publish_checklists (draft_id);

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
for select using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
for insert with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "products_select_own" on public.products;
create policy "products_select_own" on public.products
for select using ((select auth.uid()) = user_id);

drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products
for insert with check ((select auth.uid()) = user_id);

drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products
for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products
for delete using ((select auth.uid()) = user_id);

drop policy if exists "drafts_select_own" on public.drafts;
create policy "drafts_select_own" on public.drafts
for select using ((select auth.uid()) = user_id);

drop policy if exists "drafts_insert_own" on public.drafts;
create policy "drafts_insert_own" on public.drafts
for insert with check ((select auth.uid()) = user_id);

drop policy if exists "drafts_update_own" on public.drafts;
create policy "drafts_update_own" on public.drafts
for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "drafts_delete_own" on public.drafts;
create policy "drafts_delete_own" on public.drafts
for delete using ((select auth.uid()) = user_id);

drop policy if exists "draft_products_select_own" on public.draft_products;
create policy "draft_products_select_own" on public.draft_products
for select using ((select auth.uid()) = user_id);

drop policy if exists "draft_products_insert_own" on public.draft_products;
create policy "draft_products_insert_own" on public.draft_products
for insert with check ((select auth.uid()) = user_id);

drop policy if exists "draft_products_update_own" on public.draft_products;
create policy "draft_products_update_own" on public.draft_products
for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "draft_products_delete_own" on public.draft_products;
create policy "draft_products_delete_own" on public.draft_products
for delete using ((select auth.uid()) = user_id);

drop policy if exists "publish_checklists_select_own" on public.publish_checklists;
create policy "publish_checklists_select_own" on public.publish_checklists
for select using ((select auth.uid()) = user_id);

drop policy if exists "publish_checklists_insert_own" on public.publish_checklists;
create policy "publish_checklists_insert_own" on public.publish_checklists
for insert with check ((select auth.uid()) = user_id);

drop policy if exists "publish_checklists_update_own" on public.publish_checklists;
create policy "publish_checklists_update_own" on public.publish_checklists
for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "publish_checklists_delete_own" on public.publish_checklists;
create policy "publish_checklists_delete_own" on public.publish_checklists
for delete using ((select auth.uid()) = user_id);

drop policy if exists "draft_feedback_select_own" on public.draft_feedback;
create policy "draft_feedback_select_own" on public.draft_feedback
for select using ((select auth.uid()) = user_id);

drop policy if exists "draft_feedback_insert_own" on public.draft_feedback;
create policy "draft_feedback_insert_own" on public.draft_feedback
for insert with check ((select auth.uid()) = user_id);

drop policy if exists "draft_feedback_update_own" on public.draft_feedback;
create policy "draft_feedback_update_own" on public.draft_feedback
for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "draft_feedback_delete_own" on public.draft_feedback;
create policy "draft_feedback_delete_own" on public.draft_feedback
for delete using ((select auth.uid()) = user_id);
