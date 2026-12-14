import Link from "next/link";
import { DiagramGallery } from "@/components/DiagramGallery";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Footer";
import { PretextMotionPreview } from "@/components/PretextMotionPreview";
import { SampleGallery } from "@/components/SampleGallery";
import "./samples.css";

export const dynamic = "force-static";

export default function SamplesPage() {
  return (
    <>
      <Nav />
      <main className="sample-page mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <header className="mb-12">
          <p className="sample-label">Visual inspiration</p>
          <h1 className="mt-3 text-balance text-4xl font-bold tracking-[-.055em] text-ink sm:text-5xl">
            Find a fresh way to tell your story.
          </h1>
          <nav aria-label="On this page" className="sample-links">
            <a href="#text-motion">Live typography ↓</a>
            <a href="#metaphors">Visual metaphors ↓</a>
            <a href="#diagrams">Diagram templates ↓</a>
          </nav>
        </header>
        <PretextMotionPreview />
        <SampleGallery />
        <DiagramGallery />
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-paper-line bg-surface p-6">
          <p className="text-sm text-ink-soft">Have a source in mind? Start shaping your own story.</p>
          <Link href="/#try" className="site-action rounded-xl bg-ink px-4 py-3 text-xs font-medium text-paper">Create a story →</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
