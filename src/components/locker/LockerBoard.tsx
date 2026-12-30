"use client";

// 第169便: 🔐 ロッカー・下駄箱 — スタッフ：わたしの場所と地図／管理（admin=true）：マスを押して使う人・番号・使う／使わないを直す、置き場の追加、旧アプリから取り込み
import { useEffect, useState } from "react";
import Link from "next/link";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { cellName, type LockerCell, type LockerPlace, type LockerPlan } from "@/lib/locker";
import { btn, btnMain, chip, input, inputInline } from "@/components/kyushin/kyushin-client";
import { LockerCampaigns } from "@/components/locker/LockerCampaigns";

type Person = { id: string; name: string; away: string };
type Data = { plan: LockerPlan; roster: Person[]; me: string; canManage: boolean };

async function post(body: Record<string, unknown>) {
  const r = await fetch("/api/locker", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as (Record<string, unknown> & { plan?: LockerPlan; error?: string }) | null;
  return r?.ok && j ? { ok: true as const, j } : { ok: false as const, error: j?.error ?? "保存できませんでした" };
}

export function LockerBoard({ admin = false }: { admin?: boolean }) {
  const [d, setD] = useState<Data | null>(null);
  const [hidden, setHidden] = useState(false);
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState<{ p: LockerPlace; c: LockerCell } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/locker", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => null) }))
      .then(({ ok, j }) => {
        if (!alive) return;
        if (j?.error === "Not Found") setHidden(true);
        else if (ok && j?.plan) setD(j);
        else setMsg(j?.error ?? "読み込めませんでした");
      });
    return () => {
      alive = false;
    };
  }, []);
  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{msg || "読み込み中…"}</div>;
  if (admin && !d.canManage) return <div className="p-6 text-sm text-[#5F6B64]">ロッカー・下駄箱の管理は、院長と任された人だけが使えます。</div>;
  const nameOf = (id: string) => (!id ? "" : id.startsWith("n:") ? id.slice(2) : d.roster.find((p) => p.id === id)?.name ?? "（名簿外）");
  const run = async (body: Record<string, unknown>, ok?: string) => {
    setMsg("");
    const r = await post(body);
    if (!r.ok) {
      setMsg(`⚠️ ${r.error}`);
      return null;
    }
    if (r.j.plan) setD({ ...d, plan: r.j.plan as LockerPlan });
    if (ok) setMsg(`✅ ${ok}`);
    return r.j;
  };
  const mine = d.plan.places.flatMap((p) => p.cells.filter((c) => c.holder === d.me).map((c) => cellName(p, c)));

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6" data-locker>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="flex-1 text-xl font-bold text-[#2F3A34]">🔐 ロッカー・下駄箱{admin ? "の管理" : ""}</h1>
        {admin ? (
          <Link href="/locker" className={`${btn} inline-flex items-center`}>
            スタッフの画面を見る
          </Link>
        ) : (
          d.canManage && (
            <Link href="/admin/locker" className={`${btn} inline-flex items-center`}>
              ⚙ 管理
            </Link>
          )
        )}
      </div>
      {!admin && (
        <section className="rounded-xl border border-[#CCD8CA] bg-[#F4F7F2] p-3 text-sm">
          <b>わたしの場所：</b>
          {mine.length ? mine.join("・") : "まだ決まっていません（担当にお声がけください）"}
        </section>
      )}
      <LockerCampaigns plan={d.plan} me={d.me} roster={d.roster} admin={admin} run={run} />
      {admin && <p className="text-xs text-[#5F6B64]">マスを押すと、使う人・番号・使う／使わないを直せます。人は名簿から選びます（休み中の人も選べます）。</p>}
      {msg && <p className={`text-sm ${msg.startsWith("⚠️") ? "text-[#A9443C]" : "text-[#2F5A3A]"}`}>{msg}</p>}
      {d.plan.places.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">置き場がまだありません{admin ? "。下の「旧アプリから取り込む」か「＋ 置き場」から" : ""}</p>}
      {d.plan.places.map((p) => (
        <section key={p.id} className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="flex-1 text-sm font-semibold text-[#2F3A34]">{p.name}</p>
            <span className="text-xs text-[#5F6B64]">
              {p.cols}列 × {p.rows}段／使用中 {p.cells.filter((c) => c.holder).length}
            </span>
            {admin && <PlaceEdit p={p} run={run} />}
          </div>
          <div className="overflow-x-auto">
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${p.cols}, minmax(4.5rem, 1fr))` }}>
              {p.cells.map((c) => {
                const me = c.holder === d.me;
                const cls = !c.enabled ? "border-dashed bg-[#F4F2EE] text-[#B0B6B2]" : me ? "border-[#3F5442] bg-[#E4ECE2] font-semibold" : c.holder ? "bg-white" : "bg-[#FAFAF7] text-[#8A938D]";
                const body = (
                  <>
                    <span className="block text-[10px] text-[#8A938D]">{c.label || `${c.row + 1}-${c.col + 1}`}</span>
                    <span className="block truncate text-xs">{!c.enabled ? "使いません" : nameOf(c.holder) || "空き"}</span>
                  </>
                );
                return admin ? (
                  <button key={c.id} type="button" onClick={() => setEdit({ p, c })} className={`min-h-[52px] rounded-lg border border-[#E3DED6] px-1 py-1 text-left ${cls}`}>
                    {body}
                  </button>
                ) : (
                  <div key={c.id} className={`min-h-[52px] rounded-lg border border-[#E3DED6] px-1 py-1 ${cls}`}>
                    {body}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}
      {admin && edit && <CellEdit e={edit} roster={d.roster} run={run} onClose={() => setEdit(null)} />}
      {admin && <PlaceEdit run={run} />}
      {admin && <LockerImport run={run} roster={d.roster} />}
      {admin && d.plan.campaigns.some((c) => c.legacyId) && (
        <details className="rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
          <summary className="cursor-pointer font-semibold">これまでの場所の移動の募集（旧アプリの記録 {d.plan.campaigns.filter((c) => c.legacyId).length}件）</summary>
          <ul className="mt-2 space-y-1 text-xs text-[#5F6B64]">
            {d.plan.campaigns.filter((c) => c.legacyId).map((c) => (
              <li key={c.id}>
                {c.title}（{c.status}・希望 {c.wishes}件・移動 {c.moved.length}人）
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function PlaceEdit({ p, run }: { p?: LockerPlace; run: (b: Record<string, unknown>, ok?: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(p?.name ?? "");
  const [cols, setCols] = useState(p?.cols ?? 6);
  const [rows, setRows] = useState(p?.rows ?? 3);
  if (!open)
    return (
      <button type="button" className={btn} onClick={() => setOpen(true)}>
        {p ? "置き場を直す" : "＋ 置き場"}
      </button>
    );
  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-[#EFEBE4] bg-[#FCFBF8] p-2">
      <input className={`${inputInline} min-w-0 flex-1`} value={name} onChange={(x) => setName(x.target.value)} placeholder="置き場の名前（例：スタッフロッカー）" aria-label="置き場の名前" />
      <label className="text-xs">
        列 <input type="number" min={1} max={20} className={`${inputInline} w-16`} value={cols} onChange={(x) => setCols(Number(x.target.value) || 1)} />
      </label>
      <label className="text-xs">
        段 <input type="number" min={1} max={20} className={`${inputInline} w-16`} value={rows} onChange={(x) => setRows(Number(x.target.value) || 1)} />
      </label>
      <button type="button" className={btn} onClick={() => setOpen(false)}>
        キャンセル
      </button>
      <button type="button" className={btnMain} onClick={async () => { if (await run({ action: "placeSave", place: { id: p?.id, name, cols, rows } }, "保存しました")) setOpen(false); }}>
        保存
      </button>
    </div>
  );
}

function CellEdit({ e, roster, run, onClose }: { e: { p: LockerPlace; c: LockerCell }; roster: Person[]; run: (b: Record<string, unknown>, ok?: string) => Promise<unknown>; onClose: () => void }) {
  const [holder, setHolder] = useState(e.c.holder);
  const [label, setLabel] = useState(e.c.label);
  const [enabled, setEnabled] = useState(e.c.enabled);
  const [note, setNote] = useState(e.c.note);
  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/30 p-3 sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md space-y-3 rounded-xl bg-white p-4">
        <p className="font-semibold">
          {e.p.name}：{e.c.label || `${e.c.row + 1}段${e.c.col + 1}列`}
        </p>
        <label className="block text-sm">
          番号（実物に貼ってある番号）
          <input className={input} value={label} onChange={(x) => setLabel(x.target.value)} />
        </label>
        <label className="block text-sm">
          使う人
          <select className={input} value={holder} onChange={(x) => setHolder(x.target.value)}>
            <option value="">空き</option>
            {holder.startsWith("n:") && <option value={holder}>{holder.slice(2)}（名簿外）</option>}
            {roster.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.away ? "（お休み中）" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="button" className={chip(enabled)} onClick={() => setEnabled(true)}>
            使う
          </button>
          <button type="button" className={chip(!enabled)} onClick={() => setEnabled(false)}>
            使わない
          </button>
        </div>
        <label className="block text-sm">
          メモ
          <input className={input} value={note} onChange={(x) => setNote(x.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn} onClick={onClose}>
            キャンセル
          </button>
          <button type="button" className={btnMain} onClick={async () => { if (await run({ action: "cellSave", placeId: e.p.id, cellId: e.c.id, holder, label, enabled, note }, "保存しました")) onClose(); }}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

type Preview = { places: { legacyId: string; name: string; cols: number; rows: number; used: number; off: number; exists: boolean }[]; campaigns: number; unknown: { oldId: string; name: string }[]; diff?: string[] };
function LockerImport({ run, roster }: { run: (b: Record<string, unknown>, ok?: string) => Promise<Record<string, unknown> | null>; roster: Person[] }) {
  const [data, setData] = useState<unknown>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const pick = (f?: File) => {
    setErr("");
    if (!f) return;
    const fr = new FileReader();
    fr.onload = async () => {
      try {
        const j = JSON.parse(String(fr.result).replace(/^\uFEFF/, ""));
        const all = (j.all_data ?? (Array.isArray(j) ? j[0]?.all_data : null) ?? j) as Record<string, unknown>;
        // 送るのはロッカーの表と名簿だけ（大きなファイルでも通るように）
        const slim = { all_data: Object.fromEntries(Object.entries(all).filter(([k]) => k === "staff" || k.startsWith("locker_"))) };
        setData(slim);
        const r = await run({ action: "importPreview", data: slim, mapping });
        if (r?.preview) setPreview(r.preview as Preview);
      } catch {
        setErr("ファイルを読めませんでした（院内アプリ_全データ_….json を選んでください）");
      }
    };
    fr.readAsText(f);
  };
  return (
    <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold">📦 旧アプリ（ロッカー・下駄箱）から取り込む</summary>
      <div className="mt-2 space-y-2 text-sm">
        <p className="text-xs text-[#5F6B64]">旧院内アプリの全データ（院内アプリ_全データ_….json）を選ぶと、取り込む前に中身を確かめられます。ポータルにある置き場は上書きしません。</p>
        <label className={`${btn} inline-flex cursor-pointer items-center`}>
          📂 ファイルを選ぶ
          <input type="file" accept=".json,application/json" className="hidden" onChange={(x) => pick(x.target.files?.[0])} />
        </label>
        {err && <p className="text-[#A9443C]">⚠️ {err}</p>}
        {preview && (
          <div className="space-y-2 text-xs">
            {preview.places.map((p) => (
              <p key={p.legacyId}>
                {p.name}（{p.cols}列×{p.rows}段・使用中 {p.used}・使わない {p.off}）— {p.exists ? "取り込みずみ" : "✓ 取り込む"}
              </p>
            ))}
            <p>場所の移動の募集の記録：{preview.campaigns}件</p>
            {preview.diff && preview.places.some((p) => p.exists) && (
              <p className="rounded-lg border border-[#CCD8CA] bg-[#F4F7F2] p-2">🔁 旧アプリとの差分：{preview.diff.length ? `${preview.diff.length}マス（${preview.diff.join("・")}）を旧アプリに合わせます` : "ありません"}</p>
            )}
            {preview.unknown.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-2">
                <p className="font-semibold text-amber-900">名簿と名前が合わない人</p>
                {preview.unknown.map((u) => (
                  <div key={u.oldId} className="mt-1 flex items-center gap-2">
                    {u.name} →
                    <select className={inputInline} value={mapping[u.oldId] ?? ""} onChange={(x) => setMapping({ ...mapping, [u.oldId]: x.target.value })}>
                      <option value="">名前のまま残す</option>
                      {roster.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <button type="button" className={btnMain} onClick={async () => { const r = await run({ action: "importApply", data, mapping }, "取り込みました"); if (r?.preview) setPreview(r.preview as Preview); }}>
                この内容で取り込む
              </button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
