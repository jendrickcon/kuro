/**
 * Manual CLI baker for WP-012.9 "Meet Kuro" master audio & audio-first timeline.
 *
 * Uses @google/genai (already installed) + GEMINI_API_KEY from .env.local:
 *   1. Expressive Gemini 3.8 Flash TTS (Zephyr/Maya, Puck/Leo, Charon/Sam) with
 *      situational speech_metadata.style + inline English <...> vocal tags.
 *   2. Google Lyria 3 Clip Preview (5 x 30s instrumental music beds).
 *   3. Exact silence-trimmed durations -> mathematically zero-overlap beat timeline.
 *   4. 20ms per-speaker RMS envelopes (maya, leo, sam) quantized 0..100.
 *   5. 48 kHz cinema mix (dialogue -2.5 dBFS, SFX -7..-10 dBFS, ambience -19 dBFS,
 *      sidechain-ducked Lyria -13/-21 dBFS) -> public/showcase/meet-kuro-audio.m4a
 *      + public/showcase/meet-kuro-timeline.json.
 *
 * Caches raw generated clips in `.cache/meet-kuro-tts/` & `.cache/meet-kuro-lyria/`
 * (gitignored) so re-mixing never re-pays for generated voices or music.
 *
 * Usage:
 *   node scripts/bake-meet-kuro-master.mjs --confirm-paid-tts
 *   node scripts/bake-meet-kuro-master.mjs --mix-only
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { GoogleGenAI } from "@google/genai";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const TTS_CACHE = path.join(ROOT, ".cache", "meet-kuro-tts");
const LYRIA_CACHE = path.join(ROOT, ".cache", "meet-kuro-lyria");
const MIX_WORK = path.join(ROOT, ".cache", "meet-kuro-mix");
const OUT_M4A = path.join(ROOT, "public", "showcase", "meet-kuro-audio.m4a");
const OUT_JSON = path.join(ROOT, "public", "showcase", "meet-kuro-timeline.json");

const CONFIRM_PAID = process.argv.includes("--confirm-paid-tts");
const MIX_ONLY = process.argv.includes("--mix-only");
const SKIP_LYRIA = process.argv.includes("--skip-lyria");
const SR = 48_000;

if (process.env.CI === "true" || process.env.CI === "1") {
  console.error("Refusing to run paid audio bake inside CI.");
  process.exit(1);
}
if (!CONFIRM_PAID && !MIX_ONLY) {
  console.error("Pass --confirm-paid-tts (or --mix-only to remix cached clips).");
  process.exit(1);
}

// Load GEMINI_API_KEY from .env.local without ever printing it
function loadGeminiKey() {
  if (process.env.GEMINI_API_KEY?.trim()) return process.env.GEMINI_API_KEY.trim();
  const envPath = path.join(ROOT, ".env.local");
  if (fs.existsSync(envPath)) {
    for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = rawLine.match(/^GEMINI_API_KEY=(.+)$/);
      if (m) {
        const val = m[1].trim().replace(/^["']|["']$/g, "");
        if (val) return val;
      }
    }
  }
  return "";
}

fs.mkdirSync(TTS_CACHE, { recursive: true });
fs.mkdirSync(LYRIA_CACHE, { recursive: true });
fs.mkdirSync(MIX_WORK, { recursive: true });
fs.mkdirSync(path.dirname(OUT_M4A), { recursive: true });

// Voice casting matched to Kuro's Deepgram cast
const VOICE_CAST = {
  Maya: "Zephyr", // bright, clear, confident young American female
  Leo: "Puck", // expressive, engaging, upbeat young-adult male
  Sam: "Charon", // composed, warm, clear young-adult male
};

// Canonical 20 visual beats from src/lib/showcase/meet-kuro-showcase.ts
const ORIG_BEATS = [
  { id: "a1", origStart: 0, origEnd: 6, scene: "studio", artStyle: "Editorial Vector", shot: "wide", transitionIn: null, transitionDuration: 0.8, actors: ["maya", "leo"], entryBreath: 0.48, tailBreath: 0.45 },
  { id: "a2", origStart: 6, origEnd: 10, scene: "studio", artStyle: "Editorial Vector", shot: "wide", transitionIn: null, transitionDuration: 0.8, actors: ["maya", "leo"], entryBreath: 0.25, tailBreath: 0.4 },
  { id: "a3", origStart: 10, origEnd: 13, scene: "studio", artStyle: "Editorial Vector", shot: "wide", transitionIn: null, transitionDuration: 0.8, actors: ["maya", "leo", "kuro"], entryBreath: 0.28, tailBreath: 0.55 },
  { id: "a4", origStart: 13, origEnd: 17, scene: "studio", artStyle: "Editorial Vector", shot: "wide", transitionIn: "glitch", transitionDuration: 4.0, actors: ["maya", "leo", "kuro"], entryBreath: 0.2, tailBreath: 1.4 },
  { id: "a5", origStart: 17, origEnd: 18, scene: "train", artStyle: "Paper Cutout", shot: "frontHalf", transitionIn: "flicker", transitionDuration: 1.0, actors: ["stu"], entryBreath: 0, tailBreath: 0 },
  { id: "b1", origStart: 18, origEnd: 22, scene: "train", artStyle: "Paper Cutout", shot: "frontHalf", transitionIn: null, transitionDuration: 0.8, actors: ["stu"], entryBreath: 0, tailBreath: 0 },
  { id: "b2", origStart: 22, origEnd: 25, scene: "train", artStyle: "Paper Cutout", shot: "insertPhone", transitionIn: null, transitionDuration: 0, actors: ["stu", "kuro"], entryBreath: 0, tailBreath: 0 },
  { id: "b3", origStart: 25, origEnd: 26, scene: "train", artStyle: "Paper Cutout", shot: "frontHalf", transitionIn: null, transitionDuration: 0.8, actors: ["stu"], entryBreath: 0, tailBreath: 0 },
  { id: "b4", origStart: 26, origEnd: 30, scene: "aisle", artStyle: "Paper Cutout", shot: "wideAisle", transitionIn: null, transitionDuration: 0.8, actors: ["maya", "leo", "kuro"], entryBreath: 0.34, tailBreath: 0.32 },
  { id: "b5", origStart: 30, origEnd: 34, scene: "aisle", artStyle: "Paper Cutout", shot: "wideAisle", transitionIn: null, transitionDuration: 0.8, actors: ["maya", "leo", "kuro"], entryBreath: 0.48, tailBreath: 0.42 },
  { id: "c1", origStart: 34, origEnd: 40.5, scene: "neighborhood", artStyle: "Risograph", shot: "wide", transitionIn: "doorSlide", transitionDuration: 1.2, actors: ["maya", "leo"], entryBreath: 0.44, tailBreath: 0.48 },
  { id: "c2", origStart: 40.5, origEnd: 44.0, scene: "classroom", artStyle: "Editorial Vector", shot: "wide", transitionIn: "bellWipe", transitionDuration: 1.0, actors: ["maya", "leo"], entryBreath: 0.42, tailBreath: 0.35 },
  { id: "c2b", origStart: 44.0, origEnd: 47.0, scene: "classroom", artStyle: "Editorial Vector", shot: "halfBody", transitionIn: null, transitionDuration: 0.8, actors: ["maya", "leo", "sam"], entryBreath: 0.28, tailBreath: 0.9 },
  { id: "c2c", origStart: 47.0, origEnd: 48.0, scene: "classroom", artStyle: "Editorial Vector", shot: "halfBody", transitionIn: null, transitionDuration: 0, actors: ["maya", "leo", "sam"], entryBreath: 0, tailBreath: 0, fixedDur: 1.05 },
  { id: "c3", origStart: 48.0, origEnd: 55.5, scene: "space", artStyle: "Pixel Art", shot: "wide", transitionIn: "windowZoom", transitionDuration: 1.6, actors: ["maya", "leo", "sam"], entryBreath: 0.42, tailBreath: 0.55 },
  { id: "c4", origStart: 55.5, origEnd: 64.5, scene: "forest", artStyle: "Claymation", shot: "wide", transitionIn: "claySquish", transitionDuration: 1.0, actors: ["maya", "leo", "sam"], entryBreath: 0.42, tailBreath: 0.55 },
  { id: "c5", origStart: 64.5, origEnd: 73.0, scene: "sketchbook", artStyle: "Sketchbook", shot: "wide", transitionIn: "pagePullback", transitionDuration: 1.5, actors: ["maya", "leo", "kuro"], entryBreath: 0.4, tailBreath: 0.6 },
  { id: "c6", origStart: 73.0, origEnd: 80.5, scene: "noir", artStyle: "Noir", shot: "wide", transitionIn: "inkToRain", transitionDuration: 1.0, actors: ["maya", "leo", "sam"], entryBreath: 0.48, tailBreath: 0.6 },
  { id: "d1", origStart: 80.5, origEnd: 83.5, scene: "train", artStyle: "Paper Cutout", shot: "frontHalf", transitionIn: "haloShrink", transitionDuration: 3.0, actors: ["stu"], entryBreath: 0.95, tailBreath: 0.45 },
  { id: "d2", origStart: 83.5, origEnd: 88.5, scene: "train", artStyle: "Paper Cutout", shot: "frontHalf", transitionIn: null, transitionDuration: 0.8, actors: ["stu", "kuro"], entryBreath: 0.35, tailBreath: 0.6 },
  { id: "d3", origStart: 88.5, origEnd: 93.0, scene: "lockup", artStyle: "Editorial Vector", shot: "wide", transitionIn: null, transitionDuration: 0, actors: ["kuro"], entryBreath: 0, tailBreath: 0 },
];

// All 29 expressive spoken dialogue lines with verbatim text (<...> tags only) & speech_metadata.style
const DIALOGUE_LINES = [
  { id: "a1-0", beatId: "a1", speaker: "Maya", origT: 0.5, gapAfter: 0.26, style: "casual, warm, relatable young college podcast co-host chatting relaxed at a microphone", ttsText: "Real talk — podcasts have saved so many of my commutes.", captionText: "Real talk — podcasts have saved so many of my commutes." },
  { id: "a1-1", beatId: "a1", speaker: "Leo", origT: 3.3, gapAfter: 0.28, style: "upbeat, warm, agreeing friend with light playful energy", ttsText: "Same. <chuckle> That's why students download them like crazy.", captionText: "Same. That's why students download them like crazy." },
  { id: "a2-0", beatId: "a2", speaker: "Maya", origT: 6.2, gapAfter: 0.28, style: "engaging, lively, enthusiastically pointing at a chart", ttsText: "And look — students spend hours a week just in transit…", captionText: "And look — students spend hours a week just in transit…" },
  { id: "a3-0", beatId: "a3", speaker: "Leo", origT: 10.3, gapAfter: 0.16, style: "puzzled, hesitant, curious rising pitch", ttsText: "Uh… <short pause> is the graph supposed to do that?", captionText: "Uh… is the graph supposed to do that?" },
  { id: "a4-0", beatId: "a4", speaker: "Maya", origT: 13.3, gapAfter: 0.22, style: "startled, panicked, interrupting rapidly as the studio glitches", ttsText: "<gasp> Wait, wait, wait—", captionText: "Wait, wait, wait—" },

  { id: "b4-0", beatId: "b4", speaker: "Leo", origT: 26.3, gapAfter: 0.18, style: "shocked, breathless, half-laughing disbelief", ttsText: "Did we just fall out of someone's phone?!", captionText: "Did we just fall out of someone's phone?!" },
  { id: "b4-1", beatId: "b4", speaker: "Maya", origT: 28.3, gapAfter: 0.28, style: "amused, bold, energized and smiling", ttsText: "That's Kuro. <short pause> Honestly? Follow him.", captionText: "That's Kuro. Honestly? Follow him." },
  { id: "b5-0", beatId: "b5", speaker: "Maya", origT: 31.3, gapAfter: 0.18, style: "urgent, playful call-out while running down a train aisle", ttsText: "He's headed for the doors — come on!", captionText: "He's headed for the doors — come on!" },
  { id: "b5-1", beatId: "b5", speaker: "Leo", origT: 32.9, gapAfter: 0.28, style: "grinning, upbeat, ready for adventure while jogging", ttsText: "Wherever he goes, the show goes.", captionText: "Wherever he goes, the show goes." },

  { id: "c1-0", beatId: "c1", speaker: "Maya", origT: 34.4, gapAfter: 0.24, style: "delighted, slightly breathless outdoor running pace", ttsText: "Outside already? Look — he's hopping on everyone!", captionText: "Outside already? Look — he's hopping on everyone!" },
  { id: "c1-1", beatId: "c1", speaker: "Maya", origT: 36.4, gapAfter: 0.26, style: "bright, amazed, excited discovery", ttsText: "Their notes are flying up… he's turning them into a script.", captionText: "Their notes are flying up… he's turning them into a script." },
  { id: "c1-2", beatId: "c1", speaker: "Leo", origT: 38.4, gapAfter: 0.28, style: "excited, breezy, enthusiastic", ttsText: "Pasted notes, a quick topic — anything works.", captionText: "Pasted notes, a quick topic — anything works." },

  { id: "c2-0", beatId: "c2", speaker: "Maya", origT: 40.8, gapAfter: 0.26, style: "surprised, bright curiosity", ttsText: "A school bell? Kuro's taking us to class.", captionText: "A school bell? Kuro's taking us to class." },
  { id: "c2-1", beatId: "c2", speaker: "Leo", origT: 42.5, gapAfter: 0.28, style: "genuinely impressed, warm admiration", ttsText: "Look — he turned that handout into a diagram on the board.", captionText: "Look — he turned that handout into a diagram on the board." },
  { id: "c2b-0", beatId: "c2b", speaker: "Maya", origT: 44.2, gapAfter: 0.28, style: "thoughtful, warm, setting up a friend joining the show", ttsText: "Two voices help — but a third could ask what we'd miss…", captionText: "Two voices help — but a third could ask what we'd miss…" },
  { id: "c2b-1", beatId: "c2b", speaker: "Sam", origT: 45.8, gapAfter: 0.28, style: "warm, confident, smooth charming entrance with friendly smile", ttsText: "<chuckle> Room for one more? Three voices, clearer ideas.", captionText: "Room for one more? Three voices, clearer ideas." },

  { id: "c3-0", beatId: "c3", speaker: "Maya", origT: 48.4, gapAfter: 0.16, style: "startled yell looking straight up in shock", ttsText: "<gasp> Kuro, that's the ceiling!", captionText: "Kuro, that's the ceiling!" },
  { id: "c3-1", beatId: "c3", speaker: "Leo", origT: 50.2, gapAfter: 0.24, style: "weightless, amazed, laughing joyfully in zero gravity", ttsText: "<laugh> Okay, this is NOT a normal study session.", captionText: "Okay, this is NOT a normal study session." },
  { id: "c3-2", beatId: "c3", speaker: "Maya", origT: 52.6, gapAfter: 0.28, style: "amused, floating cheerfully, playful chuckle", ttsText: "Synced captions, though!", captionText: "Synced captions, though!" },

  { id: "c4-0", beatId: "c4", speaker: "Leo", origT: 55.9, gapAfter: 0.24, style: "playful amazement, bright energy", ttsText: "Kuro just swapped the whole art style on us!", captionText: "Kuro just swapped the whole art style on us!" },
  { id: "c4-1", beatId: "c4", speaker: "Sam", origT: 57.6, gapAfter: 0.28, style: "comically bewildered, puzzled realizing he has bunny ears", ttsText: "Wait — <short pause> am I a bunny?", captionText: "Wait — am I a bunny?" },
  { id: "c4-2", beatId: "c4", speaker: "Maya", origT: 59.7, gapAfter: 0.28, style: "warm, proud showcase smile, confident and clear", ttsText: "Six art styles, six casts — one for every topic.", captionText: "Six art styles, six casts — one for every topic." },

  { id: "c5-0", beatId: "c5", speaker: "Leo", origT: 64.8, gapAfter: 0.26, style: "wide-eyed wonder, softly amazed", ttsText: "Hold on — this whole forest is a drawing?", captionText: "Hold on — this whole forest is a drawing?" },
  { id: "c5-1", beatId: "c5", speaker: "Maya", origT: 66.9, gapAfter: 0.28, style: "warm, crisp clarity, reassuring and bright", ttsText: "Visuals that show up right when we explain them.", captionText: "Visuals that show up right when we explain them." },

  { id: "c6-0", beatId: "c6", speaker: "Maya", origT: 73.4, gapAfter: 0.28, style: "hushed, dramatic 1950s noir broadcast anchor speaking low near the mic", ttsText: "Storm outside… and the signal's dropping.", captionText: "Storm outside… and the signal's dropping." },
  { id: "c6-1", beatId: "c6", speaker: "Leo", origT: 76.2, gapAfter: 0.26, style: "cool, reassuring, calm low-key noir delivery", ttsText: "No signal? Still playing — saved offline.", captionText: "No signal? Still playing — saved offline." },
  { id: "c6-2", beatId: "c6", speaker: "Sam", origT: 78.4, gapAfter: 0.28, style: "smooth, deadpan, velvety noir closer", ttsText: "And exportable as video.", captionText: "And exportable as video." },

  { id: "d1-0", beatId: "d1", speaker: "Leo", origT: 82.0, gapAfter: 0.28, style: "warm, relieved, gentle smile after a wild trip", ttsText: "<chuckle> He brought us right back to where we started.", captionText: "He brought us right back to where we started." },
  { id: "d2-0", beatId: "d2", speaker: "Maya", origT: 84.0, gapAfter: 0.28, style: "gentle, inviting smile, cozy curious ending", ttsText: "So… <short pause> where to next?", captionText: "So… where to next?" },
];

// Non-spoken ambience/event captions preserved on their beats
const NON_SPOKEN_CAPTIONS = [
  { beatId: "a3", relT: 1.8, speaker: "Kuro", text: "♪ *pop*" },
  { beatId: "a5", relT: 0, speaker: "", text: "(calm train ambience)" },
  { beatId: "b1", relT: 0, speaker: "", text: "(calm train ambience)" },
  { beatId: "b2", relT: 0.3, speaker: "", text: "*glitch*" },
  { beatId: "b2", relT: 1.8, speaker: "Kuro", text: "*pop*" },
  { beatId: "b3", relT: 0, speaker: "", text: "(phone flickers)" },
  { beatId: "b5", relT: 0.6, speaker: "Kuro", text: "♪" },
  { beatId: "d1", relT: 0.2, speaker: "Kuro", text: "♪" },
  { beatId: "d3", relT: 0.5, speaker: "", text: "More voices. Clearer ideas." },
];

const LYRIA_BEDS = [
  {
    id: "bed-1-studio",
    prompt: "Warm upbeat modern lo-fi Rhodes electric piano, soft brushed drums, warm upright bass groove for a cozy creative podcast studio intro, 96 BPM, bright and friendly. Instrumental only, no vocals, no lyrics, no singing.",
  },
  {
    id: "bed-2-adventure",
    prompt: "Bright joyful Pixar-style indie acoustic guitar, playful marimba melody, light handclaps, cheerful bouncy travel adventure groove, 118 BPM, warm production. Instrumental only, no vocals, no lyrics, no singing.",
  },
  {
    id: "bed-3-space",
    prompt: "Sparkling playful retro 8-bit chiptune melody in C major, floating zero-gravity cosmic synth arpeggios, cute video game space adventure groove, 124 BPM. Instrumental only, no vocals, no lyrics, no singing.",
  },
  {
    id: "bed-4-forest",
    prompt: "Warm whimsical stop-motion plucked acoustic strings, gentle celesta and glockenspiel melody, soft woodblock rhythm, charming storybook forest feel, 108 BPM. Instrumental only, no vocals, no lyrics, no singing.",
  },
  {
    id: "bed-5-noir-jazz",
    prompt: "Moody 1950s rainy night noir jazz trio with walking upright bass, gentle brushed snare, soft warm muted trumpet notes and dark Rhodes chords, 82 BPM, cinematic cozy detective vibe. Instrumental only, no vocals, no lyrics, no singing.",
  },
  {
    id: "bed-6-finale",
    prompt: "Warm uplifting cinematic indie synth pad crescendo with sparkling golden harp arpeggio and soft triumphant bell chime resolution, inspiring cozy podcast outro, 98 BPM. Instrumental only, no vocals, no lyrics, no singing.",
  },
];

// ======================== WAV HELPERS ========================
function parseWav(buf) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.subarray(0, 4).toString("ascii") !== "RIFF" || buf.subarray(8, 12).toString("ascii") !== "WAVE") {
    throw new Error("Not a RIFF WAVE buffer");
  }
  let pos = 12;
  let fmt = null;
  let dataStart = -1;
  let dataSize = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.subarray(pos, pos + 4).toString("ascii");
    const size = view.getUint32(pos + 4, true);
    pos += 8;
    if (id === "fmt ") {
      fmt = {
        audioFormat: view.getUint16(pos, true),
        channels: view.getUint16(pos + 2, true),
        sampleRate: view.getUint32(pos + 4, true),
        bitsPerSample: view.getUint16(pos + 14, true),
      };
    } else if (id === "data") {
      dataStart = pos;
      dataSize = size;
    }
    pos += size + (size % 2);
  }
  if (!fmt || dataStart < 0) throw new Error("Missing fmt or data chunk in WAV");
  const bytesPerSample = fmt.bitsPerSample / 8;
  const frameCount = Math.floor(Math.min(dataSize, buf.length - dataStart) / (bytesPerSample * fmt.channels));
  const mono = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    for (let c = 0; c < fmt.channels; c++) {
      const off = dataStart + (i * fmt.channels + c) * bytesPerSample;
      if (fmt.audioFormat === 3 && fmt.bitsPerSample === 32) {
        sum += view.getFloat32(off, true);
      } else if (fmt.bitsPerSample === 16) {
        sum += view.getInt16(off, true) / 32768;
      } else if (fmt.bitsPerSample === 24) {
        let v = buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16);
        if (v & 0x800000) v |= 0xff000000;
        sum += v / 8388608;
      } else {
        throw new Error(`Unsupported WAV format ${fmt.audioFormat}/${fmt.bitsPerSample}`);
      }
    }
    mono[i] = sum / fmt.channels;
  }
  return { samples: mono, sampleRate: fmt.sampleRate };
}

function writeWav16Mono(filePath, samples, sampleRate) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function resampleLinear(src, srcRate, dstRate) {
  if (srcRate === dstRate) return Float32Array.from(src);
  const ratio = srcRate / dstRate;
  const outLen = Math.max(1, Math.round(src.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const p = i * ratio;
    const idx = Math.floor(p);
    const frac = p - idx;
    const a = src[idx] ?? 0;
    const b = src[Math.min(src.length - 1, idx + 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

function trimSilenceWithFade(samples, sampleRate, threshDb = -45) {
  const thresh = Math.pow(10, threshDb / 20);
  const padSamples = Math.round(sampleRate * 0.035);
  let first = 0;
  while (first < samples.length && Math.abs(samples[first]) < thresh) first++;
  let last = samples.length - 1;
  while (last > first && Math.abs(samples[last]) < thresh) last--;
  if (first >= last) return new Float32Array(0);
  first = Math.max(0, first - padSamples);
  last = Math.min(samples.length - 1, last + padSamples);
  const out = samples.slice(first, last + 1);
  const fade = Math.min(Math.round(sampleRate * 0.04), Math.floor(out.length / 4));
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    out[i] *= w;
    out[out.length - 1 - i] *= w;
  }
  return out;
}

function computeRms(buf) {
  if (!buf.length) return 0;
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

function computeActiveRms(buf, gate = 0.004) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (Math.abs(v) > gate) {
      sum += v * v;
      count++;
    }
  }
  return count ? Math.sqrt(sum / count) : 0;
}

function toDb(lin) {
  return lin > 1e-8 ? (20 * Math.log10(lin)).toFixed(1) : "-inf";
}

function computePeak(buf) {
  let p = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > p) p = a;
  }
  return p;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function isQuotaError(err) {
  const msg = String(err?.message || err || "");
  return /\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg);
}

// ======================== GEMINI 3.8 TTS BAKE ========================

function splitIntoNLines(samples, sampleRate, count) {
  if (count <= 1) return [samples];
  const win = Math.round(sampleRate * 0.02); // 20ms frames
  const thresh = Math.pow(10, -36 / 20);
  const nFrames = Math.floor(samples.length / win);
  // Trim outer silence first so gaps are strictly interior
  let first = 0;
  let last = nFrames - 1;
  const framePeak = (idx) => {
    let p = 0;
    const base = idx * win;
    for (let j = 0; j < win; j++) {
      const a = Math.abs(samples[base + j]);
      if (a > p) p = a;
    }
    return p;
  };
  while (first < nFrames && framePeak(first) < thresh) first++;
  while (last > first && framePeak(last) < thresh) last--;
  const gaps = [];
  let gStart = -1;
  for (let i = first; i <= last; i++) {
    if (framePeak(i) < thresh) {
      if (gStart < 0) gStart = i;
    } else if (gStart >= 0) {
      const len = i - gStart;
      if (len * win >= sampleRate * 0.24) {
        gaps.push({ mid: Math.round((gStart + len * 0.5) * win), len, startFrame: gStart, endFrame: i });
      }
      gStart = -1;
    }
  }
  // Pick the (count - 1) longest silence gaps, keeping minimum speech duration >= 0.45s between splits
  gaps.sort((a, b) => b.len - a.len);
  const chosen = [];
  const minSpeechSamples = Math.round(sampleRate * 0.42);
  for (const g of gaps) {
    if (chosen.length >= count - 1) break;
    if (g.mid < (first * win) + minSpeechSamples) continue;
    if ((last * win) - g.mid < minSpeechSamples) continue;
    if (chosen.every((c) => Math.abs(c.mid - g.mid) >= minSpeechSamples)) {
      chosen.push(g);
    }
  }
  if (chosen.length !== count - 1) return null;
  chosen.sort((a, b) => a.mid - b.mid);
  const out = [];
  let prev = 0;
  for (const c of chosen) {
    out.push(samples.slice(prev, c.mid));
    prev = c.mid;
  }
  out.push(samples.slice(prev));
  return out;
}

function parseRetryMs(err) {
  const m = String(err?.message || err || "").match(/retry in (\d+(?:\.\d+)?)s/i);
  if (m) return Math.ceil((parseFloat(m[1]) + 2.5) * 1000);
  return 22_000;
}

async function callGeminiTtsSingleSpeakerBatch(ai, model, speaker, lines) {
  const voice = VOICE_CAST[speaker];
  const content = lines.map((line, idx) => ({
    type: "text",
    text: idx < lines.length - 1 ? `${line.ttsText} <long pause> <long pause>` : line.ttsText,
    annotations: [{ type: "speech_metadata", style: line.style }],
  }));
  const interaction = await ai.interactions.create({
    model,
    input: [{ type: "user_input", content }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice }] },
  });
  const data = interaction?.output_audio?.data;
  if (!data) throw new Error(`Empty batch output_audio from ${model} for ${speaker}`);
  return Buffer.from(data, "base64");
}

function cachePathForLine(line) {
  return path.join(TTS_CACHE, `${line.id}-${line.speaker.toLowerCase()}.wav`);
}

function cacheMetaForLine(line) {
  return path.join(TTS_CACHE, `${line.id}-${line.speaker.toLowerCase()}.json`);
}

async function bakeAllVoices(ai) {
  const modelsTried = {};
  const failed = [];

  // Record already-cached lines
  const uncachedBySpeaker = { Maya: [], Leo: [], Sam: [] };
  for (const line of DIALOGUE_LINES) {
    const wavPath = cachePathForLine(line);
    const metaPath = cacheMetaForLine(line);
    if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 2000) {
      const meta = fs.existsSync(metaPath)
        ? JSON.parse(fs.readFileSync(metaPath, "utf8"))
        : { model: "cached" };
      modelsTried[meta.model] = (modelsTried[meta.model] || 0) + 1;
    } else {
      uncachedBySpeaker[line.speaker].push(line);
    }
  }

  if (MIX_ONLY) {
    for (const spk of ["Maya", "Leo", "Sam"]) {
      for (const l of uncachedBySpeaker[spk]) failed.push(l.id);
    }
  } else {
    // Batch up to 4 lines per single-speaker call (100% pure gemini-3.8-flash-tts, respects 3 RPM Free Tier!)
    const batches = [];
    for (const spk of ["Maya", "Leo", "Sam"]) {
      const list = uncachedBySpeaker[spk];
      for (let i = 0; i < list.length; i += 3) {
        batches.push({ speaker: spk, lines: list.slice(i, i + 3) });
      }
    }
    console.log(`[TTS] ${batches.length} batched gemini-3.8-flash-tts calls queued for remaining lines`);

    let lastCallMs = 0;
    let useLiteFallback = false;
    const pacedWait = async () => {
      const elapsed = Date.now() - lastCallMs;
      if (lastCallMs > 0 && elapsed < 21_500) {
        const waitMs = 21_500 - elapsed;
        console.log(`[TTS] pacing ${(waitMs / 1000).toFixed(1)}s for 3 RPM tier...`);
        await sleep(waitMs);
      }
    };

    for (let bi = 0; bi < batches.length; bi++) {
      const batch = batches[bi];
      const model = useLiteFallback ? "gemini-3.8-flash-lite-tts" : "gemini-3.8-flash-tts";
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        await pacedWait();
        lastCallMs = Date.now();
        try {
          const buf = await callGeminiTtsSingleSpeakerBatch(ai, model, batch.speaker, batch.lines);
          if (batch.lines.length === 1) {
            const l = batch.lines[0];
            fs.writeFileSync(cachePathForLine(l), buf);
            fs.writeFileSync(cacheMetaForLine(l), JSON.stringify({ id: l.id, speaker: l.speaker, voice: VOICE_CAST[l.speaker], model }));
            modelsTried[model] = (modelsTried[model] || 0) + 1;
            console.log(`[TTS] Batch ${bi + 1}/${batches.length} ${l.id} (${batch.speaker}) via ${model} (${buf.length}B)`);
            ok = true;
          } else {
            const parsed = parseWav(buf);
            const parts = splitIntoNLines(parsed.samples, parsed.sampleRate, batch.lines.length);
            if (!parts) {
              // Save raw batch WAV for inspection and fall back to single-line queue
              fs.writeFileSync(path.join(TTS_CACHE, `debug-batch-${bi}-${batch.speaker}.wav`), buf);
              console.warn(`[TTS-SPLIT] Could not cleanly split ${batch.lines.length} lines for ${batch.lines.map((l) => l.id).join(",")}; falling back to singles`);
              for (const l of batch.lines) batches.push({ speaker: batch.speaker, lines: [l] });
              ok = true;
            } else {
              parts.forEach((p, idx) => {
                const l = batch.lines[idx];
                writeWav16Mono(cachePathForLine(l), p, parsed.sampleRate);
                fs.writeFileSync(cacheMetaForLine(l), JSON.stringify({ id: l.id, speaker: l.speaker, voice: VOICE_CAST[l.speaker], model }));
                modelsTried[model] = (modelsTried[model] || 0) + 1;
              });
              console.log(`[TTS] Batch ${bi + 1}/${batches.length} [${batch.lines.map((l) => l.id).join(", ")}] (${batch.speaker}/${VOICE_CAST[batch.speaker]}) via ${model} split OK (${parts.map((p) => (p.length / parsed.sampleRate).toFixed(2) + "s").join(", ")})`);
              ok = true;
            }
          }
        } catch (err) {
          const msg = String(err?.message || err);
          if (isQuotaError(err)) {
            if (/per day|daily/i.test(msg) && !useLiteFallback) {
              console.warn(`[TTS] Daily quota hit on ${model}, switching to gemini-3.8-flash-lite-tts`);
              useLiteFallback = true;
              break;
            }
            const waitMs = parseRetryMs(err);
            console.warn(`[TTS] 429 on batch ${bi + 1}, waiting ${(waitMs / 1000).toFixed(1)}s: ${msg.slice(0, 120)}`);
            await sleep(waitMs);
            lastCallMs = 0;
          } else {
            console.error(`[TTS-ERR] Batch ${bi + 1}: ${msg.slice(0, 180)}`);
            break;
          }
        }
      }
      if (!ok) {
        if (useLiteFallback) {
          // Retry this batch once with lite model
          try {
            await sleep(4000);
            const buf = await callGeminiTtsSingleSpeakerBatch(ai, "gemini-3.8-flash-lite-tts", batch.speaker, batch.lines);
            const parsed = parseWav(buf);
            const parts = batch.lines.length === 1 ? [parsed.samples] : splitIntoNLines(parsed.samples, parsed.sampleRate, batch.lines.length);
            if (parts) {
              parts.forEach((p, idx) => {
                const l = batch.lines[idx];
                writeWav16Mono(cachePathForLine(l), p, parsed.sampleRate);
                fs.writeFileSync(cacheMetaForLine(l), JSON.stringify({ id: l.id, speaker: l.speaker, voice: VOICE_CAST[l.speaker], model: "gemini-3.8-flash-lite-tts" }));
                modelsTried["gemini-3.8-flash-lite-tts"] = (modelsTried["gemini-3.8-flash-lite-tts"] || 0) + 1;
              });
              console.log(`[TTS-LITE] Batch ${bi + 1} OK`);
              continue;
            }
          } catch (liteErr) {
            console.error(`[TTS-LITE-FAIL] ${String(liteErr?.message || liteErr).slice(0, 140)}`);
          }
        }
        for (const l of batch.lines) failed.push(l.id);
      }
    }
  }
  console.log("[TTS] Summary:", { total: DIALOGUE_LINES.length, failed: failed.length, failedIds: failed, models: modelsTried });
  if (failed.length > 0) {
    throw new Error(`TTS bake incomplete (${failed.length} failed: ${failed.join(", ")})`);
  }
  return modelsTried;
}

// ======================== GOOGLE LYRIA MUSIC BEDS ========================
async function bakeLyriaBeds(ai) {
  const results = {};
  for (const bed of LYRIA_BEDS) {
    const mp3Path = path.join(LYRIA_CACHE, `${bed.id}.mp3`);
    const wavPath = path.join(LYRIA_CACHE, `${bed.id}.wav`);
    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 20_000) {
      results[bed.id] = { path: mp3Path, mime: "audio/mpeg", cached: true };
      continue;
    }
    if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 20_000) {
      results[bed.id] = { path: wavPath, mime: "audio/wav", cached: true };
      continue;
    }
    if (MIX_ONLY || SKIP_LYRIA) continue;
    try {
      const interaction = await ai.interactions.create({
        model: "lyria-3-clip-preview",
        input: bed.prompt,
      });
      const audio = interaction?.output_audio;
      if (!audio?.data) throw new Error(`No output_audio returned for ${bed.id}`);
      const buf = Buffer.from(audio.data, "base64");
      const isWav = buf.subarray(0, 4).toString("ascii") === "RIFF";
      const outPath = isWav ? wavPath : mp3Path;
      fs.writeFileSync(outPath, buf);
      results[bed.id] = { path: outPath, mime: isWav ? "audio/wav" : "audio/mpeg", bytes: buf.length, model: "lyria-3-clip-preview" };
      console.log(`[LYRIA] ${bed.id} saved (${buf.length}B, ${isWav ? "wav" : "mp3"})`);
      await sleep(500);
    } catch (err) {
      console.warn(`[LYRIA-WARN] ${bed.id} failed via lyria-3-clip-preview: ${String(err?.message || err).slice(0, 200)}`);
    }
  }
  console.log("[LYRIA] Summary:", Object.keys(results));
  return results;
}

// ======================== AUDIO SYNTHESIS (48 kHz) ========================
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function addSample(buf, idx, val) {
  if (idx >= 0 && idx < buf.length) buf[idx] += val;
}

function synthGlitch(buf, startSec, durSec, gain, seed = 101) {
  const rng = makeRng(seed);
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  let hold = 0;
  let holdStep = 18;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.sin((i / len) * Math.PI);
    if (i % holdStep === 0) {
      holdStep = 8 + Math.floor(rng() * 46);
      hold = (rng() * 2 - 1) * 0.72 + Math.sin(t * 2 * Math.PI * (340 + rng() * 980)) * 0.42;
    }
    const burst = Math.sin(t * 2 * Math.PI * 19) > -0.25 ? 1 : 0.15;
    addSample(buf, start + i, hold * env * burst * gain);
  }
}

function synthPop(buf, startSec, gain = 0.55, f0 = 320, f1 = 980) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(0.16 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const freq = f0 + (f1 - f0) * Math.pow(u, 0.45);
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.sin(Math.min(1, u * 18) * (Math.PI / 2)) * Math.exp(-u * 14);
    addSample(buf, start + i, (Math.sin(phase) + 0.35 * Math.sin(phase * 2)) * env * gain);
  }
}

function synthChime(buf, startSec, notes, gain = 0.28, spacing = 0.08, decay = 4.6) {
  notes.forEach((freq, idx) => {
    const start = Math.floor((startSec + idx * spacing) * SR);
    const len = Math.floor(1.4 * SR);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const env = Math.min(1, t * 180) * Math.exp(-t * decay);
      const val =
        Math.sin(2 * Math.PI * freq * t) * 0.7 +
        Math.sin(2 * Math.PI * freq * 2.0 * t) * 0.22 +
        Math.sin(2 * Math.PI * freq * 3.0 * t) * 0.08;
      addSample(buf, start + i, val * env * gain);
    }
  });
}

function synthWhoosh(buf, startSec, durSec, gain = 0.42, rise = true, seed = 202) {
  const rng = makeRng(seed);
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const env = Math.pow(Math.sin(u * Math.PI), 1.3);
    const cutoff = rise ? 260 + 2600 * u : 2400 - 2000 * u;
    const a = 1 - Math.exp((-2 * Math.PI * cutoff) / SR);
    const n = rng() * 2 - 1;
    lp1 += a * (n - lp1);
    lp2 += a * (lp1 - lp2);
    addSample(buf, start + i, lp2 * env * gain * 2.4);
  }
}

function synthDoors(buf, startSec, gain = 0.44) {
  // Two-tone metro chime
  synthChime(buf, startSec, [659.25, 523.25], gain * 0.85, 0.22, 3.2);
  // Pneumatic hiss + slide
  const rng = makeRng(303);
  const start = Math.floor((startSec + 0.12) * SR);
  const len = Math.floor(1.15 * SR);
  let hpPrev = 0;
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const env = Math.sin(u * Math.PI) * (0.65 + 0.35 * Math.exp(-u * 5));
    const n = rng() * 2 - 1;
    lp += 0.28 * (n - lp);
    const hp = lp - hpPrev;
    hpPrev = lp * 0.9;
    addSample(buf, start + i, hp * env * gain * 1.45);
  }
}

function synthSchoolBell(buf, startSec, durSec = 1.05, gain = 0.38) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const clapper = 0.5 + 0.5 * Math.sign(Math.sin(2 * Math.PI * 19 * t));
    const strike = 0.55 + 0.45 * clapper;
    const env = Math.min(1, t * 240) * Math.exp(-t * 1.9);
    const tone =
      Math.sin(2 * Math.PI * 1046.5 * t) * 0.45 +
      Math.sin(2 * Math.PI * 2093.0 * t) * 0.28 +
      Math.sin(2 * Math.PI * 2790.0 * t) * 0.18 +
      Math.sin(2 * Math.PI * 3310.0 * t) * 0.1;
    addSample(buf, start + i, tone * strike * env * gain);
  }
}

function synthCrtBonk(buf, startSec, gain = 0.58) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(0.24 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 148 * Math.exp(-t * 22) + 64;
    phase += (2 * Math.PI * f) / SR;
    const body = Math.sin(phase) * Math.exp(-t * 18);
    const hollow = Math.sin(2 * Math.PI * 312 * t) * Math.exp(-t * 32) * 0.45;
    addSample(buf, start + i, (body + hollow) * gain);
  }
}

function synthTapeClick(buf, startSec, gain = 0.52) {
  const rng = makeRng(404);
  const start = Math.floor(startSec * SR);
  const len = Math.floor(0.08 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 95);
    const click = (Math.sin(2 * Math.PI * 1450 * t) * 0.5 + (rng() * 2 - 1) * 0.75) * env;
    addSample(buf, start + i, click * gain);
  }
}

function synthPencilScratches(buf, startSec, durSec, gain = 0.24, seed = 505) {
  const rng = makeRng(seed);
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  let bp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const stroke = Math.max(0, Math.sin(t * 2 * Math.PI * 3.1) * 0.8 + Math.sin(t * 2 * Math.PI * 7.3) * 0.2);
    const n = rng() * 2 - 1;
    bp += 0.35 * (n - bp);
    const rough = bp - prev;
    prev = bp * 0.72;
    addSample(buf, start + i, rough * stroke * gain * 1.85);
  }
}

function synthClayBoing(buf, startSec, gain = 0.48) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(0.45 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 195 + Math.sin(2 * Math.PI * 14 * t) * 78 * Math.exp(-t * 4.5) + t * 180;
    phase += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t * 160) * Math.exp(-t * 6.5);
    addSample(buf, start + i, Math.sin(phase) * env * gain);
  }
}

/** Cute Pixar Wall-E / Nintendo spirit rounded marimba + bell-sine Kuro chirp */
function synthKuroChirp(buf, startSec, notes, gain = 0.44, spacing = 0.085) {
  notes.forEach((freq, idx) => {
    const start = Math.floor((startSec + idx * spacing) * SR);
    const len = Math.floor(0.42 * SR);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const pitchGlide = freq * (0.94 + 0.09 * Math.min(1, t * 28));
      phase += (2 * Math.PI * pitchGlide) / SR;
      const env = Math.min(1, t * 260) * Math.exp(-t * 9.5);
      const val =
        Math.sin(phase) * 0.68 +
        Math.sin(phase * 2.0) * 0.24 * Math.exp(-t * 7) +
        Math.sin(phase * 3.0) * 0.14 * Math.exp(-t * 14);
      addSample(buf, start + i, val * env * gain);
    }
  });
}

