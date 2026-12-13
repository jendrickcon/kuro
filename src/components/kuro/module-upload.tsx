import { useEffect, useRef, useState, type ReactNode } from "react";
import { DOCX, MAX_BYTES, ModulePlanSchema, PDF, type ModulePlan } from "@/lib/modules/plan";

type Props = {
  plan: ModulePlan | null;
  onPlan: (plan: ModulePlan | null) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  children: ReactNode;
};

export function ModuleUpload({ plan, onPlan, busy, setBusy, children }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<AbortController | null>(null);
  const [error, setError] = useState("");
  useEffect(() => () => current.current?.abort(), []);

  async function analyze(file: File) {
    if (current.current) return;
    setError("");
    const format = /\.pdf$/i.test(file.name) ? PDF : /\.docx$/i.test(file.name) ? DOCX : null;
    if (!format || file.size > MAX_BYTES || !file.size) {
      setError("Choose a nonempty PDF or DOCX up to 4 MB.");
      return;
    }
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    try {
      const response = await fetch("/api/modules/analyze", {
        method: "POST", headers: { "Content-Type": format }, body: file, signal: controller.signal,
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not read this document.");
        return;
      }
      onPlan(ModulePlanSchema.parse(data));
    } catch {
      if (!controller.signal.aborted) setError("Could not analyze this document. Check your connection and retry.");
    } finally {
      current.current = null;
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 text-sm text-[var(--kuro-studio-ink)]"
      onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (event.dataTransfer.files.length !== 1) setError("Choose one document at a time.");
        else void analyze(event.dataTransfer.files[0]);
      }}>
      <div className="rounded-xl border border-dashed border-[var(--kuro-studio-border-strong)] p-3">
        <input type="file" hidden accept=".pdf,.docx" ref={input} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void analyze(file);
        }} />
        <button type="button" className="min-h-11 font-bold underline underline-offset-4"
          onClick={() => busy ? current.current?.abort() : input.current?.click()}>
          {busy ? "Cancel analysis" : plan ? "Replace document" : "+ Upload PDF or DOCX"}
        </button>
        <span className="ml-2 text-xs">or drop here · 4 MB · 30 pages</span>
        <p className="text-xs text-[var(--kuro-studio-muted)]">
          Files are processed in memory. Selected excerpts go to the episode service when you create.
        </p>
        <div role="status" className="mt-1 break-words">
          {busy ? "Reading document…" : plan ? <>
            <strong>{plan.words.toLocaleString()} words · {plan.locked ? "Deep Dive locked" : "Choose any length"}</strong>
            {plan.parts.map((part, i) => <p key={i}>Part {i + 1} · {part.title}…</p>)}
            {plan.parts.length > 1 && <p>Keep this tab open for the remaining parts.</p>}
            <button className="min-h-11 underline" type="button" onClick={() => { setError(""); onPlan(null); }}>Remove document</button>
          </> : null}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
      <div hidden={!!plan}>{children}</div>
    </div>
  );
}
