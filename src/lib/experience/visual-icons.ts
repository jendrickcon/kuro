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
  | "check"
  | "brain"
  | "speech"
  | "dna"
  | "atom"
  | "scale"
  | "rocket"
  | "planet"
  | "building"
  | "cloud"
  | "lock"
  | "gear"
  | "book"
  | "moon"
  | "mic"
  | "spark";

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
  "brain",
  "speech",
  "dna",
  "atom",
  "scale",
  "rocket",
  "planet",
  "building",
  "cloud",
  "lock",
  "gear",
  "book",
  "moon",
  "mic",
  "spark",
]);

export const VISUAL_SYMBOL_ALIASES: Readonly<Record<string, VisualSymbolName>> = Object.freeze({
  earth: "globe",
});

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
    brain: {
      name: "brain",
      viewBox: "0 0 24 24",
      paths: [
        strokePath(
          "M9.5 4.5a3.5 3.5 0 0 0-3.4 2.7A3.2 3.2 0 0 0 4 10.2c0 1 .5 2 1.3 2.6a3.3 3.3 0 0 0-.2 1.2 3.5 3.5 0 0 0 3.5 3.5c1.3 0 2.5-.7 3.4-1.8V6.2a3.4 3.4 0 0 0-2.5-1.7Z",
        ),
        strokePath(
          "M14.5 4.5a3.5 3.5 0 0 1 3.4 2.7A3.2 3.2 0 0 1 20 10.2c0 1-.5 2-1.3 2.6a3.3 3.3 0 0 1 .2 1.2 3.5 3.5 0 0 1-3.5 3.5c-1.3 0-2.5-.7-3.4-1.8V6.2a3.4 3.4 0 0 1 2.5-1.7Z",
        ),
        strokePath("M8.2 9.5c.8 0 1.4.6 1.4 1.4M15.8 9.5c-.8 0-1.4.6-1.4 1.4M8.5 14c.8.2 1.5-.2 1.9-.8M15.5 14c-.8.2-1.5-.2-1.9-.8"),
      ],
    },
    speech: {
      name: "speech",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4.5 3v-3H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"),
        strokePath("M8 10h8M8 13.5h5"),
      ],
    },
    dna: {
      name: "dna",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M7 4c0 4 10 4 10 8s-10 4-10 8"),
        strokePath("M17 4c0 4-10 4-10 8s10 4 10 8"),
        strokePath("M8.5 6.5h7M9 12h6M8.5 17.5h7"),
      ],
    },
    atom: {
      name: "atom",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 10.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z"),
        strokePath("M5.2 6.8C7.8 4.2 13.2 6.6 16.8 10.2c3.6 3.6 3.8 6.2 2 7-2.6 2.6-8 .2-11.6-3.4C3.6 10.2 3.4 7.6 5.2 6.8Z"),
        strokePath("M18.8 6.8C16.2 4.2 10.8 6.6 7.2 10.2c-3.6 3.6-3.8 6.2-2 7 2.6 2.6 8 .2 11.6-3.4 3.6-3.6 3.8-6.2 2-7Z"),
      ],
    },
    scale: {
      name: "scale",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 4v16M7.5 20h9M5 7.5h14"),
        strokePath("M5 7.5L3 13.5a2.5 2.5 0 0 0 4 0L5 7.5ZM19 7.5l-2 6a2.5 2.5 0 0 0 4 0l-2-6Z"),
      ],
    },
    rocket: {
      name: "rocket",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 3.5c3.2 2.4 4.5 6.2 4.5 10.5l-4.5 2.5-4.5-2.5c0-4.3 1.3-8.1 4.5-10.5Z"),
        strokePath("M7.5 12.5L4.5 15v2.5l3-1M16.5 12.5l3 2.5v2.5l-3-1"),
        strokePath("M12 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM10.5 19l1.5 2 1.5-2"),
      ],
    },
    planet: {
      name: "planet",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"),
        strokePath("M4.2 15.2c-.8-1.4 2.1-3.8 6.8-5.4 4.7-1.6 8.8-1.8 9.6-.4.7 1.3-1.7 3.4-5.7 4.9"),
      ],
    },
    building: {
      name: "building",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M4.5 20V5.5h11V20M15.5 10h4V20M3 20h18"),
        strokePath("M8 9h1.5M11.5 9H13M8 12.5h1.5M11.5 12.5H13M9.5 20v-4h2v4"),
      ],
    },
    cloud: {
      name: "cloud",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M6.5 18h10.8a3.7 3.7 0 0 0 .5-7.4A5.5 5.5 0 0 0 7.2 9.4 4.2 4.2 0 0 0 6.5 18Z"),
      ],
    },
    lock: {
      name: "lock",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-6.5A1.5 1.5 0 0 1 6.5 11Z"),
        strokePath("M8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5"),
      ],
    },
    gear: {
      name: "gear",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"),
        strokePath("M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"),
        strokePath("M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.5 1.5M16.5 16.5L18 18M18 6l-1.5 1.5M7.5 16.5L6 18"),
      ],
    },
    book: {
      name: "book",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 6.5c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5Z"),
        strokePath("M12 6.5v13"),
      ],
    },
    moon: {
      name: "moon",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M18.5 14.5A7 7 0 0 1 9.5 5.5a7.2 7.2 0 1 0 9 9Z"),
        strokePath("M17.5 5.5v3M16 7h3"),
      ],
    },
    mic: {
      name: "mic",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 4a2.8 2.8 0 0 0-2.8 2.8v4.4a2.8 2.8 0 1 0 5.6 0V6.8A2.8 2.8 0 0 0 12 4Z"),
        strokePath("M6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20M9 20h6"),
      ],
    },
    spark: {
      name: "spark",
      viewBox: "0 0 24 24",
      paths: [
        strokePath("M12 3.2L14 10l6.8 2-6.8 2-2 6.8-2-6.8-6.8-2L10 10l2-6.8Z"),
        strokePath("M18.5 4.5v2.5M17.25 5.75h2.5"),
      ],
    },
  });