/** Sparkling golden particle trail: rapid pentatonic bell-dust micro-notes + airy silk whoosh */
function synthKuroTrailShimmer(buf, startSec, durSec, gain = 0.34, pitchRise = 1.0, seed = 909) {
  const rng = makeRng(seed);
  synthWhoosh(buf, startSec, durSec, gain * 0.72, pitchRise >= 1, seed + 17);
  const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5, 1567.98];
  const noteCount = Math.max(4, Math.round(durSec * 12));
  for (let k = 0; k < noteCount; k++) {
    const u = k / Math.max(1, noteCount - 1);
    const nt = startSec + u * durSec * 0.92 + rng() * 0.02;
    const rawIdx = Math.floor(
      (pitchRise >= 1 ? u : 1 - u) * (scale.length - 1) + (rng() - 0.5) * 2,
    );
    const baseFreq = scale[Math.max(0, Math.min(scale.length - 1, rawIdx))];
    const start = Math.floor(nt * SR);
    const len = Math.floor(0.28 * SR);
    const envScale = (0.55 + 0.45 * Math.sin(u * Math.PI)) * gain * 0.62;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const env = Math.min(1, t * 320) * Math.exp(-t * 14);
      const val = Math.sin(2 * Math.PI * baseFreq * t) * 0.72 + Math.sin(2 * Math.PI * baseFreq * 2 * t) * 0.28;
      addSample(buf, start + i, val * env * envScale);
    }
  }
}

