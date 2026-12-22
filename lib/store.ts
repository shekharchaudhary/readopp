import { LOCAL_MODE, LOCAL_OWNER } from "./localMode";
import * as local from "./localStore";
import { createHash, randomUUID } from "node:crypto";
import {
  ExplainerSchema,
  type AudienceLevel,
  type BrandStyle,
  type PublishingGoal,
  type BrandKit,
  type Explainer,
  type PanelPatch,
  type Job,
  type JobError,
  type JobStatus,
  type EditorialBrief,
  type VoiceProfileId,
  type TokenUsage,
} from "./shared/schemas";
import { designCacheKey, type SocialTemplate } from "./shared/socialTemplates";
import type { StreamEvent, StreamEventInput } from "./events";
import { getAdminSupabase, getServerSupabase } from "./supabase/server";
import { sanitizePanelContent } from "./render/contentSafety";
import { setPanelColors, type StoryColors } from "./shared/storyColors";

/**
 * Jobs + SSE event log live in Postgres so they survive serverless
 * instance boundaries (Vercel Fluid Compute can route a job's POST and
 * its follow-up SSE subscribe to different processes). Explainers also
 * persist in Postgres. Nothing critical is in process memory anymore.
 */

export function cacheKeyFor(
  url: string,
  audienceLevel: AudienceLevel,
  style: BrandStyle = "editorial",
  publishingGoal: PublishingGoal = "teach",
  voiceProfileId: VoiceProfileId = "clear_expert"
): string {
  return createHash("sha256")
    .update(`${url}::${audienceLevel}::${style}::${publishingGoal}::${voiceProfileId}`)
    .digest("hex")
    .slice(0, 16);
}

// ---------- Jobs (Supabase) ----------

interface JobRow {
  id: string;
  user_id: string;
  url: string;
  audience_level: string;
  publishing_goal?: string | null;
  voice_profile_id?: string | null;
  status: string;
  style?: string | null;
  cache_key: string;
  progress: unknown;
  usage: unknown;
  error: unknown;
  explainer_id: string | null;
  explainer: unknown;
  editorial_brief?: unknown;
  pipeline_state?: unknown;
  brief_approved?: boolean | null;
  created_at: string;
  updated_at: string;
}

function rowToJob(row: JobRow): Job & { userId: string } {
  return {
    id: row.id,
    url: row.url,
    audienceLevel: row.audience_level as AudienceLevel,
    style: (row.style as BrandStyle | null) ?? "editorial",
    publishingGoal: (row.publishing_goal as PublishingGoal | null) ?? "teach",
    voiceProfileId: (row.voice_profile_id as VoiceProfileId | null) ?? "clear_expert",
    status: row.status as JobStatus,
    cacheKey: row.cache_key,
    progress:
      (row.progress as { ts: string; note: string }[] | null) ?? [],
    usage: (row.usage as TokenUsage | null) ?? undefined,
    error: (row.error as JobError | null) ?? undefined,
    explainerId: row.explainer_id ?? undefined,
    explainer: (row.explainer as Explainer | null) ?? undefined,
    editorialBrief: (row.editorial_brief as EditorialBrief | null) ?? undefined,
    pipelineState: (row.pipeline_state as Job["pipelineState"] | null) ?? undefined,
    briefApproved: row.brief_approved ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    userId: row.user_id,
  };
}

export class StoryLimitError extends Error {}

