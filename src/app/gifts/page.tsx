"use client";

// 第38便: 🎁 ごあいさつ・贈り物名簿（スタッフの画面）— 見る・「送った」「届いた」を押すのはスタッフ全員。
// 名簿を直すのは院長と任された人（同じ画面に、その人にだけ直すボタンが出る）
import { GiftsBoard } from "@/components/gifts/GiftsBoard";

export default function GiftsPage() {
  return (
    <div className="px-4 py-4">
      <GiftsBoard />
    </div>
  );
}
