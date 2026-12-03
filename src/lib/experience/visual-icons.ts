export type VisualSymbolName =
  | "person"
  | "people"
  | "car"
  | "train"
  | "plane"
  | "heart"
  | "medical"
  | "dollar"
  | "chart"
  | "cat"
  | "dog"
  | "paw"
  | "leaf"
  | "location"
  | "globe"
  | "server"
  | "shield"
  | "clock"
  | "bolt"
  | "bulb"
  | "check";

export interface VisualPathDefinition {
  d: string;
  fill?: "currentColor" | "none";
  stroke?: "currentColor" | "none";
  strokeWidth?: number;
  lineCap?: "round" | "square" | "butt";
  lineJoin?: "round" | "miter" | "bevel";
}

export interface VisualSymbolDefinition {
  name: VisualSymbolName;
  viewBox: "0 0 24 24";
  paths: readonly VisualPathDefinition[];
}

export const VISUAL_SYMBOL_NAMES: readonly VisualSymbolName[] = Object.freeze([
  "person",
  "people",
  "car",
  "train",
  "plane",
  "heart",
  "medical",
  "dollar",
  "chart",
  "cat",
  "dog",
  "paw",
  "leaf",
  "location",
  "globe",
  "server",
  "shield",
  "clock",
  "bolt",
  "bulb",
  "check",
]);

function strokePath(d: string, strokeWidth = 1.9): VisualPathDefinition {
  return {
    d,
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    lineCap: "round",
    lineJoin: "round",
  };
}

export const VISUAL_SYMBOLS: Readonly<Record<VisualSymbolName, VisualSymbolDefinition>> =
  Object.freeze({
    person: {
      name: "person",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"),
        strokePath("M5 20a7 7 0 0 1 14 0"),
      ],
    },
    people: {
      name: "people",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M9 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"),
        strokePath("M3.5 19.5a5.5 5.5 0 0 1 11 0"),
        strokePath("M16.5 10.5a2.6 2.6 0 1 0 0-5.2"),
        strokePath("M17 14.5a4.5 4.5 0 0 1 3.8 5"),
      ],
    },
    car: {
      name: "car",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M4 14l2-5.5A2 2 0 0 1 7.9 7h8.2a2 2 0 0 1 1.9 1.5L20 14"),
        strokePath("M3 14h18v4H3z"),
        strokePath("M7 18v1.5M17 18v1.5"),
        strokePath("M6.5 16h1M16.5 16h1"),
      ],
    },
    train: {
      name: "train",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M6 4h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2Z"),
        strokePath("M4 11h16M8 14.5h1M15 14.5h1M8 18l-2 3M16 18l2 3"),
      ],
    },
    plane: {
      name: "plane",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M21 3l-8.5 18-2.2-7.3L3 11.5 21 3Z"),
        strokePath("M10.3 13.7L15 9"),
      ],
    },
    heart: {
      name: "heart",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 20s-7.5-4.8-7.5-10.2A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 7.5 3C19.5 15.2 12 20 12 20Z"),
      ],
    },
    medical: {
      name: "medical",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M5 4h14a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5 4Z"),
        strokePath("M12 8v8M8 12h8"),
      ],
    },
    dollar: {
      name: "dollar",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 3v18"),
        strokePath("M16.5 7.5c0-1.9-2-3.2-4.5-3.2s-4.5 1.3-4.5 3.1c0 2.1 2.1 2.9 4.5 3.4 2.4.5 4.5 1.3 4.5 3.4 0 2-2 3.3-4.5 3.3s-4.5-1.3-4.5-3.3"),
      ],
    },
    chart: {
      name: "chart",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M4 19h16"),
        strokePath("M6.5 16v-4M12 16V8M17.5 16v-6.5"),
        strokePath("M6 9l5.5-3.5L18 4"),
      ],
    },
    cat: {
      name: "cat",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M5 12V5l4 3h6l4-3v7a7 7 0 0 1-14 0Z"),
        strokePath("M9.5 13v.5M14.5 13v.5M10.5 16l1.5 1 1.5-1"),
      ],
    },
    dog: {
      name: "dog",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M6.5 8.5L4 6.5v5a2 2 0 0 0 2 2"),
        strokePath("M17.5 8.5L20 6.5v5a2 2 0 0 1-2 2"),
        strokePath("M6.5 11.5a5.5 5.5 0 0 1 11 0v2.5a5.5 5.5 0 0 1-11 0v-2.5Z"),
        strokePath("M10 12.5v.5M14 12.5v.5M11 15.5h2"),
      ],
    },
    paw: {
      name: "paw",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M7.5 9a1.8 2.2 0 1 0 0-4.4 1.8 2.2 0 0 0 0 4.4Z"),
        strokePath("M12 7.5a1.8 2.2 0 1 0 0-4.4 1.8 2.2 0 0 0 0 4.4Z"),
        strokePath("M16.5 9a1.8 2.2 0 1 0 0-4.4 1.8 2.2 0 0 0 0 4.4Z"),
        strokePath("M12 11c-3 0-5.5 2.4-5.5 5a3 3 0 0 0 3 3c1.1 0 1.8-.4 2.5-.4s1.4.4 2.5.4a3 3 0 0 0 3-3c0-2.6-2.5-5-5.5-5Z"),
      ],
    },
    leaf: {
      name: "leaf",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M19 5c-7 0-12 4.5-12 11a4 4 0 0 0 4 4c6.5 0 11-5 8-15Z"),
        strokePath("M6 19l9-9"),
      ],
    },
    location: {
      name: "location",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 20.5s6-5.6 6-10.5a6 6 0 1 0-12 0c0 4.9 6 10.5 6 10.5Z"),
        strokePath("M12 12a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z"),
      ],
    },
    globe: {
      name: "globe",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z"),
        strokePath("M4.5 12h15M12 4a11 11 0 0 1 0 16M12 4a11 11 0 0 0 0 16"),
      ],
    },
    server: {
      name: "server",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M4 5.5h16v5H4zM4 13.5h16v5H4z"),
        strokePath("M7.5 8h1M7.5 16h1M13 8h3.5M13 16h3.5"),
      ],
    },
    shield: {
      name: "shield",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 3.5l7 3v5.5c0 4.6-3 7.8-7 9-4-1.2-7-4.4-7-9V6.5l7-3Z"),
        strokePath("M9.2 12l2 2 3.8-4"),
      ],
    },
    clock: {
      name: "clock",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z"),
        strokePath("M12 7.5V12l3.2 2"),
      ],
    },
    bolt: {
      name: "bolt",
      viewBox: "0 0 24 24",
      paths: [strokePath("M13 3L5 14h6l-1 7 9-11h-6l0-7Z")],
    },
    bulb: {
      name: "bulb",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M9 17.5h6M9.5 20.5h5"),
        strokePath("M8.5 14.5c-1.5-1.2-2.5-3-2.5-5a6 6 0 1 1 12 0c0 2-1 3.8-2.5 5l-.5 3h-6l-.5-3Z"),
      ],
    },
    check: {
      name: "check",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z"),
        strokePath("M8.5 12.2l2.4 2.4 4.8-5.1"),
      ],
    },
  });