export async function createJob(input: {
  storyLimit?: number | null;
  url: string;
  audienceLevel: AudienceLevel;
  userId: string;
  /** Deck-level visual style; defaults to editorial. */
  style?: BrandStyle;
  socialTemplate?: SocialTemplate;
  publishingGoal?: PublishingGoal;
  voiceProfileId?: VoiceProfileId;
  /** Optional explicit cache key (e.g. file-hash for PDF uploads). Defaults to url+audience+style hash. */
  cacheKey?: string;
}): Promise<Job & { userId: string }> {
  const style = input.style ?? "editorial";
  const publishingGoal = input.publishingGoal ?? "teach";
  const voiceProfileId = input.voiceProfileId ?? "clear_expert";
  const cacheKey = input.cacheKey ?? designCacheKey(cacheKeyFor(input.url, input.audienceLevel, style, publishingGoal, voiceProfileId), input.socialTemplate);
  if (LOCAL_MODE) return local.newJob({
    url: input.url, audienceLevel: input.audienceLevel, style, publishingGoal, voiceProfileId, cacheKey,
    pipelineState: input.socialTemplate ? { socialTemplate: input.socialTemplate } : undefined,
  });
  const admin = getAdminSupabase();
  const row = {
    user_id: input.userId,
    url: input.url,
    audience_level: input.audienceLevel,
    style,
    publishing_goal: publishingGoal,
    voice_profile_id: voiceProfileId,
    status: "queued",
    ...((input.storyLimit != null || input.socialTemplate) && {
      pipeline_state: { storyLimit: input.storyLimit, socialTemplate: input.socialTemplate },
    }),
    cache_key: cacheKey,
    progress: [],
    usage: { inputTokens: 0, outputTokens: 0, calls: 0 },
  } as unknown as never;
  const { data, error } = await admin
    .from("jobs")
    .insert(row)
    .select("*")
    .maybeSingle();
  if (error?.code === "RP402") throw new StoryLimitError();
  if (error || !data) {
    throw new Error(`Failed to create job: ${error?.message ?? "no row"}`);
  }
  return rowToJob(data as JobRow);
}

export async function getJob(
  id: string
): Promise<(Job & { userId?: string }) | undefined> {
  if (LOCAL_MODE) return local.jobById(id);
  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from("jobs")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return undefined;
  return rowToJob(data as JobRow);
}

export async function updateJob(
  id: string,
  patch: Partial<Job>
): Promise<Job | undefined> {
  if (LOCAL_MODE) return local.patchJob(id, patch);
  const admin = getAdminSupabase();
  const row: Record<string, unknown> = {};
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.progress !== undefined) row.progress = patch.progress;
  if (patch.usage !== undefined) row.usage = patch.usage;
  if (patch.error !== undefined) row.error = patch.error;
  if (patch.explainerId !== undefined) row.explainer_id = patch.explainerId;
  if (patch.explainer !== undefined) row.explainer = patch.explainer;
  if (patch.editorialBrief !== undefined) row.editorial_brief = patch.editorialBrief;
  if (patch.pipelineState !== undefined) row.pipeline_state = patch.pipelineState;
  if (patch.briefApproved !== undefined) row.brief_approved = patch.briefApproved;
  // updated_at is bumped by the row-level trigger.
  const { data, error } = await admin
    .from("jobs")
    .update(row as unknown as never)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error || !data) return undefined;
  return rowToJob(data as JobRow);
}

export async function setJobStatus(
  id: string,
  status: JobStatus
): Promise<Job | undefined> {
  return updateJob(id, { status });
}

export async function appendProgress(
  id: string,
  note: string
): Promise<Job | undefined> {
  // Two-RTT read-modify-write. Only one writer per job (the orchestrator),
  // so there's no append race.
  const existing = await getJob(id);
  if (!existing) return undefined;
  const next = [...existing.progress, { ts: new Date().toISOString(), note }];
  return updateJob(id, { progress: next });
}

export async function addUsage(
  id: string,
  delta: TokenUsage
): Promise<Job | undefined> {
  const existing = await getJob(id);
  if (!existing) return undefined;
  const base = existing.usage ?? {
    inputTokens: 0,
    outputTokens: 0,
    calls: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
  };
  const next: TokenUsage = {
    inputTokens: base.inputTokens + (delta.inputTokens ?? 0),
    outputTokens: base.outputTokens + (delta.outputTokens ?? 0),
    calls: base.calls + (delta.calls ?? 0),
    cacheReadTokens:
      (base.cacheReadTokens ?? 0) + (delta.cacheReadTokens ?? 0),
    cacheCreationTokens:
      (base.cacheCreationTokens ?? 0) + (delta.cacheCreationTokens ?? 0),
  };
  return updateJob(id, { usage: next });
}

export async function failJob(
  id: string,
  error: JobError
): Promise<Job | undefined> {
  return updateJob(id, { status: "failed", error });
}

/**
 * Persist the finished explainer and mark the job complete with an inline
 * copy so /api/jobs/:id can be a single-RTT read.
 */
