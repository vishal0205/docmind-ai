import { LandingHero } from "@/components/landing-hero";

const workflows = [
  "Upload one or more papers to a workspace",
  "Search document chunks with hybrid retrieval",
  "Generate answers with citations and memory",
  "Compare papers across methods and findings",
  "Export conversations and research briefs",
];

export default function Home() {
  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <LandingHero />

        <section className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div
            id="build-plan"
            className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)]"
          >
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">
              Best for
            </p>
            <div className="mt-4 space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Literature review</h2>
                <p className="mt-1 text-slate-600">
                  Quickly read long papers, inspect cited answers, and keep follow-up
                  questions in one thread.
                </p>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Paper comparison</h2>
                <p className="mt-1 text-slate-600">
                  Contrast approaches, results, and limitations across multiple uploaded
                  documents.
                </p>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Student-friendly study</h2>
                <p className="mt-1 text-slate-600">
                  Use beginner mode, summaries, and research briefs to turn dense content
                  into understandable notes.
                </p>
              </div>
            </div>

            <a
              href="/workspace"
              className="mt-6 inline-flex rounded-full bg-cyan-900 px-5 py-3 text-sm font-semibold text-white"
            >
              Open the workspace
            </a>
          </div>

          <div
            id="architecture"
            className="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-slate-50 shadow-[0_18px_50px_rgba(15,23,42,0.12)]"
          >
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-amber-300">
              How it works
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              {workflows.map((step) => (
                <div
                  key={step}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-slate-200"
                >
                  {step}
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-[1.5rem] border border-cyan-400/20 bg-cyan-400/10 p-5">
              <p className="text-lg font-semibold">Built for real research work</p>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-200">
                The workspace supports OCR, memory-aware chat, multi-document comparison,
                saved conversations, exports, and private workspaces so users can move
                from reading papers to producing usable notes.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
