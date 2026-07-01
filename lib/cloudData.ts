"use client";

import type { User } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/config";
import {
  getChecklistState,
  getDrafts,
  getProducts,
  getProfile,
  saveChecklistState as saveLocalChecklistState,
  saveDraft as saveLocalDraft,
  saveProducts as saveLocalProducts,
  saveProfile as saveLocalProfile
} from "./storage";
import type { DraftPost, OnboardingProfile, Product } from "./types";

type ProductRow = {
  id: string;
  legacy_id: string | null;
  title: string;
  original_url: string;
  affiliate_url: string;
  price_memo: string;
  review_memo: string;
  rating_memo: string;
  note: string;
  image_url: string | null;
  imported_from: string | null;
  imported_at: string | null;
  created_at: string;
};

type DraftRow = {
  id: string;
  legacy_id: string | null;
  topic: string;
  title_candidates: string[];
  body: string;
  prompt: string | null;
  prompt_preset: DraftPost["promptPreset"] | null;
  created_at: string;
};

type DraftProductRow = {
  draft_id: string;
  product_id: string;
  position: number;
};

type ProfileRow = {
  id: string;
  email: string | null;
  channel: string | null;
  niche: string | null;
  daily_time: string | null;
  experience: string | null;
};

export interface PicklyCloudData {
  profile: OnboardingProfile | null;
  products: Product[];
  drafts: DraftPost[];
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string) {
  return uuidPattern.test(value);
}

function migrationKey(userId: string) {
  return `pickly_supabase_migrated_${userId}`;
}

function canUseStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function getMigrated(userId: string) {
  return canUseStorage() && window.localStorage.getItem(migrationKey(userId)) === "true";
}

function setMigrated(userId: string) {
  if (canUseStorage()) {
    window.localStorage.setItem(migrationKey(userId), "true");
  }
}

function productToRow(userId: string, product: Product) {
  return {
    ...(isUuid(product.id) ? { id: product.id } : { legacy_id: product.id }),
    user_id: userId,
    title: product.title,
    original_url: product.originalUrl,
    affiliate_url: product.affiliateUrl,
    price_memo: product.priceMemo,
    review_memo: product.reviewMemo,
    rating_memo: product.ratingMemo,
    note: product.note,
    image_url: product.imageUrl ?? null,
    imported_from: product.importedFrom ?? null,
    imported_at: product.importedAt ?? null,
    created_at: product.createdAt
  };
}

function rowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    title: row.title,
    originalUrl: row.original_url,
    affiliateUrl: row.affiliate_url,
    priceMemo: row.price_memo,
    reviewMemo: row.review_memo,
    ratingMemo: row.rating_memo,
    note: row.note,
    imageUrl: row.image_url ?? undefined,
    importedFrom: row.imported_from ?? undefined,
    importedAt: row.imported_at ?? undefined,
    createdAt: row.created_at
  };
}

function profileToRow(user: User, profile: OnboardingProfile) {
  return {
    id: user.id,
    email: user.email ?? null,
    channel: profile.channel,
    niche: profile.niche,
    daily_time: profile.dailyTime,
    experience: profile.experience
  };
}

function rowToProfile(row: ProfileRow | null): OnboardingProfile | null {
  if (!row?.channel || !row.niche || !row.daily_time || !row.experience) {
    return null;
  }

  return {
    channel: row.channel as OnboardingProfile["channel"],
    niche: row.niche as OnboardingProfile["niche"],
    dailyTime: row.daily_time as OnboardingProfile["dailyTime"],
    experience: row.experience as OnboardingProfile["experience"]
  };
}

function draftToRow(userId: string, draft: DraftPost, source: "template" | "openai" | "manual" | "sample" = "template") {
  return {
    ...(isUuid(draft.id) ? { id: draft.id } : { legacy_id: draft.id }),
    user_id: userId,
    topic: draft.topic,
    title_candidates: draft.titleCandidates,
    selected_title: draft.titleCandidates[0] ?? null,
    body: draft.body,
    prompt: draft.prompt ?? null,
    prompt_preset: draft.promptPreset ?? null,
    source,
    status: "draft",
    created_at: draft.createdAt
  };
}

function rowToDraft(row: DraftRow, productIds: string[]): DraftPost {
  return {
    id: row.id,
    topic: row.topic,
    productIds,
    titleCandidates: row.title_candidates,
    body: row.body,
    prompt: row.prompt ?? undefined,
    promptPreset: row.prompt_preset ?? undefined,
    createdAt: row.created_at
  };
}

export async function getCurrentUser() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