export async function completeJob(
  id: string,
  explainer: Explainer
): Promise<Job | undefined> {
  const job = await getJob(id);
  if (!job) return undefined;
  const userId = job.userId;
  if (!userId) {
    throw new Error(`Job ${id} has no userId — cannot persist explainer.`);
  }
  await insertExplainer(explainer, {
    userId,
    cacheKey: job.cacheKey,
    jobId: id,
  });
  return updateJob(id, {
    status: "completed",
    // A second request can populate the cache between enqueue and execution.
    ...(job.pipelineState?.storyLimit && explainer.jobId !== id && {
      pipelineState: { ...job.pipelineState, storyLimit: undefined },
    }),
    explainerId: explainer.id,
    explainer,
  });
}

// ---------- Explainers (Supabase) ----------

// ---------- Brand kit (Phase 8 week 4) ----------

interface BrandKitRow {
  user_id: string;
  color: string | null;
  font: string | null;
  logo_url: string | null;
  author_name: string | null;
  author_headline: string | null;
  updated_at: string;
}

/** Returns the user's brand kit, or null when they haven't set one. */
export async function getBrandKit(userId: string): Promise<BrandKit | null> {
  if (LOCAL_MODE) return local.brandKit();
  const supabase = getServerSupabase();
  const { data, error } = await supabase
    .from("brand_kits")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return rowToBrandKit(data as BrandKitRow);
}

/** Insert-or-update the user's brand kit. */
export async function upsertBrandKit(
  userId: string,
  patch: Partial<BrandKit>
): Promise<
  | { ok: true; brandKit: BrandKit }
  | { ok: false; reason: "missing_table" | "rls_or_other"; message: string }
> {
  if (LOCAL_MODE) return local.saveBrand(patch);
  const supabase = getServerSupabase();
  const row = {
    user_id: userId,
    color: patch.color ?? null,
    font: patch.font ?? null,
    logo_url: patch.logoUrl ?? null,
    author_name: patch.authorName ?? null,
    author_headline: patch.authorHeadline ?? null,
    updated_at: new Date().toISOString(),
  } as unknown as never;
  const { data, error } = await supabase
    .from("brand_kits")
    .upsert(row, { onConflict: "user_id" })
    .select("*")
    .maybeSingle();
  if (error || !data) {
    // eslint-disable-next-line no-console
    console.warn("[readopp] upsertBrandKit failed", error);
    const message = error?.message ?? "Unknown Supabase error.";
    // "Could not find the table 'public.brand_kits'" → the migration hasn't
    // been applied. Surface this distinctly so the UI can guide the user
    // (or the developer setting up a fresh environment).
    const missingTable = /schema cache|brand_kits/i.test(message);
    return {
      ok: false,
      reason: missingTable ? "missing_table" : "rls_or_other",
      message,
    };
  }
  return { ok: true, brandKit: rowToBrandKit(data as BrandKitRow) };
}

function rowToBrandKit(row: BrandKitRow): BrandKit {
  return {
    color: row.color ?? undefined,
    font: (row.font as BrandKit["font"]) ?? undefined,
    logoUrl: row.logo_url ?? undefined,
    authorName: row.author_name ?? undefined,
    authorHeadline: row.author_headline ?? undefined,
    updatedAt: row.updated_at,
  };
}

interface ExplainerRow {
  id: string;
  user_id: string;
  job_id: string;
  url: string;
  audience_level: string;
  publishing_goal?: string | null;
  voice_profile_id?: string | null;
  cache_key: string;
  title: string;
  summary: string;
  panels: unknown;
  usage: unknown;
  social_pack: unknown;
  template: string | null;
  resume_doc: unknown;
  evidence_map?: unknown;
  created_at: string;
  updated_at: string;
}

function rowToExplainer(row: ExplainerRow): Explainer {
  const parsed = ExplainerSchema.safeParse({
    id: row.id,
    jobId: row.job_id,
    url: row.url,
    title: row.title,
    summary: row.summary,
    audienceLevel: row.audience_level,
    publishingGoal: row.publishing_goal ?? "teach",
    voiceProfileId: (row.voice_profile_id as VoiceProfileId | null) ?? "clear_expert",
    panels: Array.isArray(row.panels) ? row.panels.map((panel) => ({ ...panel, content: typeof panel.content === "string" ? sanitizePanelContent(panel.content) : panel.content })) : row.panels,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    socialPack: row.social_pack ?? undefined,
    template: row.template ?? undefined,
    resumeDoc: row.resume_doc ?? undefined,
    evidenceMap: row.evidence_map ?? undefined,
  });
  if (!parsed.success) {
    throw new Error(
      `Stored explainer ${row.id} failed schema parse: ${parsed.error.issues[0]?.message}`
    );
  }
  return parsed.data;
}

