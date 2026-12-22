import { NextResponse } from "next/server";
import { renderPanel } from "@/lib/pipeline/render";
import { getExplainer, getExplainerOwner, savePanels } from "@/lib/store";
import { getOrCreateUser } from "@/lib/supabase/server";
import { z } from "zod";
import { regeneratePanelPlan } from "@/lib/agents/regeneratePanel";
import { trackProductEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/explainers/[id]/panels/[sectionId]/reset
 *
 * Re-renders the panel from its stored PanelPlan, discarding any hand-edits
 * and clearing the `edited` lock. Requires the panel to carry a `plan` —
 * older explainers persisted before the plan field was added cannot be reset
 * (we'd need to re-run the whole pipeline, which is out of scope).
 */
export async function POST(
  req: Request,
  { params }: { params: { id: string; sectionId: string } }
) {
  let body: unknown = {};
  try { const text = await req.text(); if (text.trim()) body = JSON.parse(text); } catch { return NextResponse.json({ error: "Body must be JSON." }, { status: 400 }); }
  const parsedBody = z.object({ hint: z.string().trim().min(3).max(280).optional() }).safeParse(body);
  if (!parsedBody.success) return NextResponse.json({ error: parsedBody.error.issues[0]?.message ?? "Invalid guidance." }, { status: 400 });
  // Ownership check up-front. Without this, non-owners would still trigger a
  // full re-render (cost) before RLS denied the UPDATE — and would see a
  // generic 500 instead of a clean 403.
  let userId: string;
  try {
    ({ userId } = await getOrCreateUser());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }

  const owner = await getExplainerOwner(params.id);
  if (!owner) {
    return NextResponse.json({ error: "Explainer not found." }, { status: 404 });
  }
  if (owner !== userId) {
    return NextResponse.json(
      { error: "You don't own this explainer." },
      { status: 403 }
    );
  }

  const explainer = await getExplainer(params.id);
  if (!explainer) {
    return NextResponse.json({ error: "Explainer not found." }, { status: 404 });
  }
  const i = explainer.panels.findIndex((p) => p.sectionId === params.sectionId);
  if (i === -1) {
    return NextResponse.json(
      { error: "Panel not found in this explainer." },
      { status: 404 }
    );
  }
  const panel = explainer.panels[i];
  if (!panel.plan) {
    return NextResponse.json(
      {
        error:
          "This panel has no stored plan to re-render from. Reset isn't available for older panels.",
      },
      { status: 409 }
    );
  }

  let next;
  let nextPlan = panel.plan;
  try {
    if (parsedBody.data.hint) {
      nextPlan = await regeneratePanelPlan({ plan: panel.plan, heading: panel.heading || `Panel ${i + 1}`, hint: parsedBody.data.hint, publishingGoal: explainer.publishingGoal });
    }
    next = await renderPanel(
      nextPlan,
      explainer.audienceLevel,
      panel.heading || `Panel ${i + 1}`,
      // No jobId — reset is an ad-hoc operation; usage attribution skipped.
    );
  } catch (e) {
    return NextResponse.json(
      { error: `Re-render failed: ${(e as Error).message?.slice(0, 200)}` },
      { status: 500 }
    );
  }

  // Replace the panel content + clear edited lock. Read-modify-write the
  // panels array (jsonb column) — same shape as updatePanel.
  const nextPanels = explainer.panels.slice();
  nextPanels[i] = {
    ...panel,
    content: next.content,
    format: next.format,
    fallback: next.fallback,
    validated: next.validated,
    edited: false,
    plan: nextPlan,
    copyOverrides: undefined,
  };
  const refreshed = await savePanels(params.id, nextPanels, explainer.updatedAt ?? explainer.createdAt);
  if (!refreshed) {
    return NextResponse.json(
      { error: "This story changed during regeneration. Review the latest version and try again." },
      { status: 409 }
    );
  }
  if (parsedBody.data.hint) void trackProductEvent({ userId, name: "panel_regenerated", properties: { visualType: nextPlan.visualType, publishingGoal: explainer.publishingGoal } });
  return NextResponse.json({ explainer: refreshed });
}
