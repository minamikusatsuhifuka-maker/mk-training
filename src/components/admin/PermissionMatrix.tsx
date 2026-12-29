"use client";

// 第129便: 📋 権限の一覧表 — だれが・どの機能を・どこまでできるかを1枚の表で（読むだけ）
// - 行＝管理画面の機能（左のメニューと同じまとまりで並べる）、列＝人
// - ◎ 管理者（院長・河村）：すべて（見る・登録・直す・承認・公開・任せる）
//   🤝 任されている：その画面の中の操作（見る・登録・直す）
//   🔒 院長・河村だけの機能（任せられない）
// - 絞り込み：人・まとまり・種類（🔒だけ／任せられる／任せているもの）・機能の名前
// - データは「🔑 任せること」と同じ（/api/admin/delegation の読み取りだけ。ここからは変えない）
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";
import { DEFAULT_ADMIN_MENU_GROUPS } from "@/lib/admin-menu-groups";
import { formatPersonName } from "@/lib/staff-sheet";

type Item = { key: string; label: string; href: string; delegable: boolean; reason: string; userIds: string[] };
type Person = { userId: string; name: string; isAdmin: boolean; retired: boolean; testSeed?: boolean };
type Data = { items: Item[]; karte: Record<string, string[]>; roster: Person[] };
type Kind = "" | "locked" | "delegable" | "delegated";

const cellBase = "px-2 py-1.5 text-center text-sm";

