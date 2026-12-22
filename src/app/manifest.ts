// The web manifest: Karman's name and icons for a phone's home screen and the browser's app lists. The
// icons are drawn by scripts/design/brand-icons.mts (lib/brand/logo.ts): the "any" ones are the fox alone on
// no background, the maskable one keeps the yellow square that Android crops. It opens in the
// browser as the site does today; whether Karman should open as its own app from the home screen is the
// founder's call.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Karman Prep",
    short_name: "Karman",
    start_url: "/",
    display: "browser",
    background_color: "#FBC55C",
    theme_color: "#FBC55C",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/brand/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