/** Juicy elastic pop + bright upward glissando sparkle + energetic launch whoosh */
function synthKuroJumpOut(buf, startSec, gain = 0.56) {
  synthPop(buf, startSec, gain * 0.95, 290, 1180);
  synthWhoosh(buf, startSec + 0.02, 0.42, gain * 0.65, true, 922);
  // Upward glissando chime
  const start = Math.floor((startSec + 0.04) * SR);
  const len = Math.floor(0.38 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const freq = 440 * Math.pow(3.0, Math.pow(u, 0.65));
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.min(1, u * 28) * Math.exp(-u * 6.5);
    addSample(buf, start + i, (Math.sin(phase) * 0.7 + Math.sin(phase * 2) * 0.25) * env * gain * 0.62);
  }
  synthKuroChirp(buf, startSec + 0.14, [783.99, 1046.5, 1318.5], gain * 0.68, 0.055);
}

function addSubwayAmbience(buf, startSec, endSec, gain = 0.14, seed = 606) {
  const rng = makeRng(seed);
  const start = Math.floor(startSec * SR);
  const end = Math.min(buf.length, Math.floor(endSec * SR));
  const len = end - start;
  const fade = Math.round(SR * 0.35);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, i / fade) * Math.min(1, (len - i) / fade);
    const n = rng() * 2 - 1;
    lp += 0.014 * (n - lp);
    const hum = Math.sin(2 * Math.PI * 58 * t) * 0.16 + Math.sin(2 * Math.PI * 116 * t) * 0.08;
    // Rhythmic rail clack-clack every ~1.65s
    const cycle = t % 1.65;
    const clack1 = Math.exp(-Math.pow((cycle - 0.12) / 0.018, 2));
    const clack2 = Math.exp(-Math.pow((cycle - 0.31) / 0.018, 2));
    const clack = (clack1 + clack2 * 0.85) * n * 0.55;
    addSample(buf, start + i, (lp * 5.2 + hum + clack) * env * gain);
  }
}