function explainerRow(
  explainer: Explainer,
  meta: { userId: string; cacheKey: string; jobId: string }
) {
  // We don't run supabase-gen-types in CI, so the client infers row shape
  // as `never`. Cast the payload through `unknown` to keep type-safety
  // localised to the Explainer + meta inputs.
  return {
    id: explainer.id,
    user_id: meta.userId,
    job_id: meta.jobId,
    url: explainer.url,
    audience_level: explainer.audienceLevel,
    publishing_goal: explainer.publishingGoal,
    voice_profile_id: explainer.voiceProfileId,
    cache_key: meta.cacheKey,
    title: explainer.title,
    summary: explainer.summary,
    panels: explainer.panels,
    social_pack: explainer.socialPack ?? null,
    template: explainer.template ?? null,
    resume_doc: explainer.resumeDoc ?? null,
    evidence_map: explainer.evidenceMap ?? null,
  } as unknown as never;
}

async function insertExplainer(
  explainer: Explainer,
  meta: { userId: string; cacheKey: string; jobId: string }
): Promise<void> {
  if (LOCAL_MODE) return local.insertStory(explainer, meta.cacheKey);
  const admin = getAdminSupabase();
  const row = explainerRow(explainer, meta);
  // Upsert (not insert) so the cache-hit path works: when a user
  // re-submits a URL they already have an explainer for, completeJob
  // calls us with the cached explainer's existing id. A plain insert
  // hits explainers_pkey; upsert preserves the original row and bumps
  // the joining job_id so the new job has a valid foreign-key target.
  const { error } = await admin
    .from("explainers")
    .upsert(row, { onConflict: "id" });
  if (error) {
    throw new Error(`Failed to persist explainer ${explainer.id}: ${error.message}`);
  }
}

/** Insert a separate owner-scoped story without changing generation cache hits. */
export async function insertDesignCopy(story: Explainer, userId: string) {
  const id = randomUUID();
  if (LOCAL_MODE) {
    const now = new Date().toISOString();
    local.insertStory({ ...story, id, createdAt: now, updatedAt: now }, "copy:" + id);
    return id;
  }
  const row = explainerRow({ ...story, id }, { userId, jobId: story.jobId, cacheKey: `copy:${id}` });
  const { error } = await getServerSupabase().from("explainers").insert(row);
  if (error) throw new Error("Unable to save a copy.");
  return id;
}

/**
 * Find a previously-generated explainer for the same (user, url, audience).
 * Per-user so an edit one user made doesn't leak to another.
 */
export async function findCachedExplainer(
  userId: string,
  cacheKey: string,
  socialTemplate?: SocialTemplate
): Promise<Explainer | undefined> {
  if (LOCAL_MODE) {
    const story = local.cachedStory(cacheKey);
    return socialTemplate && story?.template !== socialTemplate ? undefined : story;
  }
  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from("explainers")
    .select("*")
    .eq("user_id", userId)
    .eq("cache_key", cacheKey)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return undefined;
  try {
    const story = rowToExplainer(data as ExplainerRow);
    // The owner may have switched designs after generation. Preserve that story.
    return socialTemplate && story.template !== socialTemplate ? undefined : story;
  } catch {
    return undefined;
  }
}

/** Server client uses the private workspace and row owner policies. */
export async function getExplainer(id: string, ownerId?: string): Promise<Explainer | undefined> {
  if (LOCAL_MODE) return ownerId && ownerId !== LOCAL_OWNER ? undefined : local.storyById(id);
  const supabase = getServerSupabase();
  let query = supabase.from("explainers").select("*").eq("id", id);
  if (ownerId) query = query.eq("user_id", ownerId);
  const { data, error } = await query.maybeSingle();
  if (error || !data) return undefined;
  try {
    return rowToExplainer(data as ExplainerRow);
  } catch {
    return undefined;
  }
}

