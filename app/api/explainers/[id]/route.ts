import { NextResponse } from "next/server";
import { z } from "zod";
import { TemplateIdSchema } from "@/lib/shared/schemas";
import { deleteExplainer, updateExplainerDesign } from "@/lib/store";
import { StoryColorsSchema } from "@/lib/shared/storyColors";
import { templateExists } from "@/lib/templates/registry";
import { canUseTemplate, currentEntitlement, proRequired } from "@/lib/entitlements";
import { trackProductEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const ok = await deleteExplainer(params.id);
  if (!ok) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

const PatchSchema = z.object({
  template: TemplateIdSchema.optional(),
  colors: StoryColorsSchema.nullable().optional(),
}).strict().refine(value => value.template || value.colors !== undefined, "Choose a template or colors.");

/** Apply a design change. Omitting colors preserves them, null resets them. */
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON." }, { status: 400 });
  }
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { template } = parsed.data;
  let plan;
  if (template !== undefined) {
    if (!templateExists(template)) {
      return NextResponse.json(
        { error: `Template "${template}" isn't available yet.` },
        { status: 400 }
      );
    }
    plan = (await currentEntitlement()).plan;
    if (!canUseTemplate(plan, template)) return NextResponse.json(proRequired("This premium template"), { status: 402 });
  }
  try {
    const updated = await updateExplainerDesign(params.id, parsed.data);
    if (!updated) {
      if (parsed.data.colors !== undefined) {
        return NextResponse.json({ error: "The story changed or is no longer editable. Refresh and try again." }, { status: 409 });
      }
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (template && plan) void trackProductEvent({ name: "template_selected", properties: { template, plan } });
    return NextResponse.json({ explainer: updated });
  } catch {
    return NextResponse.json({ error: "Could not save your design. Please try again." }, { status: 500 });
  }
}
