"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import type { KuroMascot3DProps } from "@/components/kuro/mascot/kuro-mascot-3d";
import type { MascotFallbackReason } from "@/lib/experience/kuro-mascot-identity";

const LazyKuroMascot3D = dynamic(
  () => import("./kuro-mascot-3d").then((mod) => mod.KuroMascot3D),
  { ssr: false },
);

interface Mascot3DErrorBoundaryProps {
  onError: (reason: MascotFallbackReason) => void;
  children: ReactNode;
}

interface Mascot3DErrorBoundaryState {
  hasError: boolean;
}

class Mascot3DErrorBoundary extends Component<
  Mascot3DErrorBoundaryProps,
  Mascot3DErrorBoundaryState
> {
  state: Mascot3DErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): Mascot3DErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError("error-boundary");
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/**
 * Client-only lazy loader + Error Boundary isolating `three` from SSR, non-Home
 * entrypoints, reduced-motion sessions, and runtime initialization failures.
 */
export function KuroMascot3DLoader(props: KuroMascot3DProps) {
  return (
    <Mascot3DErrorBoundary
      onError={(reason) => {
        props.onFallback?.(reason);
      }}
    >
      <LazyKuroMascot3D {...props} />
    </Mascot3DErrorBoundary>
  );
}
