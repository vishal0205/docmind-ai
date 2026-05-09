import Link from "next/link";
import { BrainCircuit, FileText, MessageSquareQuote, Search } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const features = [
  "Upload research papers and scanned PDFs",
  "Ask questions and get cited answers instantly",
  "Compare multiple papers in one conversation",
  "Generate summaries, briefs, and simple explanations",
];

const pillars = [
  {
    title: "Cited answers",
    description:
      "Every response is grounded in retrieved document chunks so users can trace where the answer came from.",
    icon: Search,
  },
  {
    title: "Conversation memory",
    description:
      "Follow-up questions stay connected to the current thread so research chats feel continuous.",
    icon: MessageSquareQuote,
  },
  {
    title: "Compare papers",
    description:
      "Review methods, findings, and tradeoffs across uploaded documents without leaving the workspace.",
    icon: FileText,
  },
  {
    title: "Summaries and briefs",
    description:
      "Turn dense research into summaries, beginner-friendly explanations, and exportable research briefs.",
    icon: BrainCircuit,
  },
];

export function LandingHero() {
  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-white/60 bg-hero-mesh px-6 py-10 shadow-glow sm:px-10 lg:px-14 lg:py-16">
      <div className="absolute inset-x-10 top-0 h-48 rounded-full bg-amber-300/20 blur-3xl" />
      <div className="relative grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-8">
          <div className="inline-flex items-center rounded-full border border-cyan-800/10 bg-white/70 px-4 py-2 text-sm font-medium text-cyan-900 backdrop-blur">
            DocMind AI
            <span className="ml-2 rounded-full bg-cyan-900 px-2 py-0.5 text-xs text-white">
              Research Workspace
            </span>
          </div>

          <div className="space-y-5">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Read, compare, and understand research papers with AI.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-slate-700">
              DocMind AI helps you upload papers, chat with them, compare documents,
              generate summaries, and create research briefs from one workspace.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/workspace"
              className={cn(buttonVariants({ size: "lg" }))}
            >
              Start Building
            </Link>
            <Link
              href="#architecture"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }))}
            >
              View Architecture
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {features.map((feature) => (
              <div
                key={feature}
                className="rounded-2xl border border-white/70 bg-white/65 px-4 py-3 text-sm text-slate-700 backdrop-blur"
              >
                {feature}
              </div>
            ))}
          </div>
        </div>

        <Card className="grid gap-4 p-5">
          <div className="rounded-[1.25rem] bg-slate-950 p-5 text-slate-50">
            <p className="text-xs uppercase tracking-[0.25em] text-cyan-300">
              What you can do
            </p>
            <div className="mt-4 space-y-3 text-sm text-slate-200">
              <p>Upload PDFs and scanned documents</p>
              <p>Ask questions with source-backed answers</p>
              <p>Switch between standard, compare, and beginner modes</p>
              <p>Save conversations and export research briefs</p>
            </div>
          </div>

          <div className="grid gap-3">
            {pillars.map(({ title, description, icon: Icon }) => (
              <div
                key={title}
                className="rounded-[1.25rem] border border-slate-200 bg-white/85 p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-2xl bg-amber-100 p-2 text-amber-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-slate-900">{title}</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
