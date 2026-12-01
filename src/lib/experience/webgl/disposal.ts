export interface DisposableResource {
  dispose: () => void;
}

export interface DisposableCounts {
  geometries: number;
  materials: number;
  textures: number;
  targets: number;
  renderers: number;
  cleanups: number;
  disposed: boolean;
}

export interface DisposableRegistry {
  trackGeometry: <T extends DisposableResource>(item: T) => T;
  trackMaterial: <T extends DisposableResource>(item: T) => T;
  trackTexture: <T extends DisposableResource | null>(item: T) => T;
  trackTarget: <T extends DisposableResource>(item: T) => T;
  trackRenderer: <T extends DisposableResource>(item: T) => T;
  trackCleanup: (cleanup: () => void) => () => void;
  getCounts: () => DisposableCounts;
  disposeAll: () => void;
}

/**
 * Deterministic WebGL resource registry ensuring geometries, materials,
 * procedural textures, PMREM targets, event cleanups, and renderers dispose
 * exactly once on unmount or fallback.
 */
export function createDisposableRegistry(): DisposableRegistry {
  const geometries = new Set<DisposableResource>();
  const materials = new Set<DisposableResource>();
  const textures = new Set<DisposableResource>();
  const targets = new Set<DisposableResource>();
  const renderers = new Set<DisposableResource>();
  const cleanups = new Set<() => void>();
  let disposed = false;

  return {
    trackGeometry<T extends DisposableResource>(item: T): T {
      geometries.add(item);
      return item;
    },
    trackMaterial<T extends DisposableResource>(item: T): T {
      materials.add(item);
      return item;
    },
    trackTexture<T extends DisposableResource | null>(item: T): T {
      if (item) textures.add(item);
      return item;
    },
    trackTarget<T extends DisposableResource>(item: T): T {
      targets.add(item);
      return item;
    },
    trackRenderer<T extends DisposableResource>(item: T): T {
      renderers.add(item);
      return item;
    },
    trackCleanup(cleanup: () => void): () => void {
      cleanups.add(cleanup);
      return cleanup;
    },
    getCounts(): DisposableCounts {
      return {
        geometries: geometries.size,
        materials: materials.size,
        textures: textures.size,
        targets: targets.size,
        renderers: renderers.size,
        cleanups: cleanups.size,
        disposed,
      };
    },
    disposeAll() {
      if (disposed) return;
      disposed = true;

      for (const cleanup of cleanups) cleanup();
      cleanups.clear();

      for (const geometry of geometries) geometry.dispose();
      geometries.clear();

      for (const material of materials) material.dispose();
      materials.clear();

      for (const texture of textures) texture.dispose();
      textures.clear();

      for (const target of targets) target.dispose();
      targets.clear();

      for (const renderer of renderers) renderer.dispose();
      renderers.clear();
    },
  };
}