/** Versioned writes also protect long-running panel regenerations from stale edits. */
export async function savePanels(id: string, panels: Explainer["panels"], version?: string) {
  if (LOCAL_MODE) return local.patchStory(id, { panels }, version);
  let query = getServerSupabase().from("explainers").update({ panels }).eq("id", id);
  if (version) query = query.eq("updated_at", version);
  const { data, error } = await query.select("*").maybeSingle();
  if (error) throw new Error("Unable to save panels.");
  return data ? rowToExplainer(data as ExplainerRow) : undefined;
}

export async function saveSocialPack(id: string, socialPack: Explainer["socialPack"]) {
  if (LOCAL_MODE) return local.patchStory(id, { socialPack });
  const { data, error } = await getServerSupabase().from("explainers")
    .update({ social_pack: socialPack, updated_at: new Date().toISOString() })
    .eq("id", id).select("*").maybeSingle();
  if (error) throw new Error("Unable to save caption.");
  return data ? rowToExplainer(data as ExplainerRow) : undefined;
}

/**
 * Patch a single panel's editable fields. RLS enforces ownership — a request
 * from a non-owner will simply update 0 rows.
 */
export async function updatePanel(
  explainerId: string,
  sectionId: string,
  patch: PanelPatch
): Promise<Explainer | undefined> {
  const existing = await getExplainer(explainerId);
  if (!existing) return undefined;
  const i = existing.panels.findIndex((p) => p.sectionId === sectionId);
  if (i === -1) return undefined;

  const panel = existing.panels[i];
  const nextPanel = {
    ...panel,
    heading: patch.heading !== undefined ? patch.heading : panel.heading,
    caption: patch.caption !== undefined ? patch.caption : panel.caption,
    content: patch.content !== undefined ? patch.content : panel.content,
    themeColor:
      patch.themeColor !== undefined ? patch.themeColor ?? undefined : panel.themeColor,
    layoutVariant:
      patch.layoutVariant !== undefined
        ? patch.layoutVariant
        : panel.layoutVariant,
    copyOverrides:
      patch.copyOverrides !== undefined
        ? patch.copyOverrides ?? undefined
        : panel.copyOverrides,
    // Lock the panel as edited once content is patched, so future
    // template re-renders don't blow away hand-edits.
    edited:
      patch.content !== undefined ||
      (patch.copyOverrides !== undefined && patch.copyOverrides !== null)
        ? true
        : panel.edited ?? false,
  };
  const nextPanels = existing.panels.slice();
  nextPanels[i] = nextPanel;

  return savePanels(explainerId, nextPanels, existing.updatedAt ?? existing.createdAt);
}

/**
 * Reorder the panels of an explainer. `order` is the full list of
 * sectionIds in the desired order; it must be a permutation of the
 * existing panel ids (no adds, no drops). Returns the updated explainer
 * or undefined when the explainer doesn't exist / the user isn't the
 * owner / the order doesn't match the current panel set.
 */
export async function reorderPanels(
  explainerId: string,
  order: string[]
): Promise<Explainer | undefined> {
  const existing = await getExplainer(explainerId);
  if (!existing) return undefined;

  const byId = new Map(existing.panels.map((p) => [p.sectionId, p]));
  if (order.length !== existing.panels.length) return undefined;
  if (!order.every((id) => byId.has(id))) return undefined;
  // Permutation check — order has same count + ids exist in byId, so any
  // duplicate id in `order` means a missing id is implicit. Reject.
  if (new Set(order).size !== order.length) return undefined;

  const nextPanels = order.map((id) => byId.get(id)!);

  return savePanels(explainerId, nextPanels, existing.updatedAt ?? existing.createdAt);
}

/**
 * Remove a single panel. Refuses to remove the last panel (an explainer
 * must have at least one). Returns the updated explainer.
 */
export async function deletePanel(
  explainerId: string,
  sectionId: string
): Promise<Explainer | undefined> {
  const existing = await getExplainer(explainerId);
  if (!existing) return undefined;
  const nextPanels = existing.panels.filter((p) => p.sectionId !== sectionId);
  if (nextPanels.length === existing.panels.length) return undefined;
  if (nextPanels.length < 1) return undefined;

  return savePanels(explainerId, nextPanels, existing.updatedAt ?? existing.createdAt);
}

