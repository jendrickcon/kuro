import { inflateRawSync } from "node:zlib";
import { getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import { ModuleError, PDF, planModule } from "./plan";

const maxPages = 30;
const maxText = 200_000;
const pageError = "Use a document of 30 pages or fewer.";

// Check actual expanded lengths before passing a ZIP to Mammoth. Reject ZIP64,
// encrypted entries and unusually complex archives rather than guessing sizes.
function checkDocx(data: Buffer, signal: AbortSignal) {
  const invalid = new ModuleError("Choose a valid, unencrypted DOCX file.");
  if (data.length < 22) throw invalid;
  const end = data.lastIndexOf(Buffer.from([80, 75, 5, 6]));
  if (data.readUInt32LE(0) !== 0x04034b50 || end < 0 || end + 22 > data.length) throw invalid;
  const count = data.readUInt16LE(end + 10);
  let pos = data.readUInt32LE(end + 16);
  if (count > 512 || pos + data.readUInt32LE(end + 12) !== end) throw invalid;
  let remaining = 16 * 1024 * 1024;
  let found = false;
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted();
    if (pos + 46 > end) throw invalid;
    if (data.readUInt32LE(pos) !== 0x02014b50 || (data.readUInt16LE(pos + 8) & 1)) throw invalid;
    const method = data.readUInt16LE(pos + 10);
    const size = data.readUInt32LE(pos + 20);
    const expanded = data.readUInt32LE(pos + 24);
    const local = data.readUInt32LE(pos + 42);
    const n = data.readUInt16LE(pos + 28);
    const name = data.toString("utf8", pos + 46, pos + 46 + n);
    if (local + 30 > end) throw invalid;
    if (data.readUInt32LE(local) !== 0x04034b50 || ![0, 8].includes(method) || expanded > remaining) throw invalid;
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    if (start + size > end) throw invalid;
    const raw = data.subarray(start, start + size);
    const content = method === 8 ? inflateRawSync(raw, { maxOutputLength: expanded + 1 }) : raw;
    if (content.length !== expanded) throw invalid;
    remaining -= expanded;
    if (name === "docProps/app.xml") {
      const pages = Number(/<Pages>(\d+)<\/Pages>/.exec(content.toString())?.[1] ?? 0);
      if (pages > maxPages) throw new ModuleError(pageError);
    }
    if (name === "word/document.xml") {
      found = true;
      const xml = content.toString();
      const breaks = xml.match(/<w:br\b[^>]*w:type=["']page["']/g)?.length ?? 0;
      const rendered = xml.match(/<w:lastRenderedPageBreak\b/g)?.length ?? 0;
      if (Math.max(breaks, rendered) >= maxPages) throw new ModuleError(pageError);
    }
    pos += 46 + n + data.readUInt16LE(pos + 30) + data.readUInt16LE(pos + 32);
  }
  if (!found || pos !== end) throw invalid;
}

export async function extractPlan(data: Buffer, format: string, signal: AbortSignal) {
  signal.throwIfAborted();
  let text = "";
  if (format === PDF) {
    if (data.toString("ascii", 0, 5) !== "%PDF-") throw new ModuleError("Choose a valid PDF file.");
    const doc = await getDocumentProxy(new Uint8Array(data), { verbosity: 0 });
    try {
      if (doc.numPages > maxPages) throw new ModuleError(pageError);
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        for (const item of content.items) {
          if ("str" in item) text += item.str + " ";
          if (text.length > maxText) throw new ModuleError("Split this PDF into shorter chapters.");
        }
        page.cleanup();
      }
    } finally {
      await doc.loadingTask.destroy();
    }
  } else {
    checkDocx(data, signal);
    text = (await mammoth.extractRawText({ buffer: data })).value;
    if (text.length > maxText) throw new ModuleError("Split this DOCX into shorter chapters.");
  }
  signal.throwIfAborted();
  return planModule(text);
}
