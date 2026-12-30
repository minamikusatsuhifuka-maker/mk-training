"use client";

// 第158便: 管理画面「🗓️ 休診日管理」（院長・河村・「休診日」を任された人。判定は /api/kyushin）
import { KyushinManage } from "@/components/kyushin/KyushinManage";

export default function AdminKyushinPage() {
  return <KyushinManage />;
}