/**
 * Insert a blank panel after `afterSectionId`, or at the beginning when no
 * anchor is supplied. A stale/missing anchor falls back to the end. The blank
 * ships with a minimal placeholder
 * SVG and is marked `edited: true` so future template re-runs don't
 * overwrite it.
 */
export async function insertBlankPanel(
  explainerId: string,
  afterSectionId?: string
): Promise<{ explainer: Explainer; sectionId: string } | undefined> {
  const existing = await getExplainer(explainerId);
  if (!existing) return undefined;

  const newPanel = { ...buildBlankPanel(), storyColors: existing.panels[0]?.storyColors };
  const nextPanels = existing.panels.slice();
  const insertAt = afterSectionId
    ? nextPanels.findIndex((p) => p.sectionId === afterSectionId)
    : -1;
  if (!afterSectionId) nextPanels.unshift(newPanel);
  else if (insertAt >= 0) nextPanels.splice(insertAt + 1, 0, newPanel);
  else nextPanels.push(newPanel);

  const explainer = await savePanels(explainerId, nextPanels, existing.updatedAt ?? existing.createdAt);
  return explainer ? { explainer, sectionId: newPanel.sectionId } : undefined;
}

function buildBlankPanel() {
  const sectionId = `blank-${Math.random().toString(36).slice(2, 10)}`;
  // 680×480 matches the SVG canvas used by all four templates so the new
  // panel sits at the same aspect ratio as its neighbours.
  const content = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 480"><rect x="0" y="0" width="680" height="480" fill="#FAF9F5"/><text x="340" y="240" font-size="16" fill="#7A6F62" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif">Open “Customize canvas” to add text, shapes, images, and more.</text></svg>`;
  return {
    sectionId,
    heading: "Untitled panel",
    caption: "",
    format: "svg" as const,
    content,
    validated: false,
    fallback: false,
    edited: true,
  };
}

/** Protect the panel document against a concurrent edit during a color update. */
export async function updateExplainerDesign(
  explainerId: string,
  patch: { template?: Explainer["template"]; colors?: StoryColors | null }
) {
  const changes: { template?: Explainer["template"]; panels?: Explainer["panels"] } = {};
  if (patch.template) changes.template = patch.template;
  let version: string | undefined;
  if (patch.colors !== undefined) {
    const current = await getExplainer(explainerId);
    if (!current) return undefined;
    version = current.updatedAt ?? current.createdAt;
    changes.panels = setPanelColors(current.panels, patch.colors);
  }
  if (LOCAL_MODE) return local.patchStory(explainerId, changes, version);
  let query = getServerSupabase().from("explainers").update(changes).eq("id", explainerId);
  if (version) query = query.eq("updated_at", version);
  const { data, error } = await query.select("*").maybeSingle();
  if (error) throw new Error("Unable to save the story design.");
  return data ? rowToExplainer(data as ExplainerRow) : undefined;
}

/**
 * Delete an explainer. RLS enforces ownership.
 */
export async function deleteExplainer(id: string): Promise<boolean> {
  if (LOCAL_MODE) return local.removeStory(id);
  const supabase = getServerSupabase();
  const { error, count } = await supabase
    .from("explainers")
    .delete({ count: "exact" })
    .eq("id", id);
  return !error && (count ?? 0) > 0;
}

// ---------- Panel scenes (Phase 9 — canvas editor) ----------

/**
 * Read the owner user_id for an explainer. Used by API routes that need to
 * verify ownership without pulling the entire row.
 */
export async function getExplainerOwner(id: string): Promise<string | null> {
  if (LOCAL_MODE) return local.hasStory(id) ? LOCAL_OWNER : null;
  const { data, error } = await getServerSupabase()
    .from("explainers")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { user_id: string }).user_id;
}

/**
 * Read the Excalidraw scene for a given (explainer, section). Returns null
 * when the user has never edited this panel. RLS scopes to the owner.
 */
export async function getPanelScene(
  explainerId: string,
  sectionId: string
): Promise<{ scene: unknown; updatedAt: string } | null> {
  if (LOCAL_MODE) return local.getScene(explainerId, sectionId);
  const supabase = getServerSupabase();
  const { data, error } = await supabase
    .from("panel_scenes")
    .select("scene, updated_at")
    .eq("explainer_id", explainerId)
    .eq("section_id", sectionId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    scene: (data as { scene: unknown }).scene,
    updatedAt: (data as { updated_at: string }).updated_at,
  };
}

