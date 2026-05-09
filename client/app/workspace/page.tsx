import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { WorkspaceShell } from "@/components/workspace-shell";

export default function WorkspacePage() {
  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-cyan-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to overview
            </Link>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">
              Research workspace
            </h1>
            <p className="mt-2 max-w-3xl text-base leading-7 text-slate-600">
              Upload a PDF, choose the documents you want to search, and ask retrieval-backed questions.
            </p>
          </div>
        </div>

        <WorkspaceShell />
      </div>
    </main>
  );
}
