"use client";

// 第155便: 🗓️ 休診日（今の休診日アプリをポータルへ移した第1段）
// スイッチ kyushin がOFFの間は、院長・任された人・調整役・検証用アカウントだけ（判定は /api/kyushin。ほかの人には「準備中」）
import { KyushinBoard } from "@/components/kyushin/KyushinBoard";

export default function KyushinPage() {
  return <KyushinBoard />;
}