/**
 * Upsert the Excalidraw scene for a given (explainer, section). Caller is
 * responsible for verifying ownership before calling — we pass user_id
 * through so the row's RLS-cached column stays consistent.
 */
export async function savePanelScene(input: {
  explainerId: string;
  sectionId: string;
  userId: string;
  scene: unknown;
}): Promise<void> {
  if (LOCAL_MODE) return local.saveScene(input.explainerId, input.sectionId, input.scene);
  const admin = getAdminSupabase();
  const row = {
    explainer_id: input.explainerId,
    section_id: input.sectionId,
    user_id: input.userId,
    scene: input.scene as never,
  };
  const { error } = await admin
    .from("panel_scenes")
    .upsert(row as unknown as never, {
      onConflict: "explainer_id,section_id",
    });
  if (error) {
    throw new Error(`Failed to save panel scene: ${error.message}`);
  }
}

/**
 * Remove the saved Excalidraw scene for a panel. Used by the canvas's
 * "Restore from panel" button when the user wants to discard their
 * canvas state and re-seed from the underlying panel SVG. No-op when
 * no row exists yet — the user gets the seed regardless.
 */
export async function deletePanelScene(input: {
  explainerId: string;
  sectionId: string;
}): Promise<void> {
  if (LOCAL_MODE) return local.deleteScene(input.explainerId, input.sectionId);
  const admin = getAdminSupabase();
  const { error } = await admin
    .from("panel_scenes")
    .delete()
    .eq("explainer_id", input.explainerId)
    .eq("section_id", input.sectionId);
  if (error) {
    throw new Error(`Failed to delete panel scene: ${error.message}`);
  }
}

export async function listRecentExplainers(
  userId: string,
  limit = 6
): Promise<Explainer[]> {
  if (LOCAL_MODE) return local.latestStories(limit);
  const supabase = getServerSupabase();
  const { data, error } = await supabase
    .from("explainers")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  const out: Explainer[] = [];
  for (const row of data) {
    try {
      out.push(rowToExplainer(row as ExplainerRow));
    } catch {
      // Skip any row that fails schema parse rather than 500 the gallery.
    }
  }
  return out;
}

// ---------- Event log (Supabase) ----------

interface JobEventRow {
  seq: number;
  job_id: string;
  type: string;
  data: unknown;
  ts: string;
}

function rowToEvent(row: JobEventRow): StreamEvent {
  return {
    type: row.type,
    data: row.data,
    jobId: row.job_id,
    seq: row.seq,
    ts: row.ts,
  } as unknown as StreamEvent;
}

export async function emitEvent(
  jobId: string,
  input: StreamEventInput
): Promise<StreamEvent> {
  if (LOCAL_MODE) return local.appendEvent(jobId, input);
  const admin = getAdminSupabase();
  const insertRow = {
    job_id: jobId,
    type: input.type,
    data: input.data ?? {},
  } as unknown as never;
  const { data, error } = await admin
    .from("job_events")
    .insert(insertRow)
    .select("seq, job_id, type, data, ts")
    .abortSignal(AbortSignal.timeout(8_000))
    .maybeSingle();
  if (error || !data) {
    throw new Error(
      `Failed to emit event for ${jobId}: ${error?.message ?? "no row"}`
    );
  }
  return rowToEvent(data as JobEventRow);
}

/** Replay every event for a job — used on (re)connect to rebuild scene state. */
export async function listEvents(jobId: string): Promise<StreamEvent[]> {
  return listEventsSince(jobId, 0);
}

/**
 * Events newer than `afterSeq`, ordered by seq. The SSE route polls this
 * to forward new events to a connected client; pass the last-seen seq so
 * subsequent polls only return the delta.
 */
export async function listEventsSince(
  jobId: string,
  afterSeq: number
): Promise<StreamEvent[]> {
  if (LOCAL_MODE) return local.eventsSince(jobId, afterSeq);
  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from("job_events")
    .select("seq, job_id, type, data, ts")
    .eq("job_id", jobId)
    .gt("seq", afterSeq)
    .order("seq", { ascending: true })
    .abortSignal(AbortSignal.timeout(8_000));
  if (error || !data) return [];
  return (data as JobEventRow[]).map(rowToEvent);
}
