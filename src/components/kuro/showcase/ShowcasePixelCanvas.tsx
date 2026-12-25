import React, { useEffect, useRef, useState } from "react";
import {
  PIXEL_ART_RASTER_HEIGHT,
  PIXEL_ART_RASTER_WIDTH,
  snapCrispCelPixelBuffer,
} from "@/lib/showcase/pixel-art-raster";

export interface PixelArtCanvasProps {
  /** Quantized tick key (e.g. String(Math.floor(t * 9))) that triggers re-rasterization */
  triggerKey: string;
  /** Full 360x640 SVG scene content to rasterize into crisp 150x266 cel pixels */
  children: React.ReactNode;
  /** When true, renders with transparent background for hosts-only pixel overlay compositing */
  transparent?: boolean;
  className?: string;
  /** Optional GPU transform/opacity styles so 60fps camera zoom locks cleanly without re-rasterizing */
  style?: React.CSSProperties;
  ariaLabel?: string;
}

/**
 * True stage-level Pixel Art rasterizer matching Kuro's exact 16-bit cel-pixel pipeline:
 * 1. Renders full SVG scene inside a hidden offscreen <svg viewBox="0 0 360 640" shape-rendering="crispEdges">
 * 2. On each quantized 9 FPS tick, serializes that SVG to a Blob URL and draws it onto a
 *    150x266 HTML <canvas> with imageSmoothingEnabled = false
 * 3. Runs snapCrispCelPixelBuffer() on the ImageData (hard alpha 0/255, dark ink #111014, 8-step cel RGB)
 * 4. Upscales the <canvas> full-size with imageRendering: "pixelated" for razor-sharp nearest-neighbor pixels
 */
export const PixelArtCanvas: React.FC<PixelArtCanvasProps> = ({
  triggerKey,
  children,
  transparent = false,
  className = "w-full h-full block",
  style,
  ariaLabel = "Meet Kuro — Pixel Art Cosmos",
}) => {
  const sourceRef = useRef<SVGSVGElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderSeqRef = useRef(0);
  const drawnSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const [readyKey, setReadyKey] = useState<string>("");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const svgEl = sourceRef.current;
    const canvasEl = canvasRef.current;
    if (!svgEl || !canvasEl) return;

    const seq = ++renderSeqRef.current;
    const serializer = new XMLSerializer();
    let markup = serializer.serializeToString(svgEl);

    if (!markup.includes("xmlns=")) {
      markup = markup.replace(
        "<svg",
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"'
      );
    }
    if (!markup.includes("shape-rendering=")) {
      markup = markup.replace("<svg", '<svg shape-rendering="crispEdges"');
    }

    const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      // Never starve decoding: commit any frame newer than what's currently on canvas
      if (!mountedRef.current || seq <= drawnSeqRef.current) return;
      drawnSeqRef.current = seq;
      const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, PIXEL_ART_RASTER_WIDTH, PIXEL_ART_RASTER_HEIGHT);
      ctx.drawImage(img, 0, 0, PIXEL_ART_RASTER_WIDTH, PIXEL_ART_RASTER_HEIGHT);
      const imageData = ctx.getImageData(
        0,
        0,
        PIXEL_ART_RASTER_WIDTH,
        PIXEL_ART_RASTER_HEIGHT
      );
      snapCrispCelPixelBuffer(imageData.data);
      ctx.putImageData(imageData, 0, 0);
      setReadyKey(triggerKey);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
    };

    img.src = url;
  }, [triggerKey]);

  return (
    <div
      className={`overflow-hidden ${transparent ? "bg-transparent" : "relative w-full h-full bg-[#080B1D]"} ${className}`}
    >
      {/* Hidden offscreen full-vector source SVG serialized at 9 FPS */}
      <svg
        ref={sourceRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 360 640"
        width="360"
        height="640"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 w-[360px] h-[640px] opacity-0"
      >
        {children}
      </svg>

      {/* Crisp 150x266 nearest-neighbor upscaled cel-pixel output canvas */}
      <canvas
        ref={canvasRef}
        width={PIXEL_ART_RASTER_WIDTH}
        height={PIXEL_ART_RASTER_HEIGHT}
        data-testid="pixel-art-canvas"
        data-pixel-ready={readyKey === triggerKey ? "true" : "false"}
        data-pixel-key={triggerKey}
        aria-label={ariaLabel}
        className="w-full h-full block will-change-transform"
        style={{ imageRendering: "pixelated", ...style }}
      />
    </div>
  );
};
