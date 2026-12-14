import { NextResponse } from "next/server";
import { z } from "zod";
import { canUseTemplate, currentEntitlement, proRequired } from "@/lib/entitlements";
import { TemplateIdSchema } from "@/lib/shared/schemas";
import { StoryColorsSchema } from "@/lib/shared/storyColors";
import { getExplainer, insertDesignCopy } from "@/lib/store";
import { getCurrentUserId } from "@/lib/supabase/server";
import { allCanvas, designCopy } from "@/lib/templates/designCopy";
import { templateExists } from "@/lib/templates/registry";

const schema = z.object({
  template: TemplateIdSchema,
  colors: StoryColorsSchema.optional(),
  version: z.string().min(1),
}).strict();

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Sign in again to save a copy." }, { status: 401 });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success || !templateExists(body.data.template)) {
    return NextResponse.json({ error: "Choose a valid design." }, { status: 400 });
  }
  const { template, colors, version } = body.data;
  try {
    const source = await getExplainer(params.id, userId);
    if (!source) return NextResponse.json({ error: "Story unavailable." }, { status: 404 });
    if (!allCanvas(source) || (source.updatedAt ?? source.createdAt) !== version) {
      return NextResponse.json({ error: "This story has changed. Refresh before saving a copy." }, { status: 409 });
    }
    const { plan } = await currentEntitlement();
    if (!canUseTemplate(plan, template)) return NextResponse.json(proRequired("This template"), { status: 402 });
    const id = await insertDesignCopy(designCopy(source, template, colors), userId);
    return NextResponse.json({ id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save a copy. Try again." }, { status: 500 });
  }
}
