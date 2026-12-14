import { FileText, FileUp, X } from "lucide-react";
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
  const [dragging, setDragging] = useState(false);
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

  const pill = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAA78]";
  return (
    <div
      className="min-w-0 space-y-3 text-sm text-[#FAF7F2]"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        setDragging(false);
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (event.dataTransfer.files.length !== 1) setError("Choose one document at a time.");
        else void analyze(event.dataTransfer.files[0]);
      }}
    >
      <div hidden={!!plan}>{children}</div>
      <div className={`rounded-2xl border border-dashed p-3 shadow-inner transition-colors sm:p-4 ${
        dragging ? "border-[#FFAA78] bg-[#D94B2B]/15" : "border-[#FAF7F2]/16 bg-[#141210]/85"
      }`}>
        <input type="file" hidden accept=".pdf,.docx" ref={input} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void analyze(file);
        }} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button type="button"
            className={pill + " border-[#FFAA78]/30 bg-[#FFAA78]/10 text-[#FFC49F] hover:bg-[#FFAA78]/20"}
            onClick={() => busy ? current.current?.abort() : input.current?.click()}>
            {busy ? <X size={16} aria-hidden /> : <FileUp size={16} aria-hidden />}
            {busy ? "Cancel analysis" : plan ? "Replace document" : "Upload PDF or DOCX"}
          </button>
          <span className="text-xs text-[#D5C7B9]">{dragging ? "Drop file here" : "or drop here"} · 4 MB · 30 pages</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-[#BCAD9F]">Processed in memory. Excerpts sent only when you create.</p>
        <div role="status" className="break-words">
          {busy ? <p className="mt-2">Reading document...</p> : plan ? (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                <FileText size={16} aria-hidden />
                <strong>{plan.words.toLocaleString()} words</strong>
                <span className="rounded-full bg-[#FFBF6E]/10 px-2.5 py-1 text-xs font-semibold text-[#FFCD8E]">
                  {plan.locked ? "Deep Dive locked" : "Choose any length"}
                </span>
              </div>
              <ol className="my-3 grid gap-2">
                {plan.parts.map((part, i) => (
                  <li key={i} className="flex items-baseline gap-3">
                    <strong className="shrink-0 text-xs text-[#FFC49F]">Part {i + 1}</strong>
                    <span className="min-w-0 [overflow-wrap:anywhere]">{part.title}</span>
                  </li>
                ))}
              </ol>
              {plan.parts.length > 1 && <p className="mb-2 text-xs text-[#D5C7B9]">Keep this tab open while the remaining scripts are created. Audio starts preparing when you open each part.</p>}
              <button className={pill + " border-white/15 bg-white/5 hover:bg-white/10"} type="button"
                onClick={() => { setError(""); onPlan(null); }}>
                <X size={16} aria-hidden /> Remove document
              </button>
            </>
          ) : null}
        </div>
        {error && <p className="mt-2 text-[#FFB098]" role="alert">{error}</p>}
      </div>
    </div>
  );
}
