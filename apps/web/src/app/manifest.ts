import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, BACKGROUND_COLOR, BRAND_COLOR } from "@/modules/app/identity";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SeniorEase",
    short_name: "SeniorEase",
    description: APP_DESCRIPTION,
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/open",
    scope: "/",
    display: "standalone",
    background_color: BACKGROUND_COLOR,
    theme_color: BRAND_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
