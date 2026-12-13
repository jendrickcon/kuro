import type { CreateEpisodeRequest, Episode } from "@contracts/episode.schema";
import { resolveActiveHostNames } from "@contracts/episode.schema";

export interface QualityIssue { code: string; message: string; hard: boolean }
export interface QualityResult { issues: QualityIssue[]; hardFailures: QualityIssue[]; warnings: QualityIssue[] }
const STOP = new Set("a an and are as at be by for from has have he her hers him his i in is it its of on or our she that the their them they this to was we were will with you your about into than then when where which who what how not but if so can could would should do does did these those such also very more most each other".split(" "));
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const tokens = (text: string) => new Set(words(text).filter((word) => !STOP.has(word)));
const containsWholeName = (text: string, name: string) => {
  const source = words(text);
  const target = words(name);
  return target.length > 0 && source.some((_, index) => target.every((word, offset) => source[index + offset] === word));
};

export function validateEpisodeQuality(episode: Episode, request: CreateEpisodeRequest): QualityResult {
  const issues: QualityIssue[] = [];
  const add = (code: string, message: string, hard = false) => issues.push({ code, message, hard });
  const activeNames = resolveActiveHostNames(request.hostNames, request.hostCount);
  const canonical = ["Maya", "Leo", "Sam"];
  const keys = ["maya", "leo", "sam"] as const;
  const active = keys.slice(0, request.hostCount);
  episode.hosts.forEach((host) => {
    const identityIndex = ["host_maya", "host_leo", "host_sam"].indexOf(host.id);
    const key = active[identityIndex];
    if (!key || host.name !== activeNames[key]) add("host_name_mismatch", "Generated host names must match the validated requested roster.", true);
    const anotherHostUsesOldName = key && active.some((otherKey) => otherKey !== key && activeNames[otherKey] === canonical[identityIndex]);
    if (key && activeNames[key] !== canonical[identityIndex] && !anotherHostUsesOldName && !containsWholeName(request.input, canonical[identityIndex]) && episode.segments.some((s) => containsWholeName(s.text, canonical[identityIndex]))) {
      add("default_name_leak", "A renamed host's old name appears in spoken dialogue.", true);
    }
  });
  const called = (segment: Episode["segments"][number]) => episode.hosts.some((host) => host.id !== segment.speakerId && containsWholeName(segment.text, host.name));
  const calloutTurns = episode.segments.filter(called).length;
  if (!calloutTurns) add("missing_callout", "Add one natural spoken callout to an active co-host.");
  if (calloutTurns / episode.segments.length > 0.6) add("name_spam", "Reduce co-host names repeated across turns.");

  if (request.length === "deep" && (episode.segments.length < 22 || episode.segments.length > 26)) {
    add("deep_turns", "New Deep Dive episodes require 22 to 26 turns.", true);
  }

  const totalWords = episode.segments.reduce((n, segment) => n + words(segment.text).length, 0);
  const perHostWords = episode.hosts.map((host) => episode.segments.filter((s) => s.speakerId === host.id).reduce((n, s) => n + words(s.text).length, 0));
  const perHostTurns = episode.hosts.map((host) => episode.segments.filter((s) => s.speakerId === host.id).length);
  const maxTurnShare = Math.max(...perHostTurns) / episode.segments.length;
  const maxWordShare = Math.max(...perHostWords) / Math.max(1, totalWords);
  const balanced = request.hostCount === 2
    ? maxTurnShare <= 0.65 && maxWordShare <= 0.68
    : perHostTurns.every((n) => n >= 2 && n / episode.segments.length >= 0.18) && maxTurnShare <= 0.48 && maxWordShare <= 0.52;
  if (!balanced) add("speaker_balance", "Balance turns and spoken words across all active hosts.", true);

  const band = request.length === "quick" ? [90, 250] : request.length === "detailed" ? [170, 460] : [580, 820];
  if (totalWords < band[0] || totalWords > band[1]) {
    add("word_count", "Target " + band[0] + "–" + band[1] + " spoken words; current total is " + totalWords + ".", request.length === "deep");
  }
  const contentTokens = episode.segments.map((s) => tokens(s.text));
  let repeated = false;
  for (let i = 0; i < contentTokens.length && !repeated; i += 1) for (let j = i + 1; j < contentTokens.length; j += 1) {
    const a = contentTokens[i], b = contentTokens[j];
    if (a.size < 6 || b.size < 6) continue;
    const intersection = [...a].filter((v) => b.has(v)).length;
    const union = new Set([...a, ...b]).size;
    if (union && intersection / union >= 0.72) { add("repetition", "Turns " + i + " and " + j + " repeat too much wording."); repeated = true; break; }
  }
  if (words(episode.segments[0]?.text ?? "").length < 6) add("opening", "Make the opening substantive and at least six words.");
  if (words(episode.segments.at(-1)?.text ?? "").length < 6) add("closing", "End with a substantive takeaway of at least six words.");
  if (request.input.length >= 120) {
    const source = [...new Set(words(request.input).filter((w) => w.length >= 5 && !STOP.has(w)))];
    const spoken = new Set(words(episode.segments.map((s) => s.text).join(" ")));
    if (source.filter((w) => spoken.has(w)).length < 2) add("grounding", "Use at least two distinctive terms from the supplied notes.");
  }
  return { issues, hardFailures: issues.filter((issue) => issue.hard), warnings: issues.filter((issue) => !issue.hard) };
}