const SYMBOL_KEYWORD_RULES: readonly {
  symbol: VisualSymbolName;
  keywords: readonly string[];
}[] = Object.freeze([
  {
    symbol: "train",
    keywords: ["train", "transit", "rail", "bus", "subway", "commute", "metro", "station"],
  },
  {
    symbol: "car",
    keywords: ["car", "cars", "vehicle", "vehicles", "drive", "driving", "traffic", "road", "highway"],
  },
  {
    symbol: "plane",
    keywords: ["plane", "flight", "travel", "rocket", "space", "airport", "orbit"],
  },
  {
    symbol: "cat",
    keywords: ["cat", "cats", "feline", "kitten", "kittens"],
  },
  {
    symbol: "dog",
    keywords: ["dog", "dogs", "puppy", "puppies", "canine"],
  },
  {
    symbol: "paw",
    keywords: ["pet", "pets", "animal", "animals", "wildlife", "species", "paw", "fauna"],
  },
  {
    symbol: "medical",
    keywords: ["medical", "hospital", "doctor", "clinic", "medicine", "virus", "vaccine", "mrna", "immune", "antigen"],
  },
  {
    symbol: "heart",
    keywords: ["health", "wellness", "sleep", "fitness", "pulse", "heart", "cardio"],
  },
  {
    symbol: "dollar",
    keywords: ["money", "cost", "price", "budget", "salary", "profit", "economy", "economic", "bank", "tax", "wage", "cash", "pay", "peso"],
  },
  {
    symbol: "server",
    keywords: ["server", "servers", "cloud", "database", "databases", "cluster", "crash", "crashes", "node", "nodes", "backend", "file", "files", "replica", "cache"],
  },
  {
    symbol: "shield",
    keywords: ["security", "secure", "safe", "safety", "lock", "consensus", "protect", "protection", "backup", "recovery", "quorum", "failover"],
  },
  {
    symbol: "chart",
    keywords: ["growth", "metric", "metrics", "data", "market", "trend", "percent", "rate", "ratio", "score", "stat"],
  },
  {
    symbol: "leaf",
    keywords: ["nature", "climate", "plant", "earth", "environment", "renewable", "green", "solar", "forest"],
  },
  {
    symbol: "location",
    keywords: ["map", "pin", "city", "place", "address", "region", "store", "country", "campus", "home"],
  },
  {
    symbol: "globe",
    keywords: ["world", "global", "internet", "planet", "web", "network"],
  },
  {
    symbol: "clock",
    keywords: ["time", "speed", "history", "schedule", "year", "years", "minute", "minutes", "hour", "hours", "delay", "era"],
  },
  {
    symbol: "bolt",
    keywords: ["power", "fast", "electric", "action", "energy", "instant", "trigger", "boost"],
  },
  {
    symbol: "people",
    keywords: ["team", "crowd", "community", "voters", "group", "followers", "students", "hosts", "audience", "peers"],
  },
  {
    symbol: "person",
    keywords: ["user", "human", "founder", "student", "patient", "individual", "worker", "commuter"],
  },
  {
    symbol: "check",
    keywords: ["commit", "done", "approve", "approved", "verify", "verified", "success", "win", "complete", "ready"],
  },
  {
    symbol: "bulb",
    keywords: ["idea", "ideas", "learn", "brain", "tip", "science", "concept", "study", "insight"],
  },
]);

