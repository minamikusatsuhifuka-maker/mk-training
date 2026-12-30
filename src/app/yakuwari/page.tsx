"use client";

// 第167便: 🎭 役割（スタッフの画面）。スイッチ yakuwari がOFFの間は院長・任された人・検証用アカウントだけ（判定は /api/yakuwari）
import { YakuwariBoard } from "@/components/yakuwari/YakuwariBoard";

export default function YakuwariPage() {
  return <YakuwariBoard />;
}
