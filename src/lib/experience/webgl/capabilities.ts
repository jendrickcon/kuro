import {
  KURO_MASCOT_PERF_THRESHOLDS,
  type MascotFallbackReason,
} from "@/lib/experience/kuro-mascot-identity";

export const SOFTWARE_RENDERER_PATTERN = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

export interface WebGLProbeResult {
  supported: boolean;
  isSoftwareRenderer: boolean;
  rendererName: string;
  version: 2 | 1 | 0;
}

export interface WebGLCapabilityInput {
  isHomeRoute?: boolean;
  /** Permits procedural 3D mascot on approved WP-013C surfaces (Home, Loading Studio, Breakout). */
  allowMascot3DSurface?: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  hardwareConcurrency?: number;
  webglSupported: boolean;
  isSoftwareRenderer: boolean;
  contextLost?: boolean;
  initError?: boolean;
  boundaryError?: boolean;
  performanceDowngraded?: boolean;
  staticContext?: boolean;
}

export interface WebGLCapabilityDecision {
  allowWebGL: boolean;
  fallbackReason: MascotFallbackReason | null;
  lowPowerHardware: boolean;
  maxDpr: number;
}

/**
 * Pure gate evaluating whether procedural WebGL should initialize or downgrade to SVG.
 * Unknown/undefined `hardwareConcurrency` is treated as capable rather than forced to fallback.
 */
export function evaluateWebGLCapability(input: WebGLCapabilityInput): WebGLCapabilityDecision {
  const lowPowerHardware =
    typeof input.hardwareConcurrency === "number" &&
    Number.isFinite(input.hardwareConcurrency) &&
    input.hardwareConcurrency > 0 &&
    input.hardwareConcurrency < KURO_MASCOT_PERF_THRESHOLDS.minHardwareCores;

  if ((input.isHomeRoute === false && !input.allowMascot3DSurface) || input.staticContext) {
    return {
      allowWebGL: false,
      fallbackReason: "static-context",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.reducedMotion) {
    return {
      allowWebGL: false,
      fallbackReason: "reduced-motion",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.saveData) {
    return {
      allowWebGL: false,
      fallbackReason: "save-data",
      lowPowerHardware: true,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (lowPowerHardware) {
    return {
      allowWebGL: false,
      fallbackReason: "low-power-hardware",
      lowPowerHardware: true,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (!input.webglSupported) {
    return {
      allowWebGL: false,
      fallbackReason: "webgl-unavailable",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.isSoftwareRenderer) {
    return {
      allowWebGL: false,
      fallbackReason: "software-renderer",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.contextLost) {
    return {
      allowWebGL: false,
      fallbackReason: "webgl-context-lost",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.initError) {
    return {
      allowWebGL: false,
      fallbackReason: "webgl-init-error",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.boundaryError) {
    return {
      allowWebGL: false,
      fallbackReason: "error-boundary",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }
  if (input.performanceDowngraded) {
    return {
      allowWebGL: false,
      fallbackReason: "low-fps",
      lowPowerHardware,
      maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprLowPower,
    };
  }

  return {
    allowWebGL: true,
    fallbackReason: null,
    lowPowerHardware: false,
    maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprNormal,
  };
}

export function isSoftwareRendererName(rendererName: string): boolean {
  return SOFTWARE_RENDERER_PATTERN.test(rendererName);
}

/**
 * Probes browser WebGL support and unmasked renderer string, immediately releasing
 * the probe context so it never counts against the single active context budget.
 */
export function probeBrowserWebGLSupport(): WebGLProbeResult {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      supported: false,
      isSoftwareRenderer: false,
      rendererName: "",
      version: 0,
    };
  }

  try {
    const probeCanvas = document.createElement("canvas");
    const gl2 = probeCanvas.getContext("webgl2", { powerPreference: "default" });
    const gl = gl2 ?? probeCanvas.getContext("webgl", { powerPreference: "default" });
    if (!gl) {
      return {
        supported: false,
        isSoftwareRenderer: false,
        rendererName: "",
        version: 0,
      };
    }

    const debugExt = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererParam = debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererName = String(gl.getParameter(rendererParam) ?? "");
    const version: 2 | 1 = gl2 ? 2 : 1;

    gl.getExtension("WEBGL_lose_context")?.loseContext();

    return {
      supported: true,
      isSoftwareRenderer: isSoftwareRendererName(rendererName),
      rendererName,
      version,
    };
  } catch {
    return {
      supported: false,
      isSoftwareRenderer: false,
      rendererName: "",
      version: 0,
    };
  }
}

export function readBrowserSaveData(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
}

export function readBrowserHardwareConcurrency(): number | undefined {
  if (typeof navigator === "undefined") return undefined;
  return typeof navigator.hardwareConcurrency === "number"
    ? navigator.hardwareConcurrency
    : undefined;
}
