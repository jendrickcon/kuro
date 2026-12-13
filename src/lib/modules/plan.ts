import { z } from "zod";

export const MAX_BYTES = 4 * 1024 * 1024;
export const PDF = "application/pdf";
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const ModulePlanSchema = z.object({
  words: z.number().int().positive(),
  locked: z.boolean(),
  parts: z.array(z.object({
    title: z.string().min(1).max(72),
    input: z.string().min(10).max(2200),
  })).min(1).max(3),
});
export type ModulePlan = z.infer<typeof ModulePlanSchema>;

export class ModuleError extends Error {}

// Keep excerpts verbatim and ordered. Sample across long chapters instead of
// letting a long introduction crowd out the conclusion in the episode prompt.
function excerpts(words: string[]) {
  const all = words.join(" ");
  if (all.length <= 2200) return all;
  const windows = [];
  for (let index = 0; index < 4; index++) {
    const start = Math.floor(words.length * index / 4);
    const end = Math.floor(words.length * (index + 1) / 4);
    const section = words.slice(start, end).join(" ");
    const snippet = index === 3
      ? section.slice(-540).replace(/^\S+\s/, "")
      : section.slice(0, 540).replace(/\s\S+$/, "");
    windows.push(snippet);
  }
  return windows.join(" […] ");
}

export function planModule(text: string): ModulePlan {
  const words = text.replace(/[\p{Cc}\p{Cf}]/gu, " ").trim().split(/\s+/u);
  if (words.length < 10 || !/\p{L}/u.test(text)) {
    throw new ModuleError("Too little readable text. Try a text-based PDF or DOCX, or paste your notes.");
  }
  if (words.length > 15000 || words.some((w) => w.length > 512)) {
    throw new ModuleError("Split this document into shorter chapters and try again.");
  }
  const count = words.length <= 2500 ? 1 : words.length <= 5000 ? 2 : 3;
  const parts = Array.from({ length: count }, (_, i) => {
    const section = words.slice(Math.floor(i * words.length / count), Math.floor((i + 1) * words.length / count));
    const title = section.slice(0, 9).join(" ").slice(0, 72).trim();
    return { title, input: excerpts(section) };
  });
  return ModulePlanSchema.parse({ words: words.length, locked: words.length > 1500, parts });
}
