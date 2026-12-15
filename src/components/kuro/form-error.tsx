"use client";

import type { RefObject } from "react";
import { X } from "lucide-react";

export function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-2 rounded-lg border border-[var(--kuro-studio-danger-border)] bg-[var(--kuro-studio-danger-bg)] px-3 py-2 text-sm font-medium text-[var(--kuro-studio-danger-ink)]"
    >
      {message}
    </p>
  );
}

export interface RecoverableErrorCardProps {
  message: string;
  retryable: boolean;
  containerRef?: RefObject<HTMLDivElement | null>;
  onRetry: () => void;
  onEdit: () => void;
  onTrySample?: () => void;
  onDismiss?: () => void;
}

export function RecoverableErrorCard({
  message,
  retryable,
  containerRef,
  onRetry,
  onEdit,
  onTrySample,
  onDismiss,
}: RecoverableErrorCardProps) {
  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="alert"
      data-kuro-recovery-slot="form-error"
      className="rounded-2xl border border-[var(--kuro-studio-danger-border)]/80 bg-[#241412]/95 px-4 py-3.5 text-[var(--kuro-studio-danger-ink)] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.72)] backdrop-blur-sm focus:outline-none sm:px-5 sm:py-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold text-[#FAF7F2]">
            Could not create conversation
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--kuro-studio-danger-ink)]">
            {message}
          </p>
        </div>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            data-kuro-error-dismiss="true"
            className="kuro-interactive -mt-1 -mr-1 inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-[var(--kuro-studio-danger-ink)]/80 transition-colors hover:bg-white/10 hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {retryable ? (
          <button
            type="button"
            onClick={onRetry}
            className="kuro-interactive min-h-11 rounded-full bg-[var(--kuro-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--kuro-accent-hover)]"
          >
            Try again
          </button>
        ) : null}
        <button
          type="button"
          onClick={onEdit}
          className="kuro-interactive min-h-11 rounded-full border border-[var(--kuro-studio-danger-border)]/75 bg-[var(--kuro-studio-surface)] px-5 py-2 text-sm font-semibold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
        >
          Edit notes
        </button>
        {onTrySample ? (
          <button
            type="button"
            onClick={onTrySample}
            className="kuro-interactive min-h-11 rounded-full border border-[var(--kuro-studio-danger-border)]/75 bg-[var(--kuro-studio-surface)] px-5 py-2 text-sm font-semibold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
          >
            Try a sample episode
          </button>
        ) : null}
      </div>
    </div>
  );
}
