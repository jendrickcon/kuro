"use client";

import { FileText, FileUp, Info, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DOCX, MAX_BYTES, ModulePlanSchema, PDF, type ModulePlan } from "@/lib/modules/plan";

export interface ModuleUploadRenderProps {
  dragging: boolean;
  toolbar: ReactNode;
  dropOverlay: ReactNode;
  errorBanner: ReactNode;
}

export interface ModuleUploadProps {
  plan: ModulePlan | null;
  onPlan: (plan: ModulePlan | null) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  disabled?: boolean;
  children: (controls: ModuleUploadRenderProps) => ReactNode;
}

export function ModuleUpload({
  plan,
  onPlan,
  busy,
  setBusy,
  disabled = false,
  children,
}: ModuleUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const currentAbortRef = useRef<AbortController | null>(null);
  const tooltipWrapRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();

  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [tooltipPinned, setTooltipPinned] = useState(false);

  useEffect(() => () => currentAbortRef.current?.abort(), []);

  useEffect(() => {
    if (!tooltipOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && tooltipWrapRef.current?.contains(target)) return;
      setTooltipPinned(false);
      setTooltipOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setTooltipPinned(false);
        setTooltipOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [tooltipOpen]);

  const controlsDisabled = disabled || busy;

  async function analyze(file: File) {
    if (currentAbortRef.current || disabled) return;
    setError("");
    setTooltipPinned(false);
    setTooltipOpen(false);

    const format = /\.pdf$/i.test(file.name) ? PDF : /\.docx$/i.test(file.name) ? DOCX : null;
    if (!format || file.size > MAX_BYTES || !file.size) {
      setError("Choose a nonempty PDF or DOCX up to 4 MB.");
      return;
    }

    const controller = new AbortController();
    currentAbortRef.current = controller;
    setIsUploadOpen(false);
    setBusy(true);
    try {
      const response = await fetch("/api/modules/analyze", {
        method: "POST",
        headers: { "Content-Type": format },
        body: file,
        signal: controller.signal,
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not read this document.");
        return;
      }
      onPlan(ModulePlanSchema.parse(data));
    } catch {
      if (!controller.signal.aborted) {
        setError("Could not analyze this document. Check your connection and retry.");
      }
    } finally {
      currentAbortRef.current = null;
      setBusy(false);
    }
  }

  function handleToggleUploadOptions() {
    if (controlsDisabled) return;
    setIsUploadOpen((prev) => {
      const next = !prev;
      if (!next) {
        setTooltipPinned(false);
        setTooltipOpen(false);
      }
      return next;
    });
  }

  function handleToggleTooltip() {
    if (tooltipPinned) {
      setTooltipPinned(false);
      setTooltipOpen(false);
    } else {
      setTooltipPinned(true);
      setTooltipOpen(true);
    }
  }

  const dropOverlay = dragging ? (
    <div
      aria-hidden="true"
      data-kuro-upload-drop-cue="true"
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-[#141210]/88 backdrop-blur-[2px]"
    >
      <span className="inline-flex items-center gap-2 rounded-full border border-dashed border-[#FFAA78]/75 bg-[#D94B2B]/18 px-4 py-1.5 text-xs font-semibold text-[#FFC49F]">
        <FileUp aria-hidden="true" className="h-3.5 w-3.5" />
        Drop PDF or DOCX here
      </span>
    </div>
  ) : null;

  const errorBanner = error ? (
    <p
      role="alert"
      data-kuro-upload-error="true"
      className="mt-2 rounded-xl border border-[var(--kuro-studio-danger-border)]/55 bg-[var(--kuro-studio-danger-bg)]/45 px-3 py-2 text-xs font-medium text-[#FFB098]"
    >
      {error}
    </p>
  ) : null;

  const toolbar = (
    <div ref={tooltipWrapRef} className="relative flex max-w-full items-center">
      <div
        data-kuro-upload-capsule="true"
        data-expanded={isUploadOpen ? "true" : "false"}
        className={`inline-flex max-w-full items-center rounded-full border bg-[#1B1714] p-0.5 transition-[border-color,background-color,box-shadow] duration-250 ease-out ${
          isUploadOpen
            ? "border-[#FFAA78]/45 shadow-[0_6px_18px_rgba(0,0,0,0.34)]"
            : "border-[#FAF7F2]/16 hover:border-[#FFAA78]/50"
        }`}
      >
        <button
          type="button"
          disabled={controlsDisabled}
          onClick={handleToggleUploadOptions}
          aria-expanded={isUploadOpen}
          aria-label={isUploadOpen ? "Close PDF or DOCX upload options" : "Upload PDF or DOCX options"}
          data-kuro-upload-toggle="true"
          className={`kuro-interactive inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAA78] disabled:cursor-not-allowed disabled:opacity-50 ${
            isUploadOpen
              ? "bg-[#261E19] text-[#FFC49F]"
              : "text-[#FAF7F2]/85 hover:text-[#FFC49F]"
          }`}
        >
          <Plus
            aria-hidden="true"
            className={`h-4 w-4 transition-transform duration-250 ease-out ${
              isUploadOpen ? "rotate-45" : "rotate-0"
            }`}
            strokeWidth={2.2}
          />
        </button>

        <div
          aria-hidden={!isUploadOpen}
          inert={!isUploadOpen}
          data-kuro-upload-track="true"
          className={`kuro-upload-capsule-track grid ${
            isUploadOpen ? "kuro-upload-capsule-track--open" : "kuro-upload-capsule-track--closed"
          }`}
        >
          <div className="flex min-w-0 items-center overflow-hidden">
            <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-[#FAF7F2]/12" />
            <button
              type="button"
              disabled={controlsDisabled || !isUploadOpen}
              onClick={() => inputRef.current?.click()}
              data-kuro-upload-trigger="true"
              className="kuro-interactive inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-[#FFAA78]/45 bg-[#FFAA78]/10 px-3 text-xs font-semibold whitespace-nowrap text-[#FFC49F] transition-colors hover:border-[#FFAA78]/70 hover:bg-[#FFAA78]/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAA78] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>Upload PDF or DOCX</span>
            </button>
            <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-[#FAF7F2]/12" />
            <button
              type="button"
              disabled={controlsDisabled || !isUploadOpen}
              onClick={handleToggleTooltip}
              onMouseEnter={() => {
                if (!tooltipPinned) setTooltipOpen(true);
              }}
              onMouseLeave={() => {
                if (!tooltipPinned) setTooltipOpen(false);
              }}
              onFocus={() => setTooltipOpen(true)}
              onBlur={(event) => {
                const nextFocused = event.relatedTarget as Node | null;
                if (nextFocused && tooltipWrapRef.current?.contains(nextFocused)) return;
                setTooltipPinned(false);
                setTooltipOpen(false);
              }}
              aria-label="Document upload limits and privacy"
              aria-expanded={tooltipOpen}
              aria-describedby={tooltipOpen ? tooltipId : undefined}
              data-kuro-upload-info="true"
              className={`kuro-interactive mr-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAA78] disabled:cursor-not-allowed disabled:opacity-50 ${
                tooltipOpen
                  ? "bg-[#26201B] text-[#FAF7F2]"
                  : "text-[#B8A897] hover:bg-[#26201B] hover:text-[#FAF7F2]"
              }`}
            >
              <Info aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>

      {isUploadOpen && tooltipOpen ? (
        <div
          id={tooltipId}
          role="tooltip"
          data-kuro-upload-tooltip="true"
          className="kuro-upload-tooltip-enter absolute bottom-full left-0 z-30 mb-2 w-[min(272px,calc(100vw-3rem))] rounded-2xl border border-[#FAF7F2]/16 bg-[#1B1714]/98 px-3.5 py-2.5 text-left text-xs text-[#FAF7F2] shadow-[0_18px_40px_rgba(0,0,0,0.72)] backdrop-blur-md"
        >
          <p className="font-mono-kuro font-bold text-[#FFC49F]">4 MB · 30 pages</p>
          <p className="mt-1 leading-relaxed text-[#C7B8A8]">
            Processed in memory. Excerpts sent only when you create.
          </p>
        </div>
      ) : null}
    </div>
  );

  const pillAction =
    "kuro-interactive inline-flex min-h-10 items-center justify-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAA78] disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div
      className="min-w-0 text-sm text-[#FAF7F2]"
      onDragOver={(event) => {
        if (disabled || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDrop={(event) => {
        setDragging(false);
        if (disabled || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (event.dataTransfer.files.length !== 1) {
          setError("Choose one document at a time.");
        } else {
          void analyze(event.dataTransfer.files[0]);
        }
      }}
    >
      <input
        type="file"
        hidden
        accept=".pdf,.docx"
        ref={inputRef}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void analyze(file);
        }}
      />

      {busy || plan ? (
        <div
          role="status"
          data-kuro-document-card="true"
          className={`relative space-y-3 rounded-2xl border p-4 shadow-inner transition-colors ${
            dragging
              ? "border-dashed border-[#FFAA78] bg-[#D94B2B]/10"
              : "border-[#FAF7F2]/14 bg-[#141210]"
          }`}
        >
          {busy ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full bg-[#FFAA78]"
                />
                <span className="text-sm font-semibold text-[#FAF7F2]">Reading document…</span>
              </div>
              <button
                type="button"
                onClick={() => currentAbortRef.current?.abort()}
                className={`${pillAction} border-[#FAF7F2]/16 bg-[#1C1815] text-[#FAF7F2] hover:border-[#FFAA78]/50 hover:bg-[#241E1A]`}
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Cancel analysis</span>
              </button>
            </div>
          ) : plan ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText aria-hidden="true" className="h-4 w-4 text-[#FFC49F]" />
                  <strong className="font-display text-sm font-bold text-[#FAF7F2]">
                    {plan.words.toLocaleString()} words
                  </strong>
                </div>
                <span className="rounded-full border border-[#FFBF6E]/25 bg-[#FFBF6E]/12 px-2.5 py-1 text-[11px] font-semibold text-[#FFCD8E]">
                  {plan.locked ? "Deep Dive locked" : "Choose any length"}
                </span>
              </div>

              <ol className="grid gap-1.5 border-t border-[#FAF7F2]/10 pt-3">
                {plan.parts.map((part, i) => (
                  <li key={i} className="flex items-baseline gap-2.5 text-xs">
                    <strong className="font-mono-kuro shrink-0 text-[11px] font-bold text-[#FFC49F]">
                      Part {i + 1}
                    </strong>
                    <span className="min-w-0 text-[#E6DBD0] [overflow-wrap:anywhere]">
                      {part.title}
                    </span>
                  </li>
                ))}
              </ol>

              {plan.parts.length > 1 ? (
                <p className="text-xs leading-relaxed text-[#B8A897]">
                  Keep this tab open while the remaining scripts are created. Audio starts preparing
                  when you open each part.
                </p>
              ) : null}

              <div
                data-kuro-doc-actions="true"
                className="flex flex-nowrap items-center gap-2 pt-1"
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => inputRef.current?.click()}
                  className={`${pillAction} flex-1 whitespace-nowrap border-dashed border-[#FFAA78]/45 bg-[#FFAA78]/10 text-[#FFC49F] hover:border-[#FFAA78]/70 hover:bg-[#FFAA78]/18 sm:flex-none`}
                >
                  <FileUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">Replace</span>
                  <span className="hidden sm:inline">Replace document</span>
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setError("");
                    onPlan(null);
                  }}
                  className={`${pillAction} flex-1 whitespace-nowrap border-[#FAF7F2]/16 bg-[#1C1815] text-[#D8CBBF] hover:border-[#FAF7F2]/30 hover:bg-[#26201B] hover:text-[#FAF7F2] sm:flex-none`}
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span>Remove</span>
                </button>
              </div>
            </>
          ) : null}

          {dropOverlay}
          {errorBanner}
        </div>
      ) : (
        children({ dragging, toolbar, dropOverlay, errorBanner })
      )}
    </div>
  );
}
