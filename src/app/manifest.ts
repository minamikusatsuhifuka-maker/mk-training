// 第45便: iPad・スマホで「ホーム画面に追加」したとき、アプリのように開く（アイコンはポータルのシンボルのチワワ）
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "南草津皮フ科 STAFF PORTAL",
    short_name: "STAFF PORTAL",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#FAF8F5",
    theme_color: "#5F735D",
    lang: "ja",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
