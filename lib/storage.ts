"use client";

import type { DraftPost, OnboardingProfile, Product } from "./types";

const keys = {
  profile: "pickly_onboarding_profile",
  products: "pickly_products",
  drafts: "pickly_drafts",
  checklist: "pickly_publish_checklist"
};

function canUseStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  if (!canUseStorage()) {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getProfile() {
  return readJson<OnboardingProfile | null>(keys.profile, null);
}

export function saveProfile(profile: OnboardingProfile) {
  writeJson(keys.profile, profile);
}

export function getProducts() {
  return readJson<Product[]>(keys.products, []);
}

export function saveProducts(products: Product[]) {
  writeJson(keys.products, products);
}

export function getDrafts() {
  return readJson<DraftPost[]>(keys.drafts, []);
}

export function saveDraft(draft: DraftPost) {
  const current = getDrafts();
  writeJson(keys.drafts, [draft, ...current].slice(0, 8));
}

export function getLatestDraft() {
  return getDrafts()[0] ?? null;
}

export function getChecklistState(length: number) {
  const saved = readJson<boolean[]>(keys.checklist, []);
  return Array.from({ length }, (_, index) => Boolean(saved[index]));
}

export function saveChecklistState(values: boolean[]) {
  writeJson(keys.checklist, values);
}
