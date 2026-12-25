import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kuro",
    short_name: "Kuro",
    description: "More voices. Clearer ideas.",
    id: "/",
    scope: "/",
    start_url: "/#episodes",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#141210",
    theme_color: "#141210",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/kuro-192.png", type: "image/png", sizes: "192x192" },
      { src: "/kuro-512.png", type: "image/png", sizes: "512x512" },
    ],
  };
}
