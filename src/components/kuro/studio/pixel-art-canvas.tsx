"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  computePixelArtBufferSize,
  snapCrispCelPixelBuffer,
} from "@/lib/experience/art-style-motion";

export interface PixelArtCanvasProps {
  /** Complete composed offscreen stage SVG (backdrops, desks, hosts, cast accessories). */
  sourceRef: RefObject<SVGSVGElement | null>;
  /** Quantized 9 FPS trigger key (freezes at zero rasterizations when unchanged/paused). */
  triggerKey: string;
  defaultWidth?: number;
  defaultHeight?: number;
  maxLongEdge?: number;
  className?: string;
}

/**
 * Single stage-level Pixel Art rasterizer (`WP-013A`).
 * Clones the complete composed stage SVG, rasterizes into one bounded low-res integer buffer
 * with `imageSmoothingEnabled = false` and `snapCrispCelPixelBuffer`, and upscales strictly
 * with `image-rendering: pixelated`. Mounts only when `artStyle === "pixel-art"`.
 */
export function PixelArtCanvas({
  sourceRef,
  triggerKey,
  defaultWidth = 150,
  defaultHeight = 266,
  maxLongEdge = 266,
  className = "",
}: PixelArtCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderCountRef = useRef(0);
  const renderIdRef = useRef(0);
  const activeUrlRef = useRef<string | null>(null);
  const [bufferSize, setBufferSize] = useState<{ width: number; height: number }>({
    width: defaultWidth,
    height: defaultHeight,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;

    const updateSize = (rectWidth: number, rectHeight: number) => {
      if (rectWidth < 8 || rectHeight < 8) return;
      const next = computePixelArtBufferSize(rectWidth, rectHeight, maxLongEdge);
      setBufferSize((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      );
    };

    const rect = canvas.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) updateSize(box.width, box.height);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [maxLongEdge]);

  useEffect(() => {
    const svgEl = sourceRef.current;
    const canvas = canvasRef.current;
    if (!svgEl || !canvas) return;

    let cancelled = false;
    const currentId = ++renderIdRef.current;

    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }

    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.removeAttribute("style");
    clone.removeAttribute("class");
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("shape-rendering", "crispEdges");

    const viewBox = clone.getAttribute("viewBox");
    if (viewBox) {
      const parts = viewBox.trim().split(/[\s,]+/);
      if (parts.length === 4) {
        clone.setAttribute("width", parts[2]);
        clone.setAttribute("height", parts[3]);
      }
    } else {
      clone.setAttribute("width", String(bufferSize.width * 4));
      clone.setAttribute("height", String(bufferSize.height * 4));
    }

    const serializer = new XMLSerializer();
    const svgMarkup = serializer.serializeToString(clone);
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    activeUrlRef.current = blobUrl;

    const img = new Image();
    img.decoding = "sync";

    const revokeCurrent = () => {
      if (activeUrlRef.current === blobUrl) {
        activeUrlRef.current = null;
      }
      URL.revokeObjectURL(blobUrl);
    };

    img.onload = () => {
      revokeCurrent();
      if (cancelled || currentId !== renderIdRef.current) return;

      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, bufferSize.width, bufferSize.height);
      ctx.drawImage(img, 0, 0, bufferSize.width, bufferSize.height);

      try {
        const imageData = ctx.getImageData(0, 0, bufferSize.width, bufferSize.height);
        snapCrispCelPixelBuffer(imageData.data, bufferSize.width, bufferSize.height);
        ctx.putImageData(imageData, 0, 0);
      } catch {
        // Keep crisp nearest-neighbor draw when readback is blocked
      }

      renderCountRef.current += 1;
      canvas.setAttribute("data-pixel-renders", String(renderCountRef.current));
    };

    img.onerror = () => {
      revokeCurrent();
    };

    img.src = blobUrl;

    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
      if (activeUrlRef.current === blobUrl) {
        URL.revokeObjectURL(blobUrl);
        activeUrlRef.current = null;
      }
    };
  }, [sourceRef, triggerKey, bufferSize.width, bufferSize.height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  const PixelSurfaceElement = "canvas" as const;

  return (
    <PixelSurfaceElement
      ref={canvasRef}
      width={bufferSize.width}
      height={bufferSize.height}
      aria-hidden="true"
      data-kuro-pixel-stage="true"
      data-pixel-res={`${bufferSize.width}x${bufferSize.height}`}
      data-pixel-renders="0"
      className={`kuro-pixel-canvas pointer-events-none block h-full w-full ${className}`}
      style={{ imageRendering: "pixelated" }}
    />
  );
}
