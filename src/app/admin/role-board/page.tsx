"use client";

// 第84便: 🧑‍🤝‍🧑 みんなの担当・役割（管理画面・管理者のみ）
// 担当業務の追加・編集、担当者（主担当／副担当・複数）、相談先、担当期間、関係する機能、公開範囲、引き継ぎ、
// 担当者別・業務別の一覧、変更履歴。ここで決めた内容は、スタッフの画面（みんなの担当・役割・私の担当・役割）にそのまま出る。
// 見られる権限（任された機能など）は「任せる」の設定で決める（ここでは変えない）。
import { similarItems } from "@/lib/text-normalize";
import { AddButton, FormActions } from "@/components/ui/form-actions";
import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MASTER_ITEMS } from "@/lib/nav";
import type { Duty, DutyMember, RoleBoard } from "@/lib/role-board";

type Staff = { userId: string; name: string };
const blank = (): Duty => ({ id: "", name: "", summary: "", members: [], consult: "", from: "", to: "", links: [], visibility: "all" });
const input = "w-full rounded-lg border border-[#DDD6CB] bg-white px-3 py-2 text-sm";

export default function AdminRoleBoardPage() {
  const [board, setBoard] = useState<RoleBoard | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [edit, setEdit] = useState<Duty | null>(null);
  const [tab, setTab] = useState<"duty" | "person" | "history">("duty");
  const [msg, setMsg] = useState("");
  const [handTo, setHandTo] = useState("");

  useEffect(() => {
    fetch("/api/admin/role-board", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { board?: RoleBoard } | null) => j?.board && setBoard(j.board))
      .catch(() => setMsg("読み込めませんでした"));
    fetch("/api/members", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: Staff[] } | null) => setStaff((j?.items ?? []).map((s) => ({ userId: s.userId, name: s.name })).filter((s) => s.name)))
      .catch(() => {});
  }, []);

  const byPerson = useMemo(() => {
    const m = new Map<string, { name: string; duties: { d: Duty; kind: DutyMember["kind"] }[] }>();
    for (const d of board?.duties ?? []) for (const mem of d.members) {
      const e = m.get(mem.userId) ?? { name: mem.name, duties: [] };
      e.duties.push({ d, kind: mem.kind });
      m.set(mem.userId, e);
    }
    return [...m.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, "ja"));
  }, [board]);

  const save = async (duty: Duty) => {
    setMsg("");
    const r = await fetch("/api/admin/role-board", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ duty }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { board?: RoleBoard; error?: string } | null) : null;
    if (r?.ok && j?.board) {
      setBoard(j.board);
      setEdit(null);
      setMsg("保存しました。スタッフの画面に反映されます");
    } else setMsg(j?.error ?? "保存できませんでした");
  };
  const remove = async (d: Duty) => {
    if (!window.confirm(`「${d.name}」を削除します。よろしいですか？（履歴には残ります）`)) return;
    const r = await fetch(`/api/admin/role-board?id=${encodeURIComponent(d.id)}`, { method: "DELETE" }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { board: RoleBoard }) : null;
    if (j) {
      setBoard(j.board);
      setEdit(null);
      setMsg("削除しました");
    } else setMsg("削除できませんでした");
  };

  if (!board) return <p className="p-6 text-sm text-[#4A5650]">{msg || "読み込み中…"}</p>;

  if (edit) {
    const setE = (p: Partial<Duty>) => setEdit({ ...edit, ...p });
    const addMember = (userId: string, kind: DutyMember["kind"]) => {
      const s = staff.find((x) => x.userId === userId);
      if (!s || edit.members.some((m) => m.userId === userId)) return;
      setE({ members: [...edit.members, { userId, name: s.name, kind }] });
    };
    const mains = edit.members.filter((m) => m.kind === "main");
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setEdit(null)} className="rounded-md px-2 py-1 text-sm text-[#38443E] hover:bg-[#F3F1EC]">
            ← 一覧に戻る
          </button>
          <h1 className="text-lg font-bold text-[#2F3A34]">{edit.id ? "担当業務を編集" : "担当業務を追加"}</h1>
        </div>
        <label className="block text-sm">
          担当業務の名前
          <input className={input} value={edit.name} maxLength={40} onChange={(e) => setE({ name: e.target.value })} placeholder="例：在庫・発注" />
        </label>
        {/* 第107便: 新しく作る前に、似た担当業務があれば案内（同じものを2つ作らない） */}
        {!edit.id && (() => {
          const sim = similarItems(edit.name, board?.duties ?? [], (d) => d.name);
          if (sim.length === 0) return null;
          return (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900" data-similar-duty>
              <p className="font-semibold">似た担当業務がすでにあります。新しく作らず、こちらを直しませんか？</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {sim.map((d) => (
                  <button key={d.id} type="button" onClick={() => setEdit({ ...d })} className="min-h-[36px] rounded-full border border-amber-300 bg-white px-3">
                    ✏️ {d.name} を開く
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
        <label className="block text-sm">
          役割の概要
          <textarea className={input} rows={3} value={edit.summary} maxLength={300} onChange={(e) => setE({ summary: e.target.value })} />
        </label>
        <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
          <p className="text-sm font-semibold">担当者</p>
          {edit.members.length === 0 && <p className="text-xs text-[#5F6B64]">まだいません</p>}
          {edit.members.map((m) => (
            <div key={m.userId} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{m.name}</span>
              <select value={m.kind} onChange={(e) => setE({ members: edit.members.map((x) => (x.userId === m.userId ? { ...x, kind: e.target.value as DutyMember["kind"] } : x)) })} className="rounded-md border border-[#DDD6CB] px-2 py-1 text-xs">
                <option value="main">主担当</option>
                <option value="sub">副担当</option>
              </select>
              <button type="button" onClick={() => setE({ members: edit.members.filter((x) => x.userId !== m.userId) })} className="rounded-md px-2 text-xs text-[#5F6B64] hover:bg-[#F3F1EC]" aria-label={`${m.name}を外す`}>
                外す
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <select value="" onChange={(e) => addMember(e.target.value, mains.length ? "sub" : "main")} className="rounded-md border border-[#DDD6CB] px-2 py-1.5 text-sm">
              <option value="">＋ 担当者を加える</option>
              {staff.filter((s) => !edit.members.some((m) => m.userId === s.userId)).map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {edit.id && mains.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#EFEAE2] pt-2 text-sm">
              <span>引き継ぎ：主担当を</span>
              <select value={handTo} onChange={(e) => setHandTo(e.target.value)} className="rounded-md border border-[#DDD6CB] px-2 py-1 text-sm">
                <option value="">選ぶ</option>
                {staff.filter((s) => !mains.some((m) => m.userId === s.userId)).map((s) => (
                  <option key={s.userId} value={s.userId}>
                    {s.name}
                  </option>
                ))}
              </select>
              <span>へ</span>
              <button
                type="button"
                disabled={!handTo}
                onClick={() => {
                  const s = staff.find((x) => x.userId === handTo);
                  if (!s) return;
                  const rest = edit.members.filter((m) => m.kind !== "main" && m.userId !== s.userId);
                  setE({ members: [{ userId: s.userId, name: s.name, kind: "main" }, ...mains.map((m) => ({ ...m, kind: "sub" as const })), ...rest] });
                  setHandTo("");
                }}
                className="rounded-md border border-[#CCD8CA] px-2 py-1 text-xs disabled:opacity-50"
              >
                引き継ぐ（前の主担当は副担当に）
              </button>
            </div>
          )}
        </div>
        <label className="block text-sm">
          相談先
          <input className={input} value={edit.consult} maxLength={60} onChange={(e) => setE({ consult: e.target.value })} placeholder="例：河村さん" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm">
            担当期間（はじまり）
            <input type="date" className={input} value={edit.from} onChange={(e) => setE({ from: e.target.value })} />
          </label>
          <label className="block text-sm">
            （おわり・空なら決めない）
            <input type="date" className={input} value={edit.to} onChange={(e) => setE({ to: e.target.value })} />
          </label>
        </div>
        <div className="space-y-1 text-sm">
          <p>関係する院内アプリ・機能（最大6）</p>
          <div className="flex flex-wrap gap-1.5">
            {edit.links.map((l) => (
              <span key={l.href} className="inline-flex items-center gap-1 rounded-full border border-[#CCD8CA] bg-[#F3F6F1] px-2 py-0.5 text-xs">
                {l.label}
                <button type="button" onClick={() => setE({ links: edit.links.filter((x) => x.href !== l.href) })} aria-label={`${l.label}を外す`}>
                  ×
                </button>
              </span>
            ))}
          </div>
          <select
            value=""
            onChange={(e) => {
              const it = MASTER_ITEMS.find((i) => i.href === e.target.value);
              if (it && !edit.links.some((l) => l.href === it.href) && edit.links.length < 6) setE({ links: [...edit.links, { label: it.label, href: it.href }] });
            }}
            className="rounded-md border border-[#DDD6CB] px-2 py-1.5 text-sm"
          >
            <option value="">＋ 機能を加える</option>
            {MASTER_ITEMS.filter((i) => i.href.startsWith("/")).map((i) => (
              <option key={i.key} value={i.href}>
                {i.label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={edit.visibility === "all"} onChange={(e) => setE({ visibility: e.target.checked ? "all" : "admin" })} />
          スタッフ全員に公開する（外すと管理者だけに見える下書き）
        </label>
        <p className="text-xs text-[#5F6B64]">
          見たり直したりできる権限（任された機能・連絡先・ポートフォリオなど）は、
          <Link href="/admin/delegation" className="underline">
            任せる設定
          </Link>
          で決めます。
        </p>
        <FormActions sticky onSave={() => save(edit)} onCancel={() => setEdit(null)} onDelete={edit.id ? () => remove(edit) : undefined} />
      </div>
    );
  }

  const tabBtn = (k: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 text-sm ${tab === k ? "bg-white font-semibold shadow-sm" : "text-[#4F5A54]"}`}>
      {label}
    </button>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <AdminHubTabs hub="roles" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[#2F3A34]">🧑‍🤝‍🧑 みんなの担当・役割</h1>
        <AddButton onClick={() => setEdit(blank())}>担当業務を追加</AddButton>
      </div>
      {msg && <p className="text-sm text-[#4F5A54]">{msg}</p>}
      <div className="inline-flex gap-1 rounded-lg bg-[#F3F0EA] p-1">
        {tabBtn("duty", "業務別")}
        {tabBtn("person", "担当者別")}
        {tabBtn("history", "変更履歴")}
      </div>
      {tab === "duty" && (
        <ul className="space-y-2">
          {board.duties.length === 0 && <li className="text-sm text-[#5F6B64]">まだありません。「＋ 担当業務を追加」から登録します。</li>}
          {board.duties.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => setEdit(d)} className="w-full rounded-xl border border-[#E3DED6] bg-white p-3 text-left hover:bg-[#FBF8F3]">
                <p className="text-[15px] font-semibold text-[#2F3A34]">
                  {d.name}
                  {d.visibility === "admin" && <span className="ml-2 rounded-full bg-[#F3F0EA] px-1.5 text-[11px] font-normal">管理者だけ</span>}
                </p>
                <p className="text-xs text-[#4F5A54]">{d.members.map((m) => `${m.name}${m.kind === "sub" ? "（副）" : ""}`).join("・") || "担当者なし"}{d.consult && ` ／ 相談先：${d.consult}`}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {tab === "person" && (
        <ul className="space-y-2">
          {byPerson.length === 0 && <li className="text-sm text-[#5F6B64]">まだありません</li>}
          {byPerson.map(([id, p]) => (
            <li key={id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
              <p className="text-[15px] font-semibold text-[#2F3A34]">{p.name}</p>
              <p className="text-xs text-[#4F5A54]">{p.duties.map(({ d, kind }) => `${d.name}${kind === "sub" ? "（副）" : ""}`).join("・")}</p>
            </li>
          ))}
        </ul>
      )}
      {tab === "history" && (
        <ul className="divide-y divide-[#EFEAE2] rounded-xl border border-[#E3DED6] bg-white">
          {board.history.length === 0 && <li className="p-3 text-sm text-[#5F6B64]">まだありません</li>}
          {board.history.map((h, i) => (
            <li key={i} className="p-3 text-sm">
              <p className="text-[#2F3A34]">{h.text}</p>
              <p className="text-xs text-[#5F6B64]">
                {new Date(h.at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}・{h.by}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