export async function loadPicklyCloudData(userId: string): Promise<PicklyCloudData> {
  const supabase = createSupabaseBrowserClient();

  const [profileResult, productsResult, draftsResult, draftProductsResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("products").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("drafts").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    supabase.from("draft_products").select("draft_id, product_id, position").eq("user_id", userId).order("position", { ascending: true })
  ]);

  if (profileResult.error) throw profileResult.error;
  if (productsResult.error) throw productsResult.error;
  if (draftsResult.error) throw draftsResult.error;
  if (draftProductsResult.error) throw draftProductsResult.error;

  const draftProductsByDraft = new Map<string, string[]>();
  ((draftProductsResult.data ?? []) as DraftProductRow[]).forEach((row) => {
    const current = draftProductsByDraft.get(row.draft_id) ?? [];
    current[row.position] = row.product_id;
    draftProductsByDraft.set(row.draft_id, current);
  });

  return {
    profile: rowToProfile(profileResult.data as ProfileRow | null),
    products: ((productsResult.data ?? []) as ProductRow[]).map(rowToProduct),
    drafts: ((draftsResult.data ?? []) as DraftRow[]).map((draft) =>
      rowToDraft(draft, (draftProductsByDraft.get(draft.id) ?? []).filter(Boolean))
    )
  };
}

export async function saveProfileToSupabase(user: User, profile: OnboardingProfile) {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("profiles").upsert(profileToRow(user, profile), { onConflict: "id" });
  if (error) throw error;
}

export async function upsertProductToSupabase(userId: string, product: Product) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("products")
    .upsert(productToRow(userId, product), {
      onConflict: isUuid(product.id) ? "id" : "user_id,legacy_id"
    })
    .select("*")
    .single();

  if (error) throw error;
  return rowToProduct(data as ProductRow);
}

export async function deleteProductFromSupabase(userId: string, productId: string) {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("products").delete().eq("user_id", userId).eq("id", productId);
  if (error) throw error;
}

export async function saveDraftToSupabase(
  userId: string,
  draft: DraftPost,
  source: "template" | "openai" | "manual" | "sample" = "template"
) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("drafts")
    .upsert(draftToRow(userId, draft, source), {
      onConflict: isUuid(draft.id) ? "id" : "user_id,legacy_id"
    })
    .select("*")
    .single();

  if (error) throw error;

  const savedDraft = data as DraftRow;
  await supabase.from("draft_products").delete().eq("user_id", userId).eq("draft_id", savedDraft.id);

  const productIds = draft.productIds.filter(isUuid);
  if (productIds.length > 0) {
    const { error: productsError } = await supabase.from("draft_products").insert(
      productIds.map((productId, position) => ({
        draft_id: savedDraft.id,
        product_id: productId,
        user_id: userId,
        position
      }))
    );

    if (productsError) throw productsError;
  }

  return rowToDraft(savedDraft, productIds);
}

export async function loadChecklistFromSupabase(userId: string, length: number) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.from("publish_checklists").select("values").eq("user_id", userId).eq("scope", "global").maybeSingle();

  if (error) throw error;

  const values = Array.isArray(data?.values) ? (data.values as boolean[]) : [];
  return Array.from({ length }, (_, index) => Boolean(values[index]));
}

export async function saveChecklistToSupabase(userId: string, values: boolean[]) {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("publish_checklists").upsert(
    {
      user_id: userId,
      scope: "global",
      values
    },
    { onConflict: "user_id,scope" }
  );

  if (error) throw error;
}

export async function migrateLocalDataToSupabase(user: User, checklistLength: number) {
  if (getMigrated(user.id)) {
    return false;
  }

  const profile = getProfile();
  const products = getProducts();
  const drafts = getDrafts();
  const checklist = getChecklistState(checklistLength);

  if (profile) {
    await saveProfileToSupabase(user, profile);
  }

  const productIdMap = new Map<string, string>();
  for (const product of products) {
    const saved = await upsertProductToSupabase(user.id, product);
    productIdMap.set(product.id, saved.id);
  }

  for (const draft of drafts) {
    await saveDraftToSupabase(user.id, {
      ...draft,
      productIds: draft.productIds.map((productId) => productIdMap.get(productId) ?? productId).filter(isUuid)
    });
  }

  if (checklist.some(Boolean)) {
    await saveChecklistToSupabase(user.id, checklist);
  }

  setMigrated(user.id);
  return Boolean(profile || products.length > 0 || drafts.length > 0 || checklist.some(Boolean));
}

export function saveProfileLocally(profile: OnboardingProfile) {
  saveLocalProfile(profile);
}

export function saveProductsLocally(products: Product[]) {
  saveLocalProducts(products);
}

export function saveDraftLocally(draft: DraftPost) {
  saveLocalDraft(draft);
}

export function saveChecklistLocally(values: boolean[]) {
  saveLocalChecklistState(values);
}