export function PermissionMatrix() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [person, setPerson] = useState("");
  const [group, setGroup] = useState("");
  const [kind, setKind] = useState<Kind>("");
  const [q, setQ] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/delegation", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: Data) => alive && setData(j))
      .catch(() => alive && setErr("読み込めませんでした"));
    return () => {
      alive = false;
    };
  }, []);

  // 列：管理者と、何か任されている人（育成の担当を含む）。退職・検証用は出さない
  const people = useMemo(() => {
    if (!data) return [];
    const has = (id: string) => data.items.some((i) => i.userIds.includes(id)) || (data.karte[id]?.length ?? 0) > 0;
    return data.roster.filter((p) => !p.retired && !p.testSeed && (p.isAdmin || has(p.userId)));
  }, [data]);

  const rows = useMemo(() => {
    if (!data) return [];
    const byKey = new Map(data.items.filter((i) => i.key !== "dashboard").map((i) => [i.key, i] as const));
    const placed = new Set<string>();
    const groups = DEFAULT_ADMIN_MENU_GROUPS.map((g) => {
      const list = g.items.map((k) => byKey.get(k)).filter((x): x is Item => !!x);
      list.forEach((i) => placed.add(i.key));
      return { id: g.id, label: g.label, items: list };
    });
    const rest = [...byKey.values()].filter((i) => !placed.has(i.key));
    if (rest.length) groups.push({ id: "rest", label: "その他", items: rest });
    const n = q.trim();
    return groups
      .filter((g) => !group || g.id === group)
      .map((g) => ({
        ...g,
        items: g.items.filter((i) => {
          if (n && !i.label.includes(n)) return false;
          if (kind === "locked" && i.delegable) return false;
          if (kind === "delegable" && !i.delegable) return false;
          if (kind === "delegated" && i.userIds.length === 0) return false;
          if (person) {
            const p = people.find((x) => x.userId === person);
            if (p && !p.isAdmin && !i.userIds.includes(person)) return false;
          }
          return true;
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [data, q, group, kind, person, people]);

  const cols = person ? people.filter((p) => p.userId === person) : people;
  const cell = (i: Item, p: Person) => {
    if (p.isAdmin) return <span title="すべて（見る・登録・直す・承認・公開・任せる）" className="text-[#3F5442]">◎</span>;
    if (!i.delegable) return <span title="院長・河村だけ" className="text-[#A0A7A2]">🔒</span>;
    if (i.userIds.includes(p.userId)) return <span title="任されている（見る・登録・直す）">🤝</span>;
    return <span className="text-[#C9CFCB]">—</span>;
  };

  return (
    <div className="max-w-6xl space-y-4">
      <AdminHubTabs hub="roles" />
      <header>
        <h1 className="text-xl font-bold text-[#2F3A34]">📋 権限の一覧表</h1>
        <p className="mt-1 text-sm text-[#4F5A54]">
          だれが・どの機能を・どこまでできるかを1枚で見られます（読むだけ）。変えるときは「<Link href="/admin/assignments" className="underline">🔑 任せること</Link>」で。
        </p>
      </header>
      <div className="flex flex-wrap gap-3 rounded-xl border border-[#E3DED6] bg-white p-3 text-xs text-[#38443E]">
        <span><b className="text-[#3F5442]">◎</b> 管理者（院長・河村）：見る・登録・直す・承認・公開・任せる</span>
        <span><b>🤝</b> 任されている：その画面の中の見る・登録・直す</span>
        <span><b>🔒</b> 院長・河村だけ（任せられない機能）</span>
        <span>承認（休暇・講座・資格）・公開の設定・任せる設定は、管理者だけです。判定はサーバーでも行っています。</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 機能の名前で探す" aria-label="機能の名前で探す" className="min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm sm:w-56" />
        <select value={person} onChange={(e) => setPerson(e.target.value)} aria-label="人で絞り込む" className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm">
          <option value="">すべての人</option>
          {people.map((p) => (
            <option key={p.userId} value={p.userId}>{formatPersonName(p.name)}{p.isAdmin ? "（管理者）" : ""}</option>
          ))}
        </select>
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="まとまりで絞り込む" className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm">
          <option value="">すべてのまとまり</option>
          {DEFAULT_ADMIN_MENU_GROUPS.filter((g) => g.items.length).map((g) => (
            <option key={g.id} value={g.id}>{g.label}</option>
          ))}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="種類で絞り込む" className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm">
          <option value="">すべての種類</option>
          <option value="locked">🔒 院長・河村だけ</option>
          <option value="delegable">任せられる機能</option>
          <option value="delegated">🤝 だれかに任せているもの</option>
        </select>
      </div>
      {err && <p className="text-sm text-[#A9443C]">{err}</p>}
      {!data && !err && <p className="text-sm text-[#5F6B64]">読み込み中…</p>}
      {data && (
        <div className="overflow-x-auto rounded-xl border border-[#E3DED6] bg-white">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead className="sticky top-0 bg-[#F4F2EE] text-xs text-[#5F6B64]">
              <tr>
                <th className="px-3 py-2 text-left font-medium">機能</th>
                {cols.map((p) => (
                  <th key={p.userId} className="px-2 py-2 font-medium">
                    {formatPersonName(p.name)}
                    <span className="block text-[10px] font-normal">{p.isAdmin ? "管理者" : "任された人"}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <FragmentGroup key={g.id} label={g.label} span={cols.length + 1}>
                  {g.items.map((i) => (
                    <tr key={i.key} className="border-t border-[#F1EEE8] hover:bg-[#FAF8F4]">
                      <td className="px-3 py-1.5">
                        <Link href={i.href} className="text-[#2F3A34] hover:underline">{i.label}</Link>
                        {!i.delegable && <span className="ml-1 text-[10px] text-[#8A938D]">🔒</span>}
                      </td>
                      {cols.map((p) => (
                        <td key={p.userId} className={cellBase}>{cell(i, p)}</td>
                      ))}
                    </tr>
                  ))}
                </FragmentGroup>
              ))}
              <tr className="border-t-2 border-[#E3DED6] bg-[#FAF8F4]">
                <td className="px-3 py-1.5 text-[#2F3A34]">🌱 育成の担当（担当スタッフの可能性ノート）</td>
                {cols.map((p) => (
                  <td key={p.userId} className={cellBase}>{p.isAdmin ? "◎ 全員" : (data.karte[p.userId]?.length ?? 0) > 0 ? `${data.karte[p.userId].length}人` : <span className="text-[#C9CFCB]">—</span>}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-[#5F6B64]">
        スタッフの画面の「私の担当・役割」（だれが何を担当するか）は「🧑‍🤝‍🧑 みんなの担当・役割」で決めます。連絡先の閲覧・編集の指名は「📇 連絡先」の設定にあります。本人だけが見られる情報（可能性ノートの本人欄・サーベイの注力と現況など）は、この表の対象外で、だれにも広げられません。
      </p>
    </div>
  );
}

function FragmentGroup({ label, span, children }: { label: string; span: number; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-[#F7F5F1]">
        <td colSpan={span} className="px-3 py-1.5 text-xs font-semibold text-[#56705A]">{label}</td>
      </tr>
      {children}
    </>
  );
}
