"use client";

import Link from "next/link";
import { useEffect } from "react";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Branded dark-studio segment error boundary that never exposes internal stack traces. */
export default function ErrorPage({ error, reset }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error("[kuro/ui-error]", {
      name: error?.name || "Error",
      digest: error?.digest ?? null,
    });
  }, [error]);

  return (
    <main
      className="relative flex min-h-screen flex-col items-center justify-center px-6 py-12 text-[#efe6d8]"
      style={{ backgroundColor: "var(--kuro-studio-bg, #18120e)" }}
    >
      <div
        role="alert"
        className="w-full max-w-lg rounded-3xl border border-[#f5e7d0]/12 p-8 text-center shadow-2xl"
        style={{ backgroundColor: "var(--kuro-studio-surface, #211914)" }}
      >
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="inline-flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full bg-[#e0783f] shadow-[0_0_12px_rgba(224,120,63,0.45)]"
            />
            <span className="text-lg font-semibold tracking-tight text-[#faf6ef]">
              Kuro
            </span>
          </div>
          <p className="text-xs text-[#cbbda9]">More voices. Clearer ideas.</p>
        </div>

        <p className="text-xs font-medium text-[#e0783f]">Studio interruption</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#faf6ef] sm:text-3xl">
          Something paused the studio feed
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#cbbda9]">
          A temporary rendering issue interrupted this view. Retry the studio view or return
          home without losing your browser session.
        </p>

        {error?.digest ? (
          <p className="mt-3 font-mono text-xs text-[#a59684]">
            Reference: {error.digest}
          </p>
        ) : null}

        <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-[#e0783f] px-6 py-2.5 text-sm font-medium text-[#18120e] transition-colors duration-200 ease-out hover:bg-[#e88a55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0783f]"
          >
            Try again
          </button>
          <Link
            href="/#home"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#f5e7d0]/18 bg-[#2a201a] px-6 py-2.5 text-sm font-medium text-[#efe6d8] transition-colors duration-200 ease-out hover:border-[#f5e7d0]/35 hover:bg-[#332720] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0783f]"
          >
            Back to Kuro Home
          </Link>
        </div>
      </div>
    </main>
  );
}