export function normalizeVisualSymbolName(name: string): VisualSymbolName {
  const key = name.trim().toLowerCase();
  const aliased = VISUAL_SYMBOL_ALIASES[key] ?? key;
  if (Object.prototype.hasOwnProperty.call(VISUAL_SYMBOLS, aliased)) {
    return aliased as VisualSymbolName;
  }
  return "spark";
}

export function resolveVisualSymbolDefinition(name: string): VisualSymbolDefinition {
  return VISUAL_SYMBOLS[normalizeVisualSymbolName(name)];
}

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
    symbol: "rocket",
    keywords: ["rocket", "launch", "spacecraft", "thruster", "propulsion"],
  },
  {
    symbol: "plane",
    keywords: ["plane", "flight", "travel", "airport"],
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
    symbol: "dna",
    keywords: ["dna", "gene", "genes", "genome", "genetic", "helix", "rna", "mutation", "protein"],
  },
  {
    symbol: "brain",
    keywords: ["brain", "neural", "neuron", "neurons", "memory", "cognition", "cognitive", "hippocampus", "mind", "dream", "dreams", "rem"],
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
    keywords: ["server", "servers", "database", "databases", "cluster", "crash", "crashes", "node", "nodes", "backend", "file", "files", "replica", "cache"],
  },
  {
    symbol: "shield",
    keywords: ["security", "secure", "safe", "safety", "consensus", "protect", "protection", "backup", "recovery", "quorum", "failover"],
  },
  {
    symbol: "lock",
    keywords: ["lock", "encrypt", "encryption", "password", "auth", "key", "privacy", "vault"],
  },
  {
    symbol: "cloud",
    keywords: ["cloud", "weather", "atmosphere", "rain", "vapor", "sky", "saas"],
  },
  {
    symbol: "atom",
    keywords: ["atom", "atomic", "quantum", "physics", "particle", "electron", "proton", "molecule", "chemistry"],
  },
  {
    symbol: "gear",
    keywords: ["gear", "engine", "mechanism", "system", "workflow", "process", "config", "engineering", "machine"],
  },
  {
    symbol: "scale",
    keywords: ["scale", "balance", "law", "legal", "justice", "fair", "compare", "tradeoff", "versus"],
  },
  {
    symbol: "chart",
    keywords: ["growth", "metric", "metrics", "data", "market", "trend", "percent", "rate", "ratio", "score", "stat"],
  },
  {
    symbol: "leaf",
    keywords: ["nature", "climate", "plant", "environment", "renewable", "green", "solar", "forest"],
  },
  {
    symbol: "location",
    keywords: ["map", "pin", "city", "place", "address", "region", "store", "country", "campus", "home"],
  },
  {
    symbol: "planet",
    keywords: ["planet", "planets", "saturn", "mars", "cosmos", "space", "orbit", "galaxy", "astronomy"],
  },
  {
    symbol: "globe",
    keywords: ["world", "global", "earth", "internet", "web", "network"],
  },
  {
    symbol: "moon",
    keywords: ["moon", "lunar", "night", "nocturnal", "midnight", "eclipse", "circadian"],
  },
  {
    symbol: "building",
    keywords: ["building", "campus", "university", "office", "lab", "factory", "architecture", "infrastructure"],
  },
  {
    symbol: "book",
    keywords: ["book", "study", "read", "reading", "research", "paper", "notes", "chapter", "library", "history"],
  },
  {
    symbol: "mic",
    keywords: ["mic", "microphone", "podcast", "audio", "studio", "broadcast", "voice", "record"],
  },
  {
    symbol: "speech",
    keywords: ["speech", "talk", "dialogue", "conversation", "debate", "language", "explain", "discussion"],
  },
  {
    symbol: "clock",
    keywords: ["time", "speed", "schedule", "year", "years", "minute", "minutes", "hour", "hours", "delay", "era"],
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
    keywords: ["idea", "ideas", "learn", "tip", "science", "concept", "insight"],
  },
  {
    symbol: "spark",
    keywords: ["spark", "magic", "highlight", "key", "takeaway", "summary", "synthesis"],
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
  symbolName: VisualSymbolName | string,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const def = resolveVisualSymbolDefinition(String(symbolName));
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
