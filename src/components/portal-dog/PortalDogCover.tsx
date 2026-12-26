"use client";

// 第50便: 表紙（ログイン前）のチワワ。押すと跳ねて喜ぶ。ときどき首をかしげる
import { useEffect, useState } from "react";
import { PortalDog, type DogMood } from "./PortalDog";
import type { DogHat } from "@/lib/portal-dog-days";

export function PortalDogCover({ hat = null, asleep = false, size = 112, fill = false }: { hat?: DogHat | null; asleep?: boolean; size?: number; fill?: boolean }) {
  const [mood, setMood] = useState<DogMood>("idle");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (mood !== "idle") {
      const t = setTimeout(() => setMood("idle"), mood === "happy" ? 2400 : 3200);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setMood("curious"), 9000);
    return () => clearTimeout(t);
  }, [mood, n]);
  return (
    <button
      type="button"
      aria-label="チワワをなでる"
      onClick={() => {
        setN((x) => x + 1);
        setMood("happy");
      }}
      className={fill ? "block w-full focus:outline-none" : "shrink-0 focus:outline-none"}
    >
      <PortalDog key={n} mood={asleep && mood !== "happy" ? "sleepy" : mood} pose={asleep && mood !== "happy" ? "lie" : "sit"} size={size} fill={fill} hat={hat} />
    </button>
  );
}
