import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "cafe bdait malik",
    short_name: "bdait malik",
    description:
      "Pesan kopi racikan dan kebutuhan kelontong dari meja. Satu keranjang untuk cafe dan toko.",
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#faf7f1",
    theme_color: "#faf7f1",
    lang: "id",
    dir: "ltr",
    categories: ["food", "shopping", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Lihat menu", short_name: "Menu", url: "/menu" },
      { name: "Keranjang", short_name: "Keranjang", url: "/keranjang" },
      { name: "Status pesanan", short_name: "Pesanan", url: "/pesanan" },
    ],
  };
}
