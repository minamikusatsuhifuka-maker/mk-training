"use client";

// 第167便: 🎭 役割管理（管理画面）— 公開の状態を一目で見て切り替える・企画の編集（役割・指名・メンバー）・旧アプリからの取り込み
// 状態を変えても、中身・役割・指名・メンバー・希望・やること・メモは消えない（削除の操作はない）
import { useEffect, useState } from "react";
import Link from "next/link";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { STATUS_LABEL, appointedIds, isAppointOnly, lotteryRoles, newYId, stageOf, wishTargets, type YEvent, type YImportPreview, type YRole, type YVerifyRow } from "@/lib/yakuwari";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { btn, btnMain, chip, input, inputInline } from "@/components/kyushin/kyushin-client";
import { STAGE_STYLE, dt, md, nameOf, yLoad, yPost, type YData } from "./yakuwari-client";

type Run = (body: Record<string, unknown>, okMsg?: string) => Promise<Record<string, unknown> | null>;

export function YakuwariAdmin() {
  const [d, setD] = useState<YData | null>(null);
  const [hidden, setHidden] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [openId, setOpenId] = useState("");
  const [showPast, setShowPast] = useState(false);
  useEffect(() => {
    let alive = true;
    yLoad().then((r) => {
      if (!alive) return;
      if (r.ok) setD(r.d);
      else if (r.hidden) setHidden(true);
      else setErr(r.error);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{err || "読み込み中…"}</div>;
  if (!d.canManage) return <div className="p-6 text-sm text-[#5F6B64]">役割管理は、院長と任された人だけが使えます。</div>;
  const run: Run = async (body, okMsg) => {
    setMsg("");
    const r = await yPost(body);
    if (!r.ok) {
      setMsg(`⚠️ ${r.error}`);
      return null;
    }
    if (r.plan) setD({ ...d, plan: r.plan });
    if (okMsg) setMsg(`✅ ${okMsg}`);
    return r.j;
  };
  const events = d.plan.events.filter((e) => showPast || !["done", "cancelled"].includes(stageOf(e)));
  const order: Record<string, number> = { open: 0, scheduled: 1, closed: 2, draft: 3, fixed: 4, done: 5, cancelled: 6 };
  events.sort((a, b) => (a.heldOn || "9999").localeCompare(b.heldOn || "9999") || order[stageOf(a)] - order[stageOf(b)]);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6" data-yakuwari-admin>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="flex-1 text-xl font-bold text-[#2F3A34]">🎭 役割管理</h1>
        <Link href="/yakuwari" className={`${btn} inline-flex items-center`}>
          スタッフの画面を見る
        </Link>
        <button type="button" className={btnMain} onClick={() => setOpenId("new")}>
          ＋ 新しい企画
        </button>
      </div>
      <p className="text-xs text-[#5F6B64]">したく中＝スタッフに見えません。受付中＝見えます（希望を出せる・指名だけの企画は担当表が見える）。どの状態に変えても、中身・指名・希望は消えません。</p>
      {msg && <p className={`text-sm ${msg.startsWith("⚠️") ? "text-[#A9443C]" : "text-[#2F5A3A]"}`}>{msg}</p>}

      {openId === "new" && <EventEditor d={d} run={run} onDone={(id) => setOpenId(id ?? "")} />}

      <section className="overflow-hidden rounded-xl border border-[#E3DED6] bg-white">
        <div className="flex items-center gap-2 border-b border-[#EFEBE4] bg-[#FAF8F4] px-3 py-2">
          <p className="flex-1 text-sm font-semibold text-[#2F3A34]">公開の状態</p>
          <label className="flex items-center gap-1 text-xs text-[#5F6B64]">
            <input type="checkbox" checked={showPast} onChange={(x) => setShowPast(x.target.checked)} /> 開催ずみ・とりやめも出す
          </label>
        </div>
        {events.length === 0 && <p className="px-3 py-6 text-center text-sm text-[#5F6B64]">企画はありません。下の「旧アプリから取り込む」か「＋ 新しい企画」から。</p>}
        {events.map((e) => (
          <EventRow key={e.id} e={e} d={d} run={run} open={openId === e.id} onToggle={() => setOpenId(openId === e.id ? "" : e.id)} />
        ))}
      </section>

      <ImportBox d={d} run={run} />
      <PhotoImport d={d} reload={async () => { const r = await yLoad(); if (r.ok) setD(r.d); }} />
    </div>
  );
}

function EventRow({ e, d, run, open, onToggle }: { e: YEvent; d: YData; run: Run; open: boolean; onToggle: () => void }) {
  const st = stageOf(e);
  const targets = wishTargets(e, d.roster);
  const answered = targets.filter((id) => e.wishes[id]).length;
  const need = e.roles.filter((r) => r.mode === "appoint").reduce((n, r) => n + r.capacity, 0);
  const got = e.roles.filter((r) => r.mode === "appoint").reduce((n, r) => n + Math.min(r.capacity, (e.appoint[r.id] ?? []).length), 0);
  const [due, setDue] = useState("");
  const [opens, setOpens] = useState("");
  const toIso = (v: string) => (v ? new Date(v).toISOString() : "");
  const lot = lotteryRoles(e).length > 0;
  return (
    <div className="border-b border-[#F1EEE8] last:border-0">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <span className={`rounded-full border px-2 py-0.5 text-xs ${STAGE_STYLE[st]}`}>{STATUS_LABEL[st]}</span>
        <button type="button" onClick={onToggle} className="min-h-[44px] flex-1 text-left text-sm">
          <b>{md(e.heldOn)}</b> {e.title}
          <span className="ml-2 text-xs text-[#5F6B64]">
            指名 {got}/{need}
            {lot && st === "open" && ` ／ 希望 ${answered}/${targets.length}`}
            {e.deadline && (st === "open" || st === "scheduled") && ` ／ しめきり ${dt(e.deadline)}`}
          </span>
        </button>
        <div className="flex flex-wrap gap-2">
          {st === "draft" && (
            <>
              {lot && <input type="datetime-local" aria-label="しめきり" className={inputInline} value={due} onChange={(x) => setDue(x.target.value)} />}
              <button type="button" className={btnMain} onClick={() => run({ action: "publish", eventId: e.id, deadline: toIso(due), opensAt: toIso(opens) }, "公開しました（受付中）")}>
                公開する
              </button>
            </>
          )}
          {(st === "open" || st === "scheduled") && (
            <>
              <button type="button" className={btn} onClick={() => confirm(`「${e.title}」をしたく中に戻します。スタッフの画面から見えなくなります。中身・指名・出ている希望は残ります。`) && run({ action: "unpublish", eventId: e.id }, "したく中に戻しました")}>
                したく中に戻す
              </button>
              <button type="button" className={btn} onClick={() => confirm(lot ? "受付を締め切って抽選します。" : "受付を締め切ります。") && run({ action: "close", eventId: e.id }, "受付を締め切りました")}>
                受付終了{lot ? "（抽選）" : ""}
              </button>
              {isAppointOnly(e) && (
                <button type="button" className={btnMain} onClick={() => run({ action: "fix", eventId: e.id }, "担当決定にしました")}>
                  担当決定
                </button>
              )}
            </>
          )}
          {st === "closed" && (
            <>
              <button type="button" className={btnMain} onClick={() => run({ action: "fix", eventId: e.id }, "担当決定にしました")}>
                担当決定
              </button>
              <button type="button" className={btn} onClick={() => confirm("抽選をやめて、したく中に戻します。抽選で決まった人は外れます（希望・指名は残ります）。") && run({ action: "reopen", eventId: e.id }, "したく中に戻しました")}>
                抽選をやめる
              </button>
            </>
          )}
          {(st === "fixed" || st === "done") && (
            <button type="button" className={btn} onClick={() => confirm("担当決定をやめて、したく中に戻します（抽選で決まった人は外れ、指名・希望は残ります）。") && run({ action: "reopen", eventId: e.id }, "したく中に戻しました")}>
              担当決定をやめる
            </button>
          )}
          {st === "cancelled" ? (
            <button type="button" className={btn} onClick={() => run({ action: "restore", eventId: e.id }, "とりやめを戻しました（したく中）")}>
              とりやめを戻す
            </button>
          ) : (
            <button type="button" className={`${btn} text-[#A9443C]`} onClick={() => confirm(`「${e.title}」をとりやめにします（中身は残り、あとで戻せます）。`) && run({ action: "cancel", eventId: e.id }, "とりやめにしました")}>
              とりやめ
            </button>
          )}
        </div>
      </div>
      {st === "draft" && lot && (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2 text-xs text-[#5F6B64]">
          受付開始（空ならすぐ）<input type="datetime-local" aria-label="受付開始" className={inputInline} value={opens} onChange={(x) => setOpens(x.target.value)} />
        </div>
      )}
      {open && (
        <div className="border-t border-[#EFEBE4] bg-[#FCFBF8] p-3">
          <EventEditor d={d} run={run} base={e} onDone={() => onToggle()} />
          {lot && st === "open" && targets.length > 0 && (
            <p className="mt-2 text-xs text-[#5F6B64]">
              まだ希望を出していない人：{targets.filter((id) => !e.wishes[id]).map((id) => nameOf(d.roster, id)).join("・") || "なし"}
            </p>
          )}
          {e.log.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-[#5F6B64]">操作の記録（{e.log.length}）</summary>
              <ul className="mt-1 space-y-0.5 text-xs text-[#5F6B64]">
                {e.log.slice(0, 20).map((l, i) => (
                  <li key={i}>
                    {dt(l.at)} {l.by}：{l.what}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function EventEditor({ d, run, base, onDone }: { d: YData; run: Run; base?: YEvent; onDone: (id?: string) => void }) {
  const [title, setTitle] = useState(base?.title ?? "");
  const [heldOn, setHeldOn] = useState(base?.heldOn ?? "");
  const [note, setNote] = useState(base?.note ?? "");
  const [roles, setRoles] = useState<YRole[]>(base?.roles ?? []);
  const [appoint, setAppoint] = useState<Record<string, string[]>>(base?.appoint ?? {});
  const [members, setMembers] = useState<string[]>(base?.members ?? []);
  const people = d.roster.filter((p) => !p.away);
  const setRole = (i: number, p: Partial<YRole>) => setRoles((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const togglePick = (rid: string, uid: string) => setAppoint((a) => ({ ...a, [rid]: (a[rid] ?? []).includes(uid) ? (a[rid] ?? []).filter((x) => x !== uid) : [...(a[rid] ?? []), uid] }));
  const taken = base ? appointedIds({ ...base, appoint }) : new Set(Object.values(appoint).flat());
  return (
    <div className="space-y-3 rounded-xl border border-[#E3DED6] bg-white p-3" data-yakuwari-editor>
      <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
        <label className="text-sm">
          企画の名前
          <input className={input} value={title} onChange={(x) => setTitle(x.target.value)} placeholder="例：7月：コミュニケーション・接遇研修" />
        </label>
        <label className="text-sm">
          開催日
          <input type="date" className={input} value={heldOn} onChange={(x) => setHeldOn(x.target.value)} />
        </label>
      </div>
      <label className="block text-sm">
        連絡事項
        <textarea className="mt-1 w-full rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm" rows={3} value={note} onChange={(x) => setNote(x.target.value)} />
      </label>
      <div>
        <p className="text-sm font-semibold">今回のメンバー <span className="font-normal text-xs text-[#5F6B64]">（だれも選ばない＝全員。休み中の人は出ません）</span></p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {people.map((p) => (
            <button key={p.id} type="button" className={chip(members.includes(p.id))} onClick={() => setMembers((m) => (m.includes(p.id) ? m.filter((x) => x !== p.id) : [...m, p.id]))}>
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-sm font-semibold">役割と担当（{roles.length}）</p>
          {d.plan.templates.length > 0 && (
            <select aria-label="ひな形から足す" className={inputInline} value="" onChange={(x) => { const t = d.plan.templates.find((y) => y.id === x.target.value); if (t) setRoles((rs) => [...rs, { ...t, id: newYId("r") }]); }}>
              <option value="">ひな形から足す</option>
              {d.plan.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" className={btn} onClick={() => setRoles((rs) => [...rs, { id: newYId("r"), name: "", desc: "", mode: "appoint", capacity: 1 }])}>
            ＋ 役割
          </button>
        </div>
        {roles.map((r, i) => (
          <div key={r.id} className="space-y-1.5 rounded-lg border border-[#EFEBE4] p-2">
            <div className="flex flex-wrap items-center gap-2">
              <input className={`${inputInline} min-w-0 flex-1`} value={r.name} onChange={(x) => setRole(i, { name: x.target.value })} placeholder="役割の名前" aria-label="役割の名前" />
              <button type="button" className={chip(r.mode === "appoint")} onClick={() => setRole(i, { mode: "appoint" })}>
                指名
              </button>
              <button type="button" className={chip(r.mode === "lottery")} onClick={() => setRole(i, { mode: "lottery" })}>
                希望→抽選
              </button>
              <label className="flex items-center gap-1 text-xs">
                定員
                <input type="number" min={1} max={20} className={`${inputInline} w-16`} value={r.capacity} onChange={(x) => setRole(i, { capacity: Math.max(1, Number(x.target.value) || 1) })} />
              </label>
              <button type="button" className={`${btn} text-[#A9443C]`} onClick={() => setRoles((rs) => rs.filter((_, j) => j !== i))} aria-label="この役割を外す">
                外す
              </button>
            </div>
            <textarea className="w-full rounded-lg border border-[#DDD6CB] px-3 py-2 text-xs" rows={2} value={r.desc} onChange={(x) => setRole(i, { desc: x.target.value })} placeholder="やること（1行に1つ。はじめて保存したとき、やることのチェック表になります）" />
            {r.mode === "appoint" && (
              <div className="flex flex-wrap gap-1.5">
                {people.map((p) => {
                  const on = (appoint[r.id] ?? []).includes(p.id);
                  return (
                    <button key={p.id} type="button" className={`${chip(on)} ${!on && taken.has(p.id) ? "opacity-60" : ""}`} onClick={() => togglePick(r.id, p.id)}>
                      {p.name}
                    </button>
                  );
                })}
                {(appoint[r.id] ?? []).filter((id) => !people.some((p) => p.id === id)).map((id) => (
                  <span key={id} className="rounded-lg border border-dashed border-[#DDD6CB] px-2 py-1 text-xs text-[#8A938D]">
                    {nameOf(d.roster, id)}（休み中・名簿外）
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-[#EFEBE4] pt-2">
        <button type="button" className={btn} onClick={() => onDone()}>
          キャンセル
        </button>
        <button
          type="button"
          className={btnMain}
          onClick={async () => {
            const j = await run({ action: "eventSave", event: { id: base?.id, title, heldOn, note, roles: roles.filter((r) => r.name.trim()), appoint, members, todos: base?.todos, roleMemo: base?.roleMemo, opensAt: base?.opensAt, deadline: base?.deadline } }, base ? "保存しました" : "したく中でつくりました");
            if (j) onDone(String(j.eventId ?? ""));
          }}
        >
          保存
        </button>
      </div>
    </div>
  );
}

function ImportBox({ d, run }: { d: YData; run: Run }) {
  const [data, setData] = useState<unknown>(null);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState<YImportPreview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [rows, setRows] = useState<YVerifyRow[] | null>(null);
  const pick = (f: File | undefined) => {
    setErr("");
    setPreview(null);
    if (!f) return;
    if (!/\.json$/i.test(f.name)) return setErr("JSONのファイルではありません。ダウンロードフォルダの「yakuwari-kibou-data-backup-….json」を選んでください");
    const fr = new FileReader();
    fr.onload = async () => {
      try {
        const j = JSON.parse(String(fr.result).replace(/^\uFEFF/, ""));
        setData(j);
        setName(f.name);
        const r = await run({ action: "importPreview", data: j, mapping });
        if (r?.preview) setPreview(r.preview as YImportPreview);
      } catch {
        setErr("ファイルを読めませんでした（中身がJSONではありません）");
      }
    };
    fr.readAsText(f);
  };
  return (
    <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#2F3A34]">📦 旧アプリ（役割の希望と担当表）から取り込む</summary>
      <div className="mt-2 space-y-2 text-sm">
        <p className="text-xs text-[#5F6B64]">旧アプリのバックアップ（yakuwari-kibou-data-backup-….json）を選ぶと、取り込む前に中身を確かめられます。ポータルにすでにある企画は上書きしません（何度取り込んでも重なりません）。</p>
        <label className={`${btn} inline-flex cursor-pointer items-center`}>
          📂 ファイルを選ぶ
          <input type="file" accept=".json,application/json" className="hidden" onChange={(x) => pick(x.target.files?.[0])} />
        </label>
        {name && <span className="ml-2 text-xs text-[#5F6B64]">{name}</span>}
        {err && <p className="text-[#A9443C]">⚠️ {err}</p>}
        {preview && (
          <div className="space-y-2">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#5F6B64]">
                  <th>企画</th>
                  <th>状態</th>
                  <th>役割</th>
                  <th>指名</th>
                  <th>希望</th>
                  <th>やること</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {preview.events.map((e) => (
                  <tr key={e.legacyId} className="border-t border-[#F1EEE8]">
                    <td className="py-1">
                      {md(e.heldOn)} {e.title}
                    </td>
                    <td>{STATUS_LABEL[e.status]}</td>
                    <td>{e.roles}</td>
                    <td>{e.appointed}</td>
                    <td>{e.wishes}</td>
                    <td>{e.todos}</td>
                    <td>{e.exists ? "取り込みずみ" : "✓ 取り込む"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.unknownStaff.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-2">
                <p className="text-xs font-semibold text-amber-900">名簿と名前が合わない人（だれか選ぶと、その人の記録になります）</p>
                {preview.unknownStaff.map((u) => (
                  <div key={u.oldId} className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span>{u.name}</span>→
                    <select className={inputInline} value={mapping[u.oldId] ?? ""} onChange={(x) => setMapping({ ...mapping, [u.oldId]: x.target.value })}>
                      <option value="">名前のまま残す</option>
                      {d.roster.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
            {preview.diff && preview.events.some((e) => e.exists) && (
              <div className="rounded-lg border border-[#CCD8CA] bg-[#F4F7F2] p-2 text-xs">
                <p className="font-semibold">🔁 取り込み済みの企画との差分（旧アプリで増えた・変わったもの）</p>
                {preview.diff.length === 0 && <p>差分はありません</p>}
                {preview.diff.map((x, i) => (
                  <p key={i}>
                    {x.title}：{x.changes.join("・")}
                  </p>
                ))}
                <p className="mt-1 text-[#5F6B64]">公開の状態（したく中・受付中）としめきりはポータルのまま。ポータルで付いた希望・✓も残ります。</p>
              </div>
            )}
            <div className="flex justify-end">
              <button type="button" className={btnMain} disabled={!preview.events.some((e) => !e.exists) && !(preview.diff ?? []).length} onClick={async () => { const r = await run({ action: "importApply", data, mapping }, "取り込みました"); if (r?.preview) setPreview(r.preview as YImportPreview); }}>
                この内容で取り込む
              </button>
            </div>
          </div>
        )}
        {data !== null && (
          <div className="space-y-2 border-t border-[#EFEBE4] pt-2">
            <button type="button" className={btn} onClick={async () => { const r = await run({ action: "verify", data, mapping }); if (r?.rows) setRows(r.rows as YVerifyRow[]); }}>
              🔎 バックアップとポータルを照合する
            </button>
            {rows && (
              <div className="space-y-1">
                <p className="text-xs text-[#5F6B64]">
                  {rows.every((r) => r.found && r.checks.every((c) => c.ok)) ? "✅ すべて一致しました" : `⚠️ 一致しないところがあります（ポータルで直したところも出ます）`}
                </p>
                {rows.map((r, i) => (
                  <div key={i} className="rounded-lg border border-[#EFEBE4] px-2 py-1 text-xs">
                    <b>
                      {md(r.heldOn)} {r.title}
                    </b>{" "}
                    {!r.found ? <span className="text-[#A9443C]">ポータルにありません</span> : r.checks.map((c) => <span key={c.label} className={`mr-2 ${c.ok ? "text-[#2F5A3A]" : "font-semibold text-[#A9443C]"}`}>{c.ok ? "✓" : "✗"}{c.label}{c.detail ? `（${c.detail}）` : ""}</span>)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {d.plan.importLog.length > 0 && (
          <ul className="text-xs text-[#5F6B64]">
            {d.plan.importLog.slice(0, 5).map((l, i) => (
              <li key={i}>
                {dt(l.at)} {l.by}：{l.summary}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

// 第168便: 旧アプリの写真（yakuwari-kibou-photos-backup-….json）を、ポータルの企画に取り込む。1枚ずつ送るので大きな写真でも通る。取り込みずみは重ねない
function PhotoImport({ d, reload }: { d: YData; reload: () => Promise<void> }) {
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const say = (t: string) => setLines((l) => [...l, t]);
  const pick = (f: File | undefined) => {
    setLines([]);
    if (!f) return;
    if (!/\.json$/i.test(f.name)) return say("⚠️ JSONのファイルではありません。「yakuwari-kibou-photos-backup-….json」を選んでください");
    const fr = new FileReader();
    fr.onload = async () => {
      let photos: { id: string; 回id: string; 名前: string; 説明?: string; 貼った人?: string; 日時?: string; type: string; base64: string }[] = [];
      try {
        photos = (JSON.parse(String(fr.result).replace(/^\uFEFF/, "")) as { 写真?: typeof photos }).写真 ?? [];
      } catch {
        return say("⚠️ ファイルを読めませんでした");
      }
      if (!photos.length) return say("⚠️ 写真が入っていません");
      setBusy(true);
      for (const p of photos) {
        const ev = d.plan.events.find((e) => e.legacyId === p.回id);
        if (!ev) {
          say(`— ${p.名前}：取り込む先の企画がポータルにありません（先に企画を取り込んでください）`);
          continue;
        }
        if (ev.photos.some((x) => x.legacyId === p.id)) {
          say(`✓ ${p.名前}：取り込みずみ（${ev.title}）`);
          continue;
        }
        try {
          const bin = atob(p.base64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: p.type });
          const call = async (method: string, body: unknown) => {
            const r = await fetch("/api/yakuwari/photos", { method, headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(j.error || "送れませんでした");
            return j;
          };
          const slot = await call("POST", { eventId: ev.id, name: p.名前, mime: p.type, size: blob.size });
          const { error } = await getSupabaseBrowserClient().storage.from(slot.bucket).uploadToSignedUrl(slot.path, slot.token, blob, { contentType: slot.mime });
          if (error) throw new Error(error.message);
          await call("PUT", { eventId: ev.id, path: slot.path, name: p.名前, caption: p.説明 ?? "", by: p.貼った人 ?? "", at: p.日時 ?? "", legacyId: p.id });
          say(`✅ ${p.名前}：取り込みました（${ev.title}）`);
        } catch (e) {
          say(`⚠️ ${p.名前}：${e instanceof Error ? e.message : "送れませんでした"}`);
        }
      }
      setBusy(false);
      await reload();
    };
    fr.readAsText(f);
  };
  const total = d.plan.events.reduce((n, e) => n + e.photos.length, 0);
  return (
    <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#2F3A34]">🖼 旧アプリの写真を取り込む（いまポータルに {total}枚）</summary>
      <div className="mt-2 space-y-2 text-sm">
        <p className="text-xs text-[#5F6B64]">写真のバックアップ（yakuwari-kibou-photos-backup-….json）を選ぶと、1枚ずつポータルの企画に入ります。位置情報などは消してから保存します。取り込みずみの写真は重ねません。</p>
        <label className={`${btn} inline-flex cursor-pointer items-center ${busy ? "opacity-50" : ""}`}>
          📂 ファイルを選ぶ
          <input type="file" accept=".json,application/json" className="hidden" disabled={busy} onChange={(x) => pick(x.target.files?.[0])} />
        </label>
        {lines.length > 0 && (
          <ul className="space-y-0.5 text-xs">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