function addRainAndVinylAmbience(buf, startSec, endSec, gain = 0.22, seed = 707) {
  const rng = makeRng(seed);
  const start = Math.floor(startSec * SR);
  const end = Math.min(buf.length, Math.floor(endSec * SR));
  const len = end - start;
  const fade = Math.round(SR * 0.45);
  let lp = 0;
  let hpPrev = 0;
  for (let i = 0; i < len; i++) {
    const env = Math.min(1, i / fade) * Math.min(1, (len - i) / fade);
    const n = rng() * 2 - 1;
    lp += 0.11 * (n - lp);
    const rain = (lp - hpPrev * 0.35) * 1.45;
    hpPrev = lp;
    const crackle = rng() > 0.9994 ? (rng() * 2 - 1) * 0.55 : 0;
    addSample(buf, start + i, (rain + crackle) * env * gain);
  }
}

function addBreezeAmbience(buf, startSec, endSec, gain = 0.09, seed = 808) {
  const rng = makeRng(seed);
  const start = Math.floor(startSec * SR);
  const end = Math.min(buf.length, Math.floor(endSec * SR));
  const len = end - start;
  const fade = Math.round(SR * 0.4);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, i / fade) * Math.min(1, (len - i) / fade);
    const gust = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.28 * t);
    lp += 0.032 * (rng() * 2 - 1 - lp);
    addSample(buf, start + i, lp * 2.8 * gust * env * gain);
  }
}

