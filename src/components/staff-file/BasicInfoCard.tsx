"use client";

// 第11便: ポートフォリオ👤基本情報 — 氏名・職種・入職日・在籍状況・連絡先・住所・生年月日・緊急連絡先・家族構成を
// その場で表示（保存先は📇スタッフ連絡先のまま・二重入力しない）。直すときは「✏️ 編集する」で連絡先のその人を開く。
// 見られるかはサーバー（/api/staff-contacts?user=）の判定どおり。家族構成はサーバーが管理者にだけ渡す。

import { maternityPlan, md } from "@/lib/maternity";
import { useEffect, useState } from "react";
import Link from "next/link";
import { employmentLabel, type StaffContact } from "@/lib/staff-contacts";

const fmt = (d: string) => (d ? d.replaceAll("-", "/") : "");

export function BasicInfoCard({
  userId,
  name,
  role,
  canEditRole = false,
}: {
  userId: string;
  name: string;
  role?: string;
  /** 第12便: 管理者は職種をここで直せる */
  canEditRole?: boolean;
}) {
  const [state, setState] = useState<{ kind: "loading" } | { kind: "hidden" } | { kind: "ok"; c: StaffContact | null }>({
    kind: "loading",
  });

  useEffect(() => {
    let alive = true;
    fetch(`/api/staff-contacts?user=${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then(async (r) => {
        if (!alive) return;
        if (!r.ok) return setState({ kind: "hidden" });
        const j = (await r.json().catch(() => null)) as { contact?: StaffContact | null } | null;
        setState({ kind: "ok", c: j?.contact ?? null });
      })
      .catch(() => alive && setState({ kind: "hidden" }));
    return () => {
      alive = false;
    };
  }, [userId]);

  if (state.kind === "hidden") return null;
  const c = state.kind === "ok" ? state.c : null;
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[7rem_1fr] gap-2 py-1 border-b border-gray-100 text-sm">
      <dt className="text-xs text-gray-500 pt-0.5">{label}</dt>
      <dd className="text-gray-900 break-words">{value || <span className="text-gray-400">未登録</span>}</dd>
    </div>
  );

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 space-y-2" data-basic-info>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-gray-900">👤 基本情報・連絡先</h2>
        <Link
          href={`/staff-contacts?q=${encodeURIComponent(name)}`}
          className="rounded-full border border-teal-300 px-3 py-1.5 text-xs text-teal-800 hover:bg-teal-50 min-h-[36px] inline-flex items-center"
        >
          ✏️ {c ? "編集する" : "登録する"}
        </Link>
      </div>
      {/* 第13便: 誰が記入し、本人がどこまで見られるか（画面だけで分かるように） */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]" data-basic-info-legend>
        <p className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-slate-700">
          ✍️ <strong>記入する人</strong>：管理者（📇連絡先）。職種は管理者がここで、氏名は本人のプロフィール
        </p>
        <p className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-slate-700">
          👁 <strong>本人・他のスタッフ</strong>：見られません（氏名・職種だけはメンバー紹介に出ます）。家族構成は院長だけ
        </p>
      </div>
      {state.kind === "loading" ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : (
        <dl>
          {row("氏名", c?.name || name)}
          {row("職種", canEditRole ? <RoleEditor userId={userId} fallback={role ?? ""} /> : role)}
          {row("入職日", fmt(c?.joinedOn ?? ""))}
          {row("在籍状況", c ? employmentLabel(c.employment) : "")}
          {/* 第107便: 改姓して仕事では旧姓を使う人の、書類上の氏名 */}
          {(() => {
            const p = c ? maternityPlan({ dueDate: c.dueDate, birthDate: c.birthDate, multiple: c.multiple, childcareEnd: c.childcareEnd, leaveStart: c.leaveStart }) : null;
            return p && p.phase !== "after"
              ? row("産休・育休", `${p.label}／予定日 ${md(c!.dueDate!)}${p.birthIsActual ? `・出産日 ${md(p.birth)}` : ""}／産前 ${md(p.prenatalStart)}〜・産後 〜${md(p.postnatalEnd)}・育休 〜${md(p.childcareEnd)}`)
              : null;
          })()}
          {c?.legalName && row("書類上の氏名", `${c.legalName}${c.legalKana ? `（${c.legalKana}）` : ""}`)}
          {row("生年月日", fmt(c?.birthday ?? ""))}
          {row("住所", c?.address ? `${c.zip ? `〒${c.zip} ` : ""}${c.address}` : "")}
          {row(
            "電話",
            [c?.phoneMobile && `携帯 ${c.phoneMobile}`, c?.phoneHome && `自宅 ${c.phoneHome}`].filter(Boolean).join("／")
          )}
          {row("私用メール", c?.privateEmail)}
          {row(
            "緊急連絡先",
            c && c.emergency.length > 0 ? (
              <ul className="space-y-0.5">
                {c.emergency.map((e, i) => (
                  <li key={i}>
                    {e.name}
                    {e.relation && `（${e.relation}）`} {e.phone}
                    {e.memo && <span className="text-xs text-gray-500"> {e.memo}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              ""
            )
          )}
          {c && c.family.length > 0 &&
            row(
              "家族構成",
              <ul className="space-y-0.5">
                {c.family.map((f, i) => (
                  <li key={i}>
                    {f.relation}
                    {f.count && ` ${f.count}人`}
                    {f.memo && <span className="text-xs text-gray-500"> {f.memo}</span>}
                  </li>
                ))}
              </ul>
            )}
          {c?.memo && row("備考", c.memo)}
        </dl>
      )}
    </section>
  );
}

/** 第12便: 職種を管理者が直す（本人のプロフィールの職種と同じ値・設定済みの役職から選ぶ） */
function RoleEditor({ userId, fallback }: { userId: string; fallback: string }) {
  const [roles, setRoles] = useState<{ id: string; label: string }[] | null>(null);
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`/api/staff-file/role?user=${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { roles?: { id: string; label: string }[]; current?: string } | null) => {
        if (!alive || !j) return;
        setRoles(j.roles ?? []);
        setValue(j.current ?? "");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  if (!roles) return <>{fallback}</>;
  const save = async (next: string) => {
    setValue(next);
    setMsg("");
    const r = await fetch("/api/staff-file/role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role: next }),
    });
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    setMsg(r.ok ? "✅ 保存しました" : (j?.error ?? "保存に失敗しました"));
  };
  return (
    <span className="flex flex-wrap items-center gap-2">
      <select
        value={value}
        onChange={(e) => void save(e.target.value)}
        className="rounded-md border border-gray-300 px-2 text-sm min-h-[36px]"
        aria-label="職種"
        data-role-editor
      >
        <option value="">（未設定）</option>
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>
      {msg && <span className="text-xs text-teal-800">{msg}</span>}
    </span>
  );
}
