import { getAdminSupabase } from "./supabase/server";
import { planForUser, type ProductPlan } from "./entitlements";
import { STORY_LIMITS } from "./shared/plans";

export interface QuotaState {
  isAnonymous: boolean;
  plan: ProductPlan;
  used: number;
  max: number;
  remaining: number;
  blocked: boolean;
}

export function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function quotaFor(userId: string, isAnonymous: boolean): Promise<QuotaState> {
  const plan = await planForUser(userId, isAnonymous);
  const { count, error } = await getAdminSupabase().from("jobs")
    .select("id", { count: "exact", head: true }).eq("user_id", userId)
    .gte("created_at", monthStart()).not("pipeline_state->>storyLimit", "is", null).neq("status", "failed");
  if (error || count === null) throw new Error("Cannot read monthly usage");
  return monthlyUsage(plan, isAnonymous, count);
}

export function monthlyUsage(plan: ProductPlan, isAnonymous: boolean, used: number): QuotaState {
  const max = STORY_LIMITS[plan];
  return { plan, isAnonymous, used, max, remaining: Math.max(0, max - used), blocked: used >= max };
}

export function limitResponse(quota: QuotaState) {
  return Response.json({
    error: quota.plan === "pro" ? "pro_limit_reached" : "free_limit_reached",
    message: `You've used all ${quota.max} stories this month.`,
    quota,
  }, { status: 402 });
}
