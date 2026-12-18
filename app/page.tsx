import { WaterfallText } from "@/components/marketing/WaterfallText";
import { MARKETING_COPY } from "@/lib/marketingCopy";
import { CursorMotionRegion } from "@/components/ui/CursorText";
import { CursorHeadline } from "@/components/marketing/CursorHeadline";
import { StoryDeck } from "@/components/marketing/StoryDeck";
import { TemplateSampler } from "@/components/marketing/TemplateSampler";
import { UrlInput } from "@/components/UrlInput";
import { Footer } from "@/components/marketing/Footer";
import { HowItWorksShowcase } from "@/components/marketing/HowItWorksShowcase";
import { Nav } from "@/components/marketing/Nav";
import { Pricing } from "@/components/marketing/Pricing";
import { PRO_FEATURES_ENABLED } from "@/lib/featureFlags";
import "./landing.css";

export default function HomePage() {
  return (
    <div className="landing-page bg-paper text-ink">
      <Nav />
      <main>
        <section className="landing-hero napkin-grid border-b border-paper-line">
          <div className="landing-inner hero-layout">
            <div className="hero-intro">
              <p className="landing-label landing-enter landing-enter-1">
                <svg width="19" height="18" viewBox="0 0 20 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                  <path d="M10 4C8 2 4 2 1 2v12q6 0 9 2 3-2 9-2V2q-6 0-9 2v12" strokeLinejoin="round"/>
                </svg>
                Visual storytelling with Readopp
              </p>
              <CursorHeadline />
              <WaterfallText text={MARKETING_COPY.description} className="hero-summary landing-enter landing-enter-3 text-ink-soft" />
              <div className="hero-shortcuts landing-enter landing-enter-4">
                <a className="landing-button" href="#try">Create a story →</a>
                <a className="font-semibold" href="#templates">Browse templates</a>
              </div>
            </div>
            <CursorMotionRegion id="try" className="hero-composer landing-enter landing-enter-4 rounded-[22px] border border-paper-line bg-surface">
              <UrlInput />
            </CursorMotionRegion>
            <StoryDeck />
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="workflow-title" className="landing-how border-b border-paper-line">
          <div className="landing-inner py-14 lg:py-20">
            <HowItWorksShowcase />
          </div>
        </section>

        <TemplateSampler />
        <Pricing preview={!PRO_FEATURES_ENABLED} />
        <section className="landing-end">
          <div className="landing-inner flex flex-wrap items-center justify-between gap-6">
            <h2>What idea will you share?</h2>
            <a href="#try" className="landing-button">Create a story <span aria-hidden>→</span></a>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
