export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          channel: string | null;
          niche: string | null;
          daily_time: string | null;
          experience: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          channel?: string | null;
          niche?: string | null;
          daily_time?: string | null;
          experience?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
      };
      products: {
        Row: {
          id: string;
          user_id: string;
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
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          legacy_id?: string | null;
          title: string;
          original_url?: string;
          affiliate_url?: string;
          price_memo?: string;
          review_memo?: string;
          rating_memo?: string;
          note?: string;
          image_url?: string | null;
          imported_from?: string | null;
          imported_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
      };
      drafts: {
        Row: {
          id: string;
          user_id: string;
          legacy_id: string | null;
          topic: string;
          title_candidates: string[];
          selected_title: string | null;
          body: string;
          prompt: string | null;
          prompt_preset: "single-product" | "comparison" | null;
          source: "template" | "openai" | "manual" | "sample";
          status: "draft" | "copied" | "published" | "archived";
          published_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          legacy_id?: string | null;
          topic: string;
          title_candidates?: string[];
          selected_title?: string | null;
          body: string;
          prompt?: string | null;
          prompt_preset?: "single-product" | "comparison" | null;
          source?: "template" | "openai" | "manual" | "sample";
          status?: "draft" | "copied" | "published" | "archived";
          published_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["drafts"]["Insert"]>;
      };
      draft_products: {
        Row: {
          draft_id: string;
          product_id: string;
          user_id: string;
          position: number;
          created_at: string;
        };
        Insert: {
          draft_id: string;
          product_id: string;
          user_id: string;
          position?: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["draft_products"]["Insert"]>;
      };
      publish_checklists: {
        Row: {
          id: string;
          user_id: string;
          draft_id: string | null;
          scope: string;
          values: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          draft_id?: string | null;
          scope?: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["publish_checklists"]["Insert"]>;
      };
      draft_feedback: {
        Row: {
          id: string;
          user_id: string;
          draft_id: string | null;
          rating: "ready" | "stiff" | "natural" | "search" | "shorter" | "detail" | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          draft_id?: string | null;
          rating?: "ready" | "stiff" | "natural" | "search" | "shorter" | "detail" | null;
          note?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["draft_feedback"]["Insert"]>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
