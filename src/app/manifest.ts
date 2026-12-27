import type { MetadataRoute } from "next";

/** Makes the site installable on Android, iPhone and laptops. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "LockedIn",
    short_name: "LockedIn",
    description: "Log your habits and watch the total climb.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#00843d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
