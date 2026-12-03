"use client";

import Link from "next/link";
import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Root-level branded dark-studio fallback when the main layout shell cannot render. */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("[kuro/global-error]", {
      name: error?.name || "Error",
      digest: error?.digest ?? null,
    });
  }, [error]);

  return (
    <html lang="en">
      <body
        className="m-0 flex min-h-screen flex-col items-center justify-center px-6 py-12 font-sans antialiased"
        style={{ backgroundColor: "#18120e", color: "#efe6d8" }}
      >
        <main
          role="alert"
          className="w-full max-w-lg rounded-3xl border p-8 text-center shadow-2xl"
          style={{
            backgroundColor: "#211914",
            borderColor: "rgba(245, 231, 208, 0.14)",
          }}
        >
          <div className="mb-6 flex flex-col items-center gap-2">
            <div className="inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: "#e0783f" }}
              />
              <span
                className="text-lg font-semibold tracking-tight"
                style={{ color: "#faf6ef" }}
              >
                Kuro
              </span>
            </div>
            <p className="m-0 text-xs" style={{ color: "#cbbda9" }}>
              More voices. Clearer ideas.
            </p>
          </div>

          <p className="m-0 text-xs font-medium" style={{ color: "#e0783f" }}>
            Studio recovery
          </p>
          <h1
            className="mt-2 text-2xl font-semibold tracking-tight"
            style={{ color: "#faf6ef" }}
          >
            Kuro needs a quick reload
          </h1>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: "#cbbda9" }}>
            An unexpected application error interrupted the studio. Reload the view or return
            to the Kuro home stage.
          </p>

          {error?.digest ? (
            <p className="mt-3 font-mono text-xs" style={{ color: "#a59684" }}>
              Reference: {error.digest}
            </p>
          ) : null}

          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-6 py-2.5 text-sm font-medium"
              style={{ backgroundColor: "#e0783f", color: "#18120e" }}
            >
              Reload Studio
            </button>
            <Link
              href="/#home"
              className="inline-flex min-h-11 items-center justify-center rounded-full border px-6 py-2.5 text-sm font-medium no-underline"
              style={{
                backgroundColor: "#2a201a",
                borderColor: "rgba(245, 231, 208, 0.2)",
                color: "#efe6d8",
              }}
            >
              Back to Kuro Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
