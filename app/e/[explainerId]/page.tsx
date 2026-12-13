import { getTemplate } from "@/lib/templates/registry";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExplainerView } from "@/components/ExplainerView";
import { ThemeToggle } from "@/components/ThemeToggle";
import { sourceLabel } from "@/lib/shared/source";
import { getBrandKit, getExplainer, getExplainerOwner } from "@/lib/store";
import { getCurrentUserId } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Per-explainer Open Graph / Twitter card metadata. The og:image is
 * served by the sibling opengraph-image.tsx file via Next's file-based
 * metadata convention — Next wires `<meta property="og:image">` to it
 * automatically, no need to spell it out here.
 */
export async function generateMetadata({
  params,
}: {
  params: { explainerId: string };
}): Promise<Metadata> {
  const explainer = await getExplainer(params.explainerId);
  if (!explainer) {
    return {
      title: "Readopp",
      description:
        "Turn what you read into a share-ready visual carousel in under 30 seconds.",
    };
  }
  const title = `${explainer.title} — Readopp`;
  const description =
    explainer.summary?.slice(0, 200) ??
    `Visual carousel of ${explainer.panels.length} slides from ${sourceLabel(explainer.url)}.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function ExplainerPermalink({
  params,
  searchParams,
}: {
  params: { explainerId: string };
  searchParams?: { created?: string };
}) {
  const explainer = await getExplainer(params.explainerId);
  if (!explainer) notFound();

  // Ownership-aware controls: the explainer view's edit / reorder /
  // delete / template-picker UI only makes sense for the owner. Use the
  // read-only getCurrentUserId so a visitor doesn't get an anon user
  // minted just for opening a public link.
  const [viewerId, ownerId] = await Promise.all([
    getCurrentUserId(),
    getExplainerOwner(params.explainerId),
  ]);
  const canEdit = Boolean(viewerId && ownerId && viewerId === ownerId);
  const brand = canEdit && ownerId ? await getBrandKit(ownerId).catch(() => null) : null;

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-block text-sm text-ink-muted hover:text-ink"
        >
          ← New story
        </Link>
        <ThemeToggle />
      </div>
      <ExplainerView
        explainer={explainer}
        templatePreview={getTemplate(explainer.template).preview}
        brandColor={brand?.color}
        canExport={canEdit}
        justCreated={searchParams?.created === "1"}
      />
    </main>
  );
}
