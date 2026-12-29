"use client";

// 第131便: ホームの「🦉 AI秘書からの案内」（段階1：AIは使わない・無料）
// - 今あるデータから、本人あての案内を1〜2行だけ出す（通知を増やしすぎない）
//   ・私の担当・役割（みんなの担当・役割で決めたもの）→ 私の担当・役割へ
//   ・院長・河村だけ：院長への相談・確認の返事待ち → 管理画面へ
// - 今日やること・予定・締切は、すぐ下のカードにあるので、ここでは重ねない
// - 外部AIには何も送らない
import { useEffect, useState } from "react";
import Link from "next/link";
import { AiSecretary } from "@/components/AiSecretary";
import { GREETING, phaseOf } from "@/lib/day-phase";

type Duty = { title?: string; name?: string; members: { userId: string; kind: "main" | "sub" }[] };

export function SecretaryNote() {
  const [duties, setDuties] = useState<string[] | null>(null);
  const [inbox, setInbox] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/role-board", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { duties?: Duty[]; me?: string } | null) => {
        if (!alive) return;
        const mine = (j?.duties ?? []).filter((d) => d.members.some((m) => m.userId === j?.me)).map((d) => (d.title || d.name || "").trim()).filter(Boolean);
        setDuties(mine);
      })
      .catch(() => alive && setDuties([]));
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean } | null) => {
        if (!j?.isAdmin) return null;
        return fetch("/api/admin/director-inbox", { cache: "no-store", credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null));
      })
      .then((j: { items?: { status: string }[] } | null) => {
        if (alive && j?.items) setInbox(j.items.filter((x) => x.status === "open").length);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (duties === null) return null;
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Tokyo", hour: "numeric", hour12: false }));
  const lines: { text: string; href: string; link: string }[] = [];
  if (duties.length > 0) {
    const head = duties.slice(0, 2).map((d) => `「${d}」`).join("");
    lines.push({ text: `あなたの担当は${head}${duties.length > 2 ? `ほか${duties.length - 2}件` : ""}です。`, href: "/my-roles", link: "私の担当・役割" });
  }
  if (inbox && inbox > 0) lines.push({ text: `院長への相談・確認が${inbox}件、返事を待っています。`, href: "/admin", link: "管理画面" });

  return (
    <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#E8E2D6] bg-[#FDFBF7] px-2 py-1" data-secretary-note>
      <span className="shrink-0" aria-hidden>
        <AiSecretary size={30} mood={lines.length ? "notice" : "smile"} />
      </span>
      <div className="min-w-0 text-[12.5px] leading-snug text-[#38443E]">
        <span className="mr-1 text-[11px] text-[#8A7F6E]">AI秘書より</span>
        {lines.length === 0 ? (
          <span>{GREETING[phaseOf(hour)]}。今日も、できることから一つずつ。</span>
        ) : (
          lines.map((l) => (
            <span key={l.href} className="mr-2 inline">
              {l.text}
              <Link href={l.href} className="ml-1 whitespace-nowrap text-[#3F5442] underline">{l.link} →</Link>
            </span>
          ))
        )}
      </div>
    </div>
  );
}
