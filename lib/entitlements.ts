import { LOCAL_MODE } from "./localMode";
import { SOCIAL_TEMPLATES } from "./shared/socialTemplates";
import { COLOR_DIAGRAM_IDS } from "./shared/diagramPalettes";
import type { TemplateId } from "./shared/schemas";
import { getOrCreateUser, getAdminSupabase } from "./supabase/server";
import { PRO_FEATURES_ENABLED } from "./featureFlags";

export type ProductPlan = "free" | "pro";
export interface Entitlement { plan: ProductPlan; isAnonymous: boolean; }

// The strongest social-native system must be available in the core product;
// visual quality is not an upsell. Legacy starter looks remain accessible for
// existing explainers and experimentation.
export const FREE_TEMPLATES = new Set<TemplateId>([
  ...SOCIAL_TEMPLATES, ...COLOR_DIAGRAM_IDS,
  "swiss-poster", "adaptive-editorial", "editorial-report", "modern-technical",
  "data-story", "bold-social", "tachyon", "sticky-notes", "highlighter-reader",
]);

export async function currentEntitlement(): Promise<Entitlement> {
  const { userId, isAnonymous } = await getOrCreateUser();
  return { plan: await planForUser(userId, isAnonymous), isAnonymous };
}

export async function planForUser(userId: string, isAnonymous: boolean): Promise<ProductPlan> {
  if (LOCAL_MODE || (!isAnonymous && userId && userId === process.env.READOPP_OWNER_ID)) return "pro";
  if (isAnonymous) return "free";
  const supabase = getAdminSupabase();
  const { data, error } = await supabase.from("user_entitlements").select("plan, expires_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Cannot read subscription");
  const row = data as { plan?: string; expires_at?: string | null } | null;
  const active = !row?.expires_at || new Date(row.expires_at).getTime() > Date.now();
  return row?.plan === "pro" && active ? "pro" : "free";
}

export function canUseTemplate(plan: ProductPlan, template: TemplateId): boolean {
  return !PRO_FEATURES_ENABLED || plan === "pro" || FREE_TEMPLATES.has(template);
}

export const proRequired = (feature: string) => ({ error: "pro_required", message: `${feature} is included with Readopp Pro.` });
