"use client";

import { useEffect, useRef, useState } from "react";
import type { Episode } from "@contracts/episode.schema";
import { downloadEpisodeTranscriptFile } from "@/lib/experience/downloads";

export function TranscriptDownload({ episode }: { episode: Episode }) {
  const [downloadedMessage, setDownloadedMessage] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const cleanupRef = useRef<Array<() => void>>([]);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      cleanupRef.current.forEach((cleanup) => cleanup());
      cleanupRef.current = [];
    };
  }, []);

  function handleDownload() {
    const res = downloadEpisodeTranscriptFile(episode);
    cleanupRef.current.push(res.dispose);
    setDownloadedMessage(`Transcript downloaded (${res.filename})`);
    setSavedFlash(true);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setSavedFlash(false);
      flashTimerRef.current = null;
    }, 1600);
  }

  return (
    <div className="flex flex-col items-stretch">
      <button
        type="button"
        onClick={handleDownload}
        className="kuro-interactive min-h-11 w-full rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-3 py-2 text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]/60 hover:bg-[var(--kuro-studio-surface-hi)]"
      >
        {savedFlash ? "Saved ✓" : "Download transcript (.txt)"}
      </button>
      {downloadedMessage ? (
        <span role="status" aria-live="polite" className="sr-only">
          {downloadedMessage}
        </span>
      ) : null}
    </div>
  );
}