export type SymbolFallbackKind = "quantitative" | "conceptual" | "completion" | "action";

/**
 * Deterministically maps short diagram text into a 24x24 `VisualSymbolName` ordered by
 * specificity, falling back across `chart` -> `bulb` -> `check` -> `bolt`.
 */
export function resolveVisualSymbol(
  text: string,
  fallbackKind: SymbolFallbackKind = "conceptual",
): VisualSymbolName {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9%$+\s-]+/g, " ")
    .trim();

  if (normalized) {
    const tokens = new Set(normalized.split(/[\s-]+/).filter(Boolean));
    for (const rule of SYMBOL_KEYWORD_RULES) {
      for (const keyword of rule.keywords) {
        if (tokens.has(keyword)) {
          return rule.symbol;
        }
      }
    }
    if (/\d+%|\$\d|\d+(?:\.\d+)?[xkm]\b/i.test(normalized)) {
      return "chart";
    }
  }

  if (fallbackKind === "quantitative") return "chart";
  if (fallbackKind === "completion") return "check";
  if (fallbackKind === "action") return "bolt";
  return "bulb";
}

export interface CanvasPathRenderContext {
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap?: "butt" | "round" | "square";
  lineJoin?: "round" | "bevel" | "miter";
  save: () => void;
  restore: () => void;
  translate?: (x: number, y: number) => void;
  scale?: (x: number, y: number) => void;
  beginPath: () => void;
  arc: (x: number, y: number, r: number, startAngle: number, endAngle: number) => void;
  fill: { (): void; (path: Path2D): void };
  stroke: { (): void; (path: Path2D): void };
}

/**
 * Renders any `VisualSymbolDefinition` cleanly to a 2D Canvas context at `(x, y)` scaled to
 * `size × size` via `Path2D` using the exact same geometric path strings as React SVG.
 */
export function renderVisualSymbolToCanvas(
  ctx: CanvasPathRenderContext,
  symbolName: VisualSymbolName,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const def = VISUAL_SYMBOLS[symbolName];
  const scaleFactor = size / 24;

  ctx.save();
  if (ctx.translate && ctx.scale && typeof Path2D === "function") {
    ctx.translate(x, y);
    ctx.scale(scaleFactor, scaleFactor);
    for (const part of def.paths) {
      const path2d = new Path2D(part.d);
      if (part.fill && part.fill !== "none") {
        ctx.fillStyle = color;
        ctx.fill(path2d);
      }
      if (!part.stroke || part.stroke !== "none") {
        ctx.strokeStyle = color;
        ctx.lineWidth = part.strokeWidth ?? 1.9;
        if (part.lineCap) ctx.lineCap = part.lineCap;
        if (part.lineJoin) ctx.lineJoin = part.lineJoin;
        ctx.stroke(path2d);
      }
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, size * 0.08);
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