function addCricketsAmbience(buf, startSec, endSec, gain = 0.07) {
  const start = Math.floor(startSec * SR);
  const end = Math.min(buf.length, Math.floor(endSec * SR));
  const len = end - start;
  const fade = Math.round(SR * 0.4);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, i / fade) * Math.min(1, (len - i) / fade);
    const chirp = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 1.9 * t)), 12) * Math.sin(2 * Math.PI * 4200 * t);
    const chirp2 = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 1.3 * t + 0.8)), 16) * Math.sin(2 * Math.PI * 4650 * t);
    addSample(buf, start + i, (chirp * 0.65 + chirp2 * 0.45) * env * gain);
  }
}

function addCosmicHum(buf, startSec, endSec, gain = 0.1) {
  const start = Math.floor(startSec * SR);
  const end = Math.min(buf.length, Math.floor(endSec * SR));
  const len = end - start;
  const fade = Math.round(SR * 0.5);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, i / fade) * Math.min(1, (len - i) / fade);
    const pad =
      Math.sin(2 * Math.PI * 220 * t) * 0.35 +
      Math.sin(2 * Math.PI * 329.63 * t + Math.sin(t * 2) * 0.08) * 0.3 +
      Math.sin(2 * Math.PI * 659.25 * t) * (0.14 + 0.08 * Math.sin(t * 5.2));
    addSample(buf, start + i, pad * env * gain);
  }
}

// ======================== MUSICAL BED FALLBACK (48 kHz) ========================
function midiHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function addRhodesChord(buf, startSec, durSec, midis, gain = 0.08) {
  const s0 = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  for (let n = 0; n < midis.length; n++) {
    const f = midiHz(midis[n]);
    for (let i = 0; i < len && s0 + i < buf.length; i++) {
      const t = i / SR;
      const env = Math.min(1, t * 90) * Math.exp(-t * 1.15);
      const tine = Math.sin(2 * Math.PI * f * 2.0 * t) * Math.exp(-t * 8.0) * 0.24;
      const trem = 0.88 + 0.12 * Math.sin(2 * Math.PI * 3.8 * t);
      buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) * 0.72 + Math.sin(2 * Math.PI * f * 1.003 * t) * 0.2 + tine) * env * trem * gain;
    }
  }
}

function addPluckNote(buf, startSec, durSec, midi, gain = 0.14, bright = 0.4) {
  const s0 = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  const f = midiHz(midi);
  for (let i = 0; i < len && s0 + i < buf.length; i++) {
    const t = i / SR;
    const env = Math.min(1, t * 320) * Math.exp(-t * 6.2);
    const val =
      Math.sin(2 * Math.PI * f * t) * 0.65 +
      Math.sin(2 * Math.PI * f * 2 * t) * bright * Math.exp(-t * 9.0) +
      Math.sin(2 * Math.PI * f * 3 * t) * bright * 0.4 * Math.exp(-t * 14.0);
    buf[s0 + i] += val * env * gain;
  }
}

function addBassNote(buf, startSec, durSec, midi, gain = 0.18) {
  const s0 = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  const f = midiHz(midi);
  for (let i = 0; i < len && s0 + i < buf.length; i++) {
    const t = i / SR;
    const env = Math.min(1, t * 140) * Math.exp(-t * 3.4);
    buf[s0 + i] += (Math.sin(2 * Math.PI * f * t) * 0.8 + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * env * gain;
  }
}

function addSoftKick(buf, startSec, gain = 0.26) {
  const s0 = Math.floor(startSec * SR);
  const len = Math.floor(0.18 * SR);
  let phase = 0;
  for (let i = 0; i < len && s0 + i < buf.length; i++) {
    const t = i / SR;
    phase += (2 * Math.PI * (52 + 88 * Math.exp(-t * 36))) / SR;
    buf[s0 + i] += Math.sin(phase) * Math.exp(-t * 20) * gain;
  }
}

function addBrushHat(buf, startSec, durSec, gain = 0.06, rng) {
  const s0 = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  let prev = 0;
  for (let i = 0; i < len && s0 + i < buf.length; i++) {
    const t = i / SR;
    const n = rng() * 2 - 1;
    const hp = n - prev;
    prev = n * 0.82;
    buf[s0 + i] += hp * Math.min(1, t * 240) * Math.exp(-t * (1 / (durSec * 0.35))) * gain;
  }
}

function addChipWave(buf, startSec, durSec, midi, gain = 0.09, mode = "pulse") {
  const s0 = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  const f = midiHz(midi);
  for (let i = 0; i < len && s0 + i < buf.length; i++) {
    const t = i / SR;
    const p = (t * f) % 1;
    const w = mode === "pulse" ? (p < 0.25 ? 1 : -1) : (4 * Math.abs(p - 0.5) - 1);
    const env = Math.min(1, t * 400) * Math.exp(-t * 7.5);
    buf[s0 + i] += w * env * gain;
  }
}

function synthProceduralMusicBed(bedId, durSec = 28) {
  const buf = new Float32Array(Math.ceil(durSec * SR));
  const rng = makeRng(bedId.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  if (bedId === "bed-1-studio") {
    const beat = 60 / 96;
    const prog = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
    const roots = [41, 40, 38, 36];
    const bars = Math.ceil(durSec / (beat * 4));
    for (let b = 0; b < bars; b++) {
      const t0 = b * beat * 4;
      addRhodesChord(buf, t0, beat * 3.9, prog[b % 4], 0.095);
      addRhodesChord(buf, t0 + beat * 2.5, beat * 1.4, prog[b % 4], 0.055);
      addBassNote(buf, t0, beat * 1.8, roots[b % 4], 0.22);
      addBassNote(buf, t0 + beat * 2.5, beat * 1.3, roots[b % 4] + 7, 0.14);
      addSoftKick(buf, t0, 0.24);
      addSoftKick(buf, t0 + beat * 2.5, 0.16);
      for (let s = 0; s < 4; s++) {
        addBrushHat(buf, t0 + s * beat + beat * 0.5, 0.08, 0.055, rng);
        if (s === 1 || s === 3) addBrushHat(buf, t0 + s * beat, 0.13, 0.085, rng);
      }
    }
  } else if (bedId === "bed-2-adventure") {
    const beat = 60 / 118;
    const prog = [[55, 59, 62, 67], [54, 57, 62, 66], [52, 55, 59, 64], [48, 52, 55, 62]];
    const mel = [74, 71, 67, 71, 74, 76, 74, 71, 72, 74, 76, 79, 76, 74, 72, 71];
    const bars = Math.ceil(durSec / (beat * 4));
    for (let b = 0; b < bars; b++) {
      const t0 = b * beat * 4;
      const ch = prog[b % 4];
      for (let e = 0; e < 8; e++) {
        const str = ch[e % ch.length] + (e % 4 === 2 ? 12 : 0);
        addPluckNote(buf, t0 + e * beat * 0.5, 0.55, str, 0.095, 0.5);
      }
      for (let k = 0; k < 4; k++) {
        addPluckNote(buf, t0 + k * beat + (k % 2 ? beat * 0.5 : 0), 0.35, mel[(b * 4 + k) % mel.length], 0.085, 0.2);
      }
      addBassNote(buf, t0, beat * 1.4, ch[0] - 12, 0.22);
      addBassNote(buf, t0 + beat * 2, beat * 1.4, ch[0] - 5, 0.16);
      addSoftKick(buf, t0, 0.24);
      addSoftKick(buf, t0 + beat * 2, 0.2);
      addBrushHat(buf, t0 + beat, 0.09, 0.09, rng);
      addBrushHat(buf, t0 + beat * 3, 0.09, 0.09, rng);
    }
  } else if (bedId === "bed-3-space") {
    const step = 60 / 124 / 2;
    const arps = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]];
    const bars = Math.ceil(durSec / (step * 8));
    for (let b = 0; b < bars; b++) {
      const chord = arps[b % 4];
      for (let s = 0; s < 8; s++) {
        addChipWave(buf, (b * 8 + s) * step, step * 0.85, chord[s % 4] + 12, 0.075, "pulse");
        if (s % 2 === 0) addChipWave(buf, (b * 8 + s) * step, step * 1.6, chord[0] - 12, 0.16, "tri");
      }
    }
  } else if (bedId === "bed-4-forest") {
    const beat = 60 / 108;
    const prog = [[60, 64, 67], [59, 64, 67], [53, 57, 60], [55, 59, 62]];
    const bell = [76, 79, 84, 79, 81, 79, 76, 74];
    const bars = Math.ceil(durSec / (beat * 4));
    for (let b = 0; b < bars; b++) {
      const t0 = b * beat * 4;
      const ch = prog[b % 4];
      for (let k = 0; k < 4; k++) {
        addPluckNote(buf, t0 + k * beat, 0.45, ch[k % 3], 0.1, 0.35);
      }
      addPluckNote(buf, t0 + beat * 0.5, 0.7, bell[(b * 2) % bell.length], 0.07, 0.65);
      addPluckNote(buf, t0 + beat * 2.5, 0.7, bell[(b * 2 + 1) % bell.length], 0.07, 0.65);
      addBassNote(buf, t0, beat * 2.2, ch[0] - 12, 0.16);
      addBrushHat(buf, t0 + beat * 1, 0.035, 0.05, rng);
      addBrushHat(buf, t0 + beat * 3, 0.035, 0.05, rng);
    }
  } else if (bedId === "bed-5-noir-jazz") {
    const beat = 60 / 82;
    const walks = [
      [36, 39, 41, 42],
      [41, 44, 46, 47],
      [43, 46, 47, 45],
      [36, 43, 42, 41],
    ];
    const chords = [
      [51, 55, 58, 62],
      [53, 56, 60, 63],
      [53, 59, 62, 65],
      [51, 55, 58, 62],
    ];
    const bars = Math.ceil(durSec / (beat * 4));
    for (let b = 0; b < bars; b++) {
      const t0 = b * beat * 4;
      addRhodesChord(buf, t0, beat * 2.8, chords[b % 4], 0.085);
      addRhodesChord(buf, t0 + beat * 2.66, beat * 1.1, chords[b % 4], 0.05);
      for (let k = 0; k < 4; k++) {
        addBassNote(buf, t0 + k * beat, beat * 0.92, walks[b % 4][k], 0.28);
        addBrushHat(buf, t0 + k * beat, 0.12, 0.05, rng);
        if (k === 1 || k === 3) addBrushHat(buf, t0 + k * beat + beat * 0.66, 0.09, 0.04, rng);
      }
    }
  } else {
    // bed-6-finale: warm uplifting pad + golden ascending harp arpeggios
    const chords = [[48, 55, 60, 64, 67], [53, 57, 60, 64, 69], [55, 59, 62, 67, 71], [48, 55, 60, 64, 72]];
    const barDur = 2.4;
    const bars = Math.ceil(durSec / barDur);
    for (let b = 0; b < bars; b++) {
      const t0 = b * barDur;
      const ch = chords[b % 4];
      addRhodesChord(buf, t0, barDur + 0.4, ch, 0.085);
      for (let k = 0; k < ch.length; k++) {
        addPluckNote(buf, t0 + k * 0.22, 1.4, ch[k] + 12, 0.09, 0.5);
      }
    }
  }
  const rms = computeActiveRms(buf, 0.002);
  const g = rms > 1e-4 ? 0.18 / rms : 1;
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return { samples: buf, sampleRate: SR };
}

// Decode MP3 Lyria beds & encode final M4A cleanly via headless Chromium WebAudio + mediabunny!
async function decodeMp3sAndEncodeM4a(mp3Map, masterWavPath, outM4aPath) {
  const { chromium } = require(
    "c:\\Users\\Jendrick\\.vscode\\extensions\\danielsanmedium.dscodegpt-3.24.87\\standalone\\node_modules\\patchright-core",
  );
  const exePath = "C:\\Users\\Jendrick\\AppData\\Local\\ms-playwright\\chromium-1248\\chrome-win64\\chrome.exe";
  const mb = await import("mediabunny");
  const browser = await chromium.launch({ executablePath: exePath, headless: true });
  const srv = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<html><body>ok</body></html>");
  });
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const port = srv.address().port;
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/`);

    // Helper: decode MP3 files into 48 kHz mono Float32 WAVs if requested
    if (mp3Map) {
      const decoded = {};
      for (const [id, info] of Object.entries(mp3Map)) {
        if (info.mime === "audio/wav") {
          decoded[id] = parseWav(fs.readFileSync(info.path));
          continue;
        }
        const b64 = fs.readFileSync(info.path).toString("base64");
        const outWavPath = path.join(MIX_WORK, `${id}-48k.wav`);
        const infoRes = await page.evaluate(async (mp3B64) => {
          const bin = atob(mp3B64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const ac = new OfflineAudioContext(1, 48000, 48000);
          const ab = await ac.decodeAudioData(bytes.buffer.slice(0));
          const len = ab.length;
          const sr = ab.sampleRate;
          const off = new OfflineAudioContext(1, Math.round(len * (48000 / sr)), 48000);
          const src = off.createBufferSource();
          src.buffer = ab;
          src.connect(off.destination);
          src.start(0);
          const res = await off.startRendering();
          const ch = res.getChannelData(0);
          const pcm = new Int16Array(ch.length);
          for (let i = 0; i < ch.length; i++) {
            const s = Math.max(-1, Math.min(1, ch[i]));
            pcm[i] = Math.round(s * 32767);
          }
          // Chunked base64 encode
          const u8 = new Uint8Array(pcm.buffer);
          let str = "";
          for (let i = 0; i < u8.length; i += 0x8000) {
            str += String.fromCharCode(...u8.subarray(i, i + 0x8000));
          }
          return { b64: btoa(str), len: ch.length, sr: 48000 };
        }, b64);
        const pcmBuf = Buffer.from(infoRes.b64, "base64");
        const f32 = new Float32Array(infoRes.len);
        for (let i = 0; i < infoRes.len; i++) f32[i] = pcmBuf.readInt16LE(i * 2) / 32768;
        writeWav16Mono(outWavPath, f32, 48000);
        decoded[id] = { samples: f32, sampleRate: 48000 };
        console.log(`[DECODE] ${id} -> ${(infoRes.len / 48000).toFixed(2)}s @ 48kHz`);
      }
      return decoded;
    }

    // Encode master 48kHz mono WAV -> compact AAC 128 kbps M4A via mediabunny inside Chromium!
    if (masterWavPath && outM4aPath) {
      const mbBundle = fs.readFileSync(
        path.join(ROOT, "node_modules", "mediabunny", "dist", "bundles", "mediabunny.min.mjs"),
        "utf8",
      );
      void mb;
      const wavB64 = fs.readFileSync(masterWavPath).toString("base64");
      const outB64 = await page.evaluate(async ({ wavBase64, bundleCode }) => {
        const blobUrl = URL.createObjectURL(new Blob([bundleCode], { type: "text/javascript" }));
        const mbMod = await import(blobUrl);
        URL.revokeObjectURL(blobUrl);

        const bin = atob(wavBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const view = new DataView(bytes.buffer);
        const sampleRate = view.getUint32(24, true);
        const dataOffset = 44;
        const frameCount = (bytes.length - dataOffset) / 2;

        const audioCtx = new OfflineAudioContext(1, frameCount, sampleRate);
        const ab = audioCtx.createBuffer(1, frameCount, sampleRate);
        const ch = ab.getChannelData(0);
        for (let i = 0; i < frameCount; i++) {
          ch[i] = view.getInt16(dataOffset + i * 2, true) / 32768;
        }

        const target = new mbMod.BufferTarget();
        const output = new mbMod.Output({
          format: new mbMod.Mp4OutputFormat({ fastStart: "in-memory" }),
          target,
        });
        const audioSrc = new mbMod.AudioBufferSource({ codec: "aac", bitrate: 128_000 });
        output.addAudioTrack(audioSrc);
        await output.start();
        await audioSrc.add(ab);
        audioSrc.close();
        await output.finalize();

        const u8 = new Uint8Array(target.buffer);
        let str = "";
        for (let i = 0; i < u8.length; i += 0x8000) {
          str += String.fromCharCode(...u8.subarray(i, i + 0x8000));
        }
        return btoa(str);
      }, { wavBase64: wavB64, bundleCode: mbBundle });
      const outBytes = Buffer.from(outB64, "base64");
      fs.writeFileSync(outM4aPath, outBytes);
      console.log(`[M4A] Encoded ${outM4aPath} (${outBytes.length}B)`);
    }
  } finally {
    await browser.close();
    srv.close();
  }
}

function getBeatMusicGainAndCrossfade(beatId, musicMap, track, beatsById) {
  const fillBed = (bedId, startSec, endSec, fadeIn = 0.6, fadeOut = 0.8, loopFrom = 0) => {
    const bed = musicMap[bedId];
    if (!bed || !bed.samples.length) return;
    const sIdx = Math.floor(startSec * SR);
    const eIdx = Math.min(track.length, Math.floor(endSec * SR));
    const len = eIdx - sIdx;
    if (len <= 0) return;
    const fIn = Math.max(1, Math.round(fadeIn * SR));
    const fOut = Math.max(1, Math.round(fadeOut * SR));
    const offset = Math.floor(loopFrom * SR);
    for (let i = 0; i < len; i++) {
      const env = Math.min(1, i / fIn) * Math.min(1, (len - i) / fOut);
      const srcIdx = (offset + i) % bed.samples.length;
      track[sIdx + i] += bed.samples[srcIdx] * env;
    }
  };
  void beatId;
  void beatsById;
  return fillBed;
}

// ======================== MAIN PIPELINE ========================
async function main() {
  const apiKey = loadGeminiKey();
  if (!MIX_ONLY && !apiKey) {
    throw new Error("GEMINI_API_KEY missing in .env.local or environment");
  }
  const ai = apiKey ? new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } }) : null;

  const ttsModels = await bakeAllVoices(ai);
  const lyriaRaw = await bakeLyriaBeds(ai);

  // Load, trim silence & resample every voice clip to 48 kHz
  const clipById = new Map();
  for (const line of DIALOGUE_LINES) {
    const parsed = parseWav(fs.readFileSync(cachePathForLine(line)));
    const trimmed = trimSilenceWithFade(parsed.samples, parsed.sampleRate, -45);
    const at48k = resampleLinear(trimmed, parsed.sampleRate, SR);
    clipById.set(line.id, { samples: at48k, durSec: at48k.length / SR });
  }

  // ===== AUDIO-FIRST ZERO-OVERLAP TIMELINE =====
  const beats = [];
  const scheduledLines = [];
  let cursorSec = 0;
  let lastLineEndSec = -10;
  let prevGapAfter = 0;

  for (const ob of ORIG_BEATS) {
    const beatStart = cursorSec;
    const linesInBeat = DIALOGUE_LINES.filter((l) => l.beatId === ob.id);
    const origDur = ob.origEnd - ob.origStart;

    let beatLineCursor = beatStart + ob.entryBreath;
    if (linesInBeat.length > 0 && lastLineEndSec > 0) {
      beatLineCursor = Math.max(beatLineCursor, lastLineEndSec + prevGapAfter);
    }

    const beatCaptions = [];
    for (let li = 0; li < linesInBeat.length; li++) {
      const line = linesInBeat[li];
      const clip = clipById.get(line.id);
      const desiredOffset = Math.max(0.15, line.origT - ob.origStart);
      const startSec = li === 0
        ? Math.max(beatLineCursor, beatStart + desiredOffset)
        : Math.max(lastLineEndSec + prevGapAfter, beatStart + desiredOffset);
      const endSec = startSec + clip.durSec;
      scheduledLines.push({
        ...line,
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
        durSec: Number(clip.durSec.toFixed(3)),
      });
      beatCaptions.push({
        t: Number(startSec.toFixed(3)),
        end: Number(endSec.toFixed(3)),
        speaker: line.speaker,
        text: line.captionText,
      });
      lastLineEndSec = endSec;
      prevGapAfter = line.gapAfter;
    }

    // Add non-spoken event captions cleanly on the beat
    for (const ns of NON_SPOKEN_CAPTIONS) {
      if (ns.beatId === ob.id) {
        const capT = Number((beatStart + ns.relT).toFixed(3));
        beatCaptions.push({
          t: capT,
          end: Number((capT + 1.8).toFixed(3)),
          speaker: ns.speaker,
          text: ns.text,
        });
      }
    }
    beatCaptions.sort((a, b) => a.t - b.t);

    const minBeatEnd = beatStart + origDur;
    const requiredEnd =
      linesInBeat.length > 0 ? lastLineEndSec + ob.tailBreath : minBeatEnd;
    const beatEnd = ob.fixedDur ? beatStart + ob.fixedDur : Math.max(minBeatEnd, requiredEnd);

    beats.push({
      id: ob.id,
      origStart: ob.origStart,
      origEnd: ob.origEnd,
      start: Number(beatStart.toFixed(3)),
      end: Number(beatEnd.toFixed(3)),
      scene: ob.scene,
      artStyle: ob.artStyle,
      shot: ob.shot,
      transitionIn: ob.transitionIn,
      transitionDuration: ob.transitionDuration,
      actors: ob.actors,
      captions: beatCaptions,
    });
    cursorSec = beatEnd;
  }

  const totalDurSec = Number(cursorSec.toFixed(3));
  const totalSamples = Math.ceil(totalDurSec * SR);

  // Mathematically verify ZERO overlapping voice intervals & every line fits in its own beat
  let overlapCount = 0;
  for (let i = 1; i < scheduledLines.length; i++) {
    const gap = scheduledLines[i].startSec - scheduledLines[i - 1].endSec;
    if (gap < 0.119) {
      overlapCount++;
      console.error(`[OVERLAP] ${scheduledLines[i - 1].id} ends ${scheduledLines[i - 1].endSec}s vs ${scheduledLines[i].id} starts ${scheduledLines[i].startSec}s (gap=${gap.toFixed(3)}s)`);
    }
  }
  const beatsById = new Map(beats.map((b) => [b.id, b]));
  for (const sl of scheduledLines) {
    const b = beatsById.get(sl.beatId);
    if (sl.endSec > b.end + 0.002) {
      throw new Error(`Line ${sl.id} overflows beat ${b.id}: ${sl.endSec} > ${b.end}`);
    }
  }
  if (overlapCount > 0) throw new Error(`Found ${overlapCount} overlapping dialogue intervals!`);
  const samLine = scheduledLines.find((l) => l.id === "c2b-1");
  const c2cBeat = beatsById.get("c2c");
  if (!samLine || !c2cBeat) throw new Error("Missing c2b-1 Sam line or c2c ceiling opener beat");
  const postSamPause = c2cBeat.start - samLine.endSec;
  const c2cDur = c2cBeat.end - c2cBeat.start;
  if (postSamPause < 0.85) {
    throw new Error(`Post-Sam pause too short: ${postSamPause.toFixed(3)}s (< 0.85s)`);
  }
  if (c2cDur < 1.0 || c2cDur > 1.12) {
    throw new Error(`Ceiling opener c2c duration must be ~1.05s (1.0x), got ${c2cDur.toFixed(3)}s`);
  }
  console.log(`[TIMELINE] totalDur=${totalDurSec.toFixed(2)}s, lines=${scheduledLines.length}, overlaps=${overlapCount}, postSamPause=${postSamPause.toFixed(2)}s, c2cDur=${c2cDur.toFixed(2)}s`);
  for (const sl of scheduledLines) {
    console.log(`  ${sl.id.padEnd(5)} ${sl.speaker.padEnd(4)} [${sl.startSec.toFixed(2)}..${sl.endSec.toFixed(2)}] dur=${sl.durSec.toFixed(2)}s`);
  }

  // Helper: map any canonical 0..93s choreo timestamp onto the real audio-first master timeline
  const mapOrigToMaster = (origT) => {
    for (const b of beats) {
      if (origT <= b.origEnd || b.id === "d3") {
        const u = Math.max(0, Math.min(1, (origT - b.origStart) / Math.max(0.001, b.origEnd - b.origStart)));
        return b.start + u * (b.end - b.start);
      }
    }
    return totalDurSec;
  };

  // ===== ISOLATED PER-SPEAKER TRACKS + 20ms RMS ENVELOPES =====
  const spkTracks = {
    maya: new Float32Array(totalSamples),
    leo: new Float32Array(totalSamples),
    sam: new Float32Array(totalSamples),
  };
  const dialogueBus = new Float32Array(totalSamples);

  for (const sl of scheduledLines) {
    const clip = clipById.get(sl.id);
    const key = sl.speaker.toLowerCase();
    const sIdx = Math.floor(sl.startSec * SR);
    const target = spkTracks[key];
    for (let i = 0; i < clip.samples.length && sIdx + i < totalSamples; i++) {
      target[sIdx + i] += clip.samples[i];
      dialogueBus[sIdx + i] += clip.samples[i];
    }
  }

  // Normalize dialogue bus to -1.5 dBFS peak (~0.84) with gentle warmth
  const dlgPeak = computePeak(dialogueBus);
  const dlgGain = dlgPeak > 1e-4 ? Math.pow(10, -1.5 / 20) / dlgPeak : 1;
  for (let i = 0; i < totalSamples; i++) {
    dialogueBus[i] *= dlgGain;
    spkTracks.maya[i] *= dlgGain;
    spkTracks.leo[i] *= dlgGain;
    spkTracks.sam[i] *= dlgGain;
  }

  const frameMs = 20;
  const hop = Math.round((SR * frameMs) / 1000);
  const nFrames = Math.ceil(totalSamples / hop);
  const envelopes = { maya: [], leo: [], sam: [] };
  const speechActiveFrames = new Float32Array(nFrames);

  for (const key of ["maya", "leo", "sam"]) {
    const arr = spkTracks[key];
    const rawRms = new Float32Array(nFrames);
    const nonzero = [];
    for (let f = 0; f < nFrames; f++) {
      const s0 = f * hop;
      const s1 = Math.min(totalSamples, s0 + hop);
      let sum = 0;
      for (let i = s0; i < s1; i++) sum += arr[i] * arr[i];
      const rms = Math.sqrt(sum / Math.max(1, s1 - s0));
      rawRms[f] = rms;
      if (rms > 0.012) nonzero.push(rms);
      if (rms > 0.02) speechActiveFrames[f] = Math.max(speechActiveFrames[f], rms);
    }
    nonzero.sort((a, b) => a - b);
    const p95 = nonzero.length ? nonzero[Math.floor(nonzero.length * 0.95)] : 0.1;
    const norm = Math.max(0.06, p95);
    for (let f = 0; f < nFrames; f++) {
      const val = rawRms[f] < 0.008 ? 0 : Math.min(1, rawRms[f] / norm);
      envelopes[key].push(Math.round(val * 100));
    }
  }

  // ===== REAL AUDIBLE KURO CHIMES, TRAIL SHIMMERS, SFX & AMBIENCE (48 kHz) =====
  const sfxBus = new Float32Array(totalSamples);
  const ambBus = new Float32Array(totalSamples);

  // Studio (a3/a4): glitch stutter -> Kuro jump-out pop + playful 3-note chirp -> big tear & portal swoosh
  synthGlitch(sfxBus, mapOrigToMaster(10.1), 0.72, 0.42, 101);
  synthKuroJumpOut(sfxBus, mapOrigToMaster(11.75), 0.56);
  synthKuroChirp(sfxBus, mapOrigToMaster(11.98), [587.33, 880, 1174.66], 0.46, 0.068);
  synthGlitch(sfxBus, mapOrigToMaster(13.0), 1.35, 0.5, 102);
  synthKuroTrailShimmer(sfxBus, beatsById.get("a4").end - 0.85, 0.9, 0.42, 1.0, 201);

  // Train & Phone Jump (a5-b5): rail ambience + glitch + BIG jump out + flying trail shimmer + double chirp!
  addSubwayAmbience(ambBus, beatsById.get("a5").start, beatsById.get("b5").end, 0.2, 606);
  synthGlitch(sfxBus, mapOrigToMaster(22.3), 0.65, 0.46, 104);
  synthKuroJumpOut(sfxBus, mapOrigToMaster(23.72), 0.66);
  synthKuroTrailShimmer(sfxBus, mapOrigToMaster(24.05), 1.15, 0.46, 1.0, 202);
  synthWhoosh(sfxBus, mapOrigToMaster(26.1), 0.58, 0.5, false, 105);
  synthKuroTrailShimmer(sfxBus, mapOrigToMaster(27.5), 1.8, 0.28, 1.0, 203);
  synthKuroTrailShimmer(sfxBus, mapOrigToMaster(29.8), 1.4, 0.26, 1.0, 204);
  synthKuroChirp(sfxBus, mapOrigToMaster(30.55), [783.99, 1046.5, 1318.5], 0.48, 0.075);

  // Neighborhood (c1): subway doors chime + hiss -> bouncy pop + ascending chime on every walker hop + sparkle!
  const c1 = beatsById.get("c1");
  synthDoors(sfxBus, c1.start, 0.54);
  addBreezeAmbience(ambBus, c1.start, c1.end, 0.16, 808);
  synthPop(sfxBus, mapOrigToMaster(34.9), 0.52, 420, 1180);
  synthKuroChirp(sfxBus, mapOrigToMaster(34.96), [659.25, 987.77], 0.4, 0.055);
  synthPop(sfxBus, mapOrigToMaster(36.0), 0.54, 460, 1260);
  synthKuroChirp(sfxBus, mapOrigToMaster(36.06), [783.99, 1174.66], 0.42, 0.055);
  synthPop(sfxBus, mapOrigToMaster(37.4), 0.52, 510, 1340);
  synthKuroChirp(sfxBus, mapOrigToMaster(37.46), [880.0, 1318.5], 0.42, 0.055);
  synthKuroTrailShimmer(sfxBus, mapOrigToMaster(38.1), 1.25, 0.34, 1.0, 205);

  // Classroom (c2-c2c): school bell -> chalk scribble -> curious double-chirp in 0.90s post-Sam pause -> ceiling crack & turbo blast!
  const c2 = beatsById.get("c2");
  const c2c = beatsById.get("c2c");
  synthSchoolBell(sfxBus, c2.start, 1.05, 0.5);
  synthPencilScratches(sfxBus, mapOrigToMaster(42.0), 1.4, 0.28, 515);
  // Playful curious Kuro chirp during the crisp 0.90s smiling post-Sam pause (ceiling still 100% closed!)
  synthKuroChirp(sfxBus, samLine.endSec + 0.22, [659.25, 880.0], 0.52, 0.14);
  // Ceiling cracks open at full 1.0x speed at exact c2c.start + turbo upward sparkle blast!
  synthCrtBonk(sfxBus, c2c.start, 0.54);
  synthKuroTrailShimmer(sfxBus, c2c.start + 0.04, 1.0, 0.56, 1.0, 206);

  // Space (c3): zero-G hum + launch swoosh + spaceship flyby + sparkling planet-aim chime!
  const c3 = beatsById.get("c3");
  addCosmicHum(ambBus, c3.start, c3.end, 0.13);
  synthWhoosh(sfxBus, c3.start, 0.72, 0.48, true, 107);
  synthKuroTrailShimmer(sfxBus, mapOrigToMaster(51.2), 1.15, 0.36, 1.0, 207);
  synthChime(sfxBus, mapOrigToMaster(53.9), [523.25, 783.99, 1046.5, 1318.5, 1567.98], 0.34, 0.065, 3.8);

  // Forest (c4): crickets + juicy clay squish/boing + magical Kuro transformation sparkle!
  const c4 = beatsById.get("c4");
  addCricketsAmbience(ambBus, c4.start, c4.end, 0.12);
  synthClayBoing(sfxBus, c4.start + 0.04, 0.58);
  synthKuroTrailShimmer(sfxBus, c4.start + 0.12, 0.95, 0.4, 1.0, 208);

  // Sketchbook (c5): crisp page pullback + graphite pencil scratches + light Kuro flyover twinkle!
  const c5 = beatsById.get("c5");
  synthWhoosh(sfxBus, c5.start, 0.6, 0.48, false, 108);
  synthPencilScratches(sfxBus, c5.start + 0.35, Math.min(4.8, c5.end - c5.start - 0.6), 0.3, 505);
  synthKuroChirp(sfxBus, mapOrigToMaster(68.2), [880, 1174.66, 1567.98], 0.34, 0.08);
  synthKuroTrailShimmer(sfxBus, c5.end - 0.9, 0.85, 0.32, 1.0, 209);

  // Noir (c6): rain & vinyl + zip-in whoosh -> 3 solid CRT bonks -> tape click -> victorious unlock chime!
  const c6 = beatsById.get("c6");
  addRainAndVinylAmbience(ambBus, c6.start, c6.end, 0.25, 707);
  synthKuroTrailShimmer(sfxBus, c6.start + 0.15, 0.65, 0.3, -1.0, 210);
  synthCrtBonk(sfxBus, mapOrigToMaster(74.9), 0.58);
  synthCrtBonk(sfxBus, mapOrigToMaster(75.75), 0.6);
  synthCrtBonk(sfxBus, mapOrigToMaster(76.6), 0.62);
  synthTapeClick(sfxBus, mapOrigToMaster(77.75), 0.56);
  synthKuroChirp(sfxBus, mapOrigToMaster(77.82), [523.25, 659.25, 783.99, 1046.5], 0.5, 0.07);

  // Return & Lockup (d1-d3): golden halo descending sparkle + sweeping swoop + warm brand lockup chime!
  const d1 = beatsById.get("d1");
  const d2 = beatsById.get("d2");
  const d3 = beatsById.get("d3");
  addSubwayAmbience(ambBus, d1.start, d2.end, 0.16, 609);
  synthKuroTrailShimmer(sfxBus, d1.start + 0.05, 1.2, 0.44, -1.0, 211);
  synthChime(sfxBus, d1.start + 0.2, [1046.5, 783.99, 659.25, 523.25], 0.32, 0.085, 3.6);
  synthKuroTrailShimmer(sfxBus, d3.start - 0.15, 1.1, 0.46, 1.0, 212);
  synthChime(sfxBus, d3.start + 0.28, [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5], 0.38, 0.11, 2.0);

  // Gentle soft-saturation on SFX bus so loud CRT bonks NEVER crush Kuro's sparkling chimes & trails!
  const tanhNorm = Math.tanh(1.45);
  for (let i = 0; i < totalSamples; i++) {
    sfxBus[i] = Math.tanh(sfxBus[i] * 1.45) / tanhNorm;
  }

  // Scale SFX peak to -5.5 dBFS (active RMS ~ -17..-20 dBFS!) and Ambience active RMS to -24.5 dBFS
  const sfxPeak = computePeak(sfxBus);
  const sfxNorm = sfxPeak > 1e-4 ? Math.pow(10, -5.5 / 20) / sfxPeak : 1;
  const ambRmsRaw = computeActiveRms(ambBus, 0.002);
  const ambNorm = ambRmsRaw > 1e-4 ? Math.pow(10, -24.5 / 20) / ambRmsRaw : 1;

  for (let i = 0; i < totalSamples; i++) {
    sfxBus[i] *= sfxNorm;
    ambBus[i] *= ambNorm;
  }

  // ===== LYRIA MUSIC BEDS (DECODED TO 48 kHz + SIDECHAIN DUCKED) =====
  // Falls back cleanly to bespoke 48 kHz multi-instrument studio beds when Lyria Free Tier returns 0 RPD
  const musicDecoded = Object.keys(lyriaRaw).length
    ? await decodeMp3sAndEncodeM4a(lyriaRaw, null, null)
    : {};
  const musicSource = Object.keys(musicDecoded).length ? "lyria-3-clip-preview" : "procedural-48khz-score";
  for (const bed of LYRIA_BEDS) {
    if (!musicDecoded[bed.id]) {
      musicDecoded[bed.id] = synthProceduralMusicBed(bed.id, 28);
    }
  }
  const musicBus = new Float32Array(totalSamples);
  const placeBed = getBeatMusicGainAndCrossfade(null, musicDecoded, musicBus, beatsById);

  // Bed 1: Studio Intro (cut abruptly on a4 chart glitch!)
  placeBed("bed-1-studio", 0, beatsById.get("a4").start + 0.18, 0.15, 0.06);
  // Bed 2: Train Aisle -> Neighborhood -> Classroom
  placeBed("bed-2-adventure", beatsById.get("b4").start - 0.1, c3.start + 0.5, 0.7, 0.8);
  // Bed 3: Pixel Art Space
  placeBed("bed-3-space", c3.start - 0.3, c4.start + 0.45, 0.6, 0.75);
  // Bed 4: Claymation Forest + Sketchbook
  placeBed("bed-4-forest", c4.start - 0.25, c6.start + 0.45, 0.65, 0.85);
  // Bed 5: Noir Jazz Newsroom
  placeBed("bed-5-noir-jazz", c6.start - 0.25, d1.start + 0.8, 0.7, 1.1);
  // Bed 6: Warm uplifting finale crescendo
  placeBed("bed-6-finale", d1.start - 0.3, totalDurSec, 1.0, 0.9);

  // Normalize raw music bed active RMS to -17.5 dBFS (ducked -8 dB -> -25.5 dBFS under speech!)
  const musRawRms = computeActiveRms(musicBus, 0.002);
  const musBaseGain = musRawRms > 1e-4 ? Math.pow(10, -17.5 / 20) / musRawRms : 0;

  // Smooth 180ms sidechain duck envelope: 1.0 when quiet -> ~0.398 (-8 dB) during speech!
  const duckRatio = Math.pow(10, -8 / 20);
  const ambDuckRatio = Math.pow(10, -3 / 20);
  let smoothDuck = 1.0;
  let smoothAmbDuck = 1.0;
  const coef = 1 - Math.exp(-frameMs / 180);

  const master = new Float32Array(totalSamples);
  const musicDucked = new Float32Array(totalSamples);
  const ambDucked = new Float32Array(totalSamples);

  for (let f = 0; f < nFrames; f++) {
    const speaking = speechActiveFrames[f] > 0.035;
    const targetM = speaking ? duckRatio : 1.0;
    const targetA = speaking ? ambDuckRatio : 1.0;
    const s0 = f * hop;
    const s1 = Math.min(totalSamples, s0 + hop);
    for (let i = s0; i < s1; i++) {
      // Per-sample smooth glide
      if (i % 64 === 0) {
        smoothDuck += (targetM - smoothDuck) * (coef * 0.25);
        smoothAmbDuck += (targetA - smoothAmbDuck) * (coef * 0.25);
      }
      const m = musicBus[i] * musBaseGain * smoothDuck;
      const a = ambBus[i] * smoothAmbDuck;
      const s = sfxBus[i];
      const d = dialogueBus[i];
      musicDucked[i] = m;
      ambDucked[i] = a;
      let mix = d + m + a + s;
      // Soft transparent broadcast limiter above 0.85 (-1.4 dBFS)
      if (Math.abs(mix) > 0.85) {
        mix = Math.sign(mix) * (0.85 + 0.06 * Math.tanh((Math.abs(mix) - 0.85) / 0.08));
      }
      if (!Number.isFinite(mix)) throw new Error(`NaN/Inf detected in master mix at sample ${i}`);
      master[i] = Math.max(-0.98, Math.min(0.98, mix));
    }
  }

  // Write master WAV -> encode to compact 128 kbps AAC M4A
  const masterWavPath = path.join(MIX_WORK, "meet-kuro-master-48k.wav");
  writeWav16Mono(masterWavPath, master, SR);
  await decodeMp3sAndEncodeM4a(null, masterWavPath, OUT_M4A);

  // Build compact JSON timeline + 20ms RMS envelopes
  const timelineJson = {
    version: 3,
    engine: `gemini-3.8-tts + ${musicSource} + 48khz-sfx-cinema-mix`,
    musicSource,
    voices: VOICE_CAST,
    ttsModels,
    lyriaBeds: Object.keys(lyriaRaw),
    musicBedsUsed: Object.keys(musicDecoded),
    durationSec: totalDurSec,
    durationMs: Math.round(totalDurSec * 1000),
    overlapCount,
    frameMs,
    beats,
    captions: scheduledLines.map((l) => ({
      id: l.id,
      beatId: l.beatId,
      speaker: l.speaker,
      start: l.startSec,
      end: l.endSec,
      dur: l.durSec,
      text: l.captionText,
    })),
    envelopes,
  };
  fs.writeFileSync(OUT_JSON, JSON.stringify(timelineJson));

  const m4aBytes = fs.statSync(OUT_M4A).size;
  const jsonBytes = fs.statSync(OUT_JSON).size;

  const stats = {
    durationSec: totalDurSec,
    overlapCount,
    lines: scheduledLines.length,
    ttsModels,
    musicSource,
    lyriaBeds: Object.keys(lyriaRaw),
    musicBedsUsed: Object.keys(musicDecoded),
    m4aBytes,
    jsonBytes,
    rmsDb: {
      dialogue: toDb(computeActiveRms(dialogueBus, 0.01)),
      musicDucked: toDb(computeActiveRms(musicDucked, 0.002)),
      ambience: toDb(computeActiveRms(ambDucked, 0.002)),
      sfx: toDb(computeActiveRms(sfxBus, 0.004)),
      master: toDb(computeRms(master)),
    },
    peakDb: {
      dialogue: toDb(computePeak(dialogueBus)),
      sfx: toDb(computePeak(sfxBus)),
      master: toDb(computePeak(master)),
    },
    envelopePeaks: {
      maya: Math.max(...envelopes.maya),
      leo: Math.max(...envelopes.leo),
      sam: Math.max(...envelopes.sam),
    },
  };
  console.log("[MIX_STATS]", JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
