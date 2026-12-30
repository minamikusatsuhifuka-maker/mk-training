"use client";

// 第155便: ⚙️ 調整・管理（調整役と担当）
// ① Googleカレンダーの休診予定を「休診日にする」1回で入れる ② カレンダーにない日を手で足す・直す
// ③ 調整役を決める・勤務曜日（担当） ④ 今のアプリのバックアップを取り込み、前後の数を照らし合わせる（担当）
import { useState } from "react";
import type { ImportPreview } from "@/lib/kyushin-import";
import { dayLabel, daysUntil, jstToday, membersOf, type KyushinDay, type KyushinPlan, type Todo } from "@/lib/kyushin";
import { btn, btnMain, chip, input, inputInline, kyPost, type KyData } from "./kyushin-client";

type Saved = (p: { plan: KyushinPlan; todos: Todo[] }) => void;
type Cand = { id: string; date: string; title: string; allDay: boolean; start: string; end: string };

export function KyushinAdmin({ data, onSaved }: { data: KyData; onSaved: Saved }) {
  const [msg, setMsg] = useState("");
  const run = async (body: Record<string, unknown>, done?: string) => {
    setMsg("");
    const r = await kyPost(body);
    if (!r.ok) {
      setMsg(r.error);
      return false;
    }
    onSaved({ plan: r.plan, todos: r.todos });
    if (done) setMsg(done);
    return true;
  };
  return (
    <section className="space-y-4">
      {msg && <p className={`rounded-lg px-3 py-2 text-sm ${msg.startsWith("✓") ? "bg-[#EEF3EC] text-[#3F5442]" : "bg-[#FBEDEC] text-[#A9443C]"}`}>{msg}</p>}
      <Progress data={data} />
      <GoogleCandidates run={run} />
      <DaysEditor data={data} run={run} />
      {data.canManage && <Settings data={data} run={run} />}
      {data.canManage && <ImportBox data={data} onSaved={onSaved} />}
    </section>
  );
}

/** 一目で：これからの休診日ごとの、希望・確定・記録の進み具合 */
function Progress({ data }: { data: KyData }) {
  const today = jstToday();
  const rows = data.plan.days.filter((d) => daysUntil(d.date, today) >= -21);
  if (!rows.length) return null;
  return (
    <div className="overflow-x-auto rounded-xl border border-[#E3DED6] bg-white">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="bg-[#F7F5F1] text-xs text-[#5F6B64]">
          <tr>
            <th className="px-3 py-2 text-left">休診日</th>
            <th className="px-2 text-left">締切</th>
            <th className="px-2 text-left">希望</th>
            <th className="px-2 text-left">確定</th>
            <th className="px-2 text-left">記録</th>
            <th className="px-2 text-left">立ち会い</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const m = membersOf(d, data.roster, data.plan.config);
            const wished = m.filter((x) => d.wishes[x.id]).length;
            const work = Object.entries(d.final).filter(([, f]) => f.status === "work").map(([id]) => id);
            const rec = work.filter((id) => d.records[id]).length;
            const jobsOpen = d.jobs.filter((j) => !j.leadId).length;
            return (
              <tr key={d.id} className="border-t border-[#EFEBE4]">
                <td className="px-3 py-2 font-semibold text-[#2F3A34]">{dayLabel(d.date)}</td>
                <td className="px-2 text-[#4F5A54]">{d.deadline ? dayLabel(d.deadline) : "7日前"}</td>
                <td className={`px-2 ${wished < m.length && !d.decided ? "font-semibold text-[#A9443C]" : "text-[#4F5A54]"}`}>{wished}/{m.length}</td>
                <td className="px-2">{d.decided ? "✓" : <span className="text-[#8A5A1F]">まだ</span>}</td>
                <td className="px-2 text-[#4F5A54]">{d.date <= today ? `${rec}/${work.length}` : "—"}</td>
                <td className={`px-2 ${jobsOpen ? "font-semibold text-[#A9443C]" : "text-[#4F5A54]"}`}>{d.jobs.length ? `${d.jobs.length - jobsOpen}/${d.jobs.length}` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function GoogleCandidates({ run }: { run: (b: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const [list, setList] = useState<Cand[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/kyushin?gcal=1", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { candidates?: Cand[]; error?: string } | null;
    setBusy(false);
    setList(j?.candidates ?? []);
    if (j?.error) setErr(j.error);
  };
  return (
    <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold text-[#2F3A34]">📅 Googleカレンダーの休診予定から入れる</h2>
        <button type="button" disabled={busy} onClick={load} className={btn}>
          {list ? "読みなおす" : "カレンダーを見る"}
        </button>
      </div>
      <p className="text-xs text-[#5F6B64]">院内カレンダーの予定のうち、題名に「休診」が入っているものを出します。「休診日にする」を1回押すだけで入ります。</p>
      {err && <p className="text-xs text-[#A9443C]">{err}</p>}
      {list && list.length === 0 && !err && <p className="text-sm text-[#5F6B64]">新しい休診予定はありません。</p>}
      {list?.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center gap-2 border-t border-[#EFEBE4] py-2 text-sm">
          <span className="font-semibold text-[#2F3A34]">{dayLabel(c.date)}</span>
          <span className="text-[#4F5A54]">{c.allDay ? "終日" : `${c.start}〜${c.end}`} {c.title}</span>
          <span className="ml-auto flex gap-2">
            <button type="button" onClick={async () => (await run({ action: "gcalAdd", date: c.date, allDay: c.allDay, start: c.start, end: c.end, gcalId: c.id }, `✓ ${dayLabel(c.date)}を休診日にしました`)) && setList((x) => x?.filter((y) => y.id !== c.id) ?? null)} className={btnMain}>
              休診日にする
            </button>
            <button type="button" onClick={async () => (await run({ action: "gcalDismiss", gcalId: c.id })) && setList((x) => x?.filter((y) => y.id !== c.id) ?? null)} className={btn}>
              休診日ではない
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}

function DaysEditor({ data, run }: { data: KyData; run: (b: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const today = jstToday();
  const [edit, setEdit] = useState<Partial<KyushinDay> | null>(null);
  const upcoming = data.plan.days.filter((d) => d.date >= today);
  return (
    <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold text-[#2F3A34]">🗓️ 休診日の一覧（手で足す・直す）</h2>
        <button type="button" onClick={() => setEdit({ date: "", reason: "研修のため", allDay: true, kind: "closed" })} className={btn}>
          ＋ カレンダーにない日を足す
        </button>
      </div>
      {upcoming.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-2 border-t border-[#EFEBE4] py-2 text-sm">
          <span className="font-semibold text-[#2F3A34]">{dayLabel(d.date)}</span>
          <span className="text-[#4F5A54]">
            {d.kind === "work" ? "🔧 協力会社の作業日" : d.reason}・締切 {d.deadline ? dayLabel(d.deadline) : "7日前"}
          </span>
          <button type="button" onClick={() => setEdit(d)} className={`${btn} ml-auto`}>
            直す
          </button>
        </div>
      ))}
      {edit && <DayForm init={edit} data={data} onClose={() => setEdit(null)} run={run} />}
    </div>
  );
}

function DayForm({ init, data, onClose, run }: { init: Partial<KyushinDay>; data: KyData; onClose: () => void; run: (b: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const [f, setF] = useState<Partial<KyushinDay>>({ ...init });
  const set = (p: Partial<KyushinDay>) => setF((x) => ({ ...x, ...p }));
  const training = f.training ?? [];
  return (
    <div className="space-y-2 rounded-lg border border-[#CCD8CA] bg-[#F7FAF6] p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs text-[#4F5A54]">
          日付
          <input type="date" className={input} value={f.date ?? ""} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label className="text-xs text-[#4F5A54]">
          希望の締切（空なら7日前）
          <input type="date" className={input} value={f.deadline ?? ""} onChange={(e) => set({ deadline: e.target.value })} />
        </label>
        <label className="text-xs text-[#4F5A54]">
          理由
          <input className={input} value={f.reason ?? ""} onChange={(e) => set({ reason: e.target.value })} placeholder="研修のため" />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => set({ kind: "closed" })} className={chip(f.kind !== "work")}>
          休診日
        </button>
        <button type="button" onClick={() => set({ kind: "work" })} className={chip(f.kind === "work")}>
          🔧 協力会社の作業日（定休日など）
        </button>
        <button type="button" onClick={() => set({ allDay: !(f.allDay ?? true) })} className={chip(f.allDay === false)}>
          時間だけの休診
        </button>
        {f.allDay === false && (
          <>
            <input type="time" className={`${inputInline}`} value={f.start ?? ""} onChange={(e) => set({ start: e.target.value })} aria-label="休診のはじまり" />
            <input type="time" className={`${inputInline}`} value={f.end ?? ""} onChange={(e) => set({ end: e.target.value })} aria-label="休診のおわり" />
          </>
        )}
      </div>
      <div>
        <p className="text-xs text-[#4F5A54]">研修などで不在の人（その日のメンバーから外れます）</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {data.roster.map((p) => (
            <button key={p.id} type="button" onClick={() => set({ training: training.includes(p.id) ? training.filter((x) => x !== p.id) : [...training, p.id] })} className={`${chip(training.includes(p.id))} text-xs`}>
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <textarea className={`${input} min-h-[60px] py-2`} placeholder="メモ（みんなに見えます）" value={f.memo ?? ""} onChange={(e) => set({ memo: e.target.value })} />
      <div className="flex flex-wrap justify-end gap-2">
        {f.id && (
          <button type="button" onClick={async () => confirm("この休診日を消しますか？（希望・記録がある日は消せません）") && (await run({ action: "dayDelete", dayId: f.id }, "✓ 消しました")) && onClose()} className="mr-auto min-h-[44px] rounded-lg px-3 text-sm text-[#A9443C]">
            削除
          </button>
        )}
        <button type="button" onClick={onClose} className={btn}>
          キャンセル
        </button>
        <button type="button" disabled={!f.date} onClick={async () => (await run({ action: "daySave", day: f }, "✓ 保存しました")) && onClose()} className={btnMain}>
          保存
        </button>
      </div>
    </div>
  );
}

function Settings({ data, run }: { data: KyData; run: (b: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const [coord, setCoord] = useState<string[]>(data.plan.config.coordinatorIds);
  const [wd, setWd] = useState<Record<string, number[]>>(data.plan.config.workdays);
  const [excluded, setExcluded] = useState<string[]>(data.plan.config.excluded);
  return (
    <div className="space-y-3 rounded-xl border border-[#E3DED6] bg-white p-3">
      <h2 className="text-sm font-semibold text-[#2F3A34]">👥 調整役・メンバー（担当）</h2>
      <div>
        <p className="text-xs text-[#4F5A54]">調整役（出勤を確かめて確定する人。ホームの「今日やること」に確定の知らせが出ます）</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {data.roster.map((p) => (
            <button key={p.id} type="button" onClick={() => setCoord((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id]))} className={`${chip(coord.includes(p.id))} text-xs`}>
              {coord.includes(p.id) ? "✓ " : ""}
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <p className="text-xs text-[#4F5A54]">メンバーはポータルの名簿と同じです（人を足す・在籍・産休育休は名簿で）。ここでは勤務曜日だけ決めます（選ばなければ毎日）。</p>
        <table className="mt-1 w-full min-w-[520px] text-sm">
          <tbody>
            {data.roster.map((p) => (
              <tr key={p.id} className="border-t border-[#EFEBE4]">
                <td className="py-1 pr-2 font-semibold text-[#2F3A34]">
                  {p.name}
                  {p.away && <span className="ml-1 text-xs font-normal text-[#8A5A1F]">{p.away}</span>}
                </td>
                <td className="py-1">
                  <div className="flex gap-1">
                    {"日月火水木金土".split("").map((c, i) => {
                      const on = (wd[p.id] ?? []).includes(i);
                      return (
                        <button key={c} type="button" onClick={() => setWd((x) => ({ ...x, [p.id]: on ? (x[p.id] ?? []).filter((n) => n !== i) : [...(x[p.id] ?? []), i] }))} className={`h-9 w-9 rounded-md border text-xs ${on ? "border-[#3F5442] bg-[#3F5442] text-white" : "border-[#DDD6CB] bg-white text-[#5F6B64]"}`}>
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </td>
                <td className="py-1 pl-2">
                  <label className="flex items-center gap-1 text-xs text-[#5F6B64]">
                    <input type="checkbox" className="h-5 w-5" checked={excluded.includes(p.id)} onChange={(e) => setExcluded((x) => (e.target.checked ? [...x, p.id] : x.filter((y) => y !== p.id)))} />
                    対象外
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={() => run({ action: "config", config: { coordinatorIds: coord, workdays: wd, excluded } }, "✓ 保存しました")} className={btnMain}>
          保存
        </button>
      </div>
    </div>
  );
}

/** 今のアプリのバックアップを取り込む：① ファイルを選ぶ → ② 人の照らし合わせと数の見比べ → ③ 取り込む（何度やっても重ならない） */
function ImportBox({ data, onSaved }: { data: KyData; onSaved: Saved }) {
  const [file, setFile] = useState<unknown>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  // 第157便: ファイルは FileReader で読む（古いブラウザ・Windows でも読める）。先頭のBOMを外す。
  // 1つずつでも、2つまとめてでも選べる。読めなかったときは、どのファイルが・なぜ読めないかを出す
  const [loaded, setLoaded] = useState<{ backup?: { name: string; data: unknown; days: number }; names?: { name: string; data: unknown; people: number } }>({});
  const readOne = (f: File) =>
    new Promise<{ ok: true; data: unknown } | { ok: false; why: string }>((resolve) => {
      const fr = new FileReader();
      fr.onerror = () => resolve({ ok: false, why: "ファイルを開けませんでした（クラウドにだけあるファイル・開いたままのファイルは、いったんパソコンに保存してから選んでください）" });
      fr.onload = () => {
        const text = String(fr.result ?? "").replace(/^\uFEFF/, "").trim();
        if (!text) return resolve({ ok: false, why: "中身が空でした" });
        try {
          resolve({ ok: true, data: JSON.parse(text) });
        } catch (e) {
          resolve({ ok: false, why: `JSONとして読めませんでした（${e instanceof Error ? e.message.slice(0, 80) : "形がちがいます"}）` });
        }
      };
      fr.readAsText(f, "utf-8");
    });
  const pick = async (list: FileList | null) => {
    setPreview(null);
    setMsg("");
    const fs = Array.from(list ?? []);
    if (!fs.length) return;
    const next = { ...loaded };
    const errs: string[] = [];
    for (const f of fs) {
      const r = await readOne(f);
      if (!r.ok) {
        errs.push(`「${f.name}」：${r.why}`);
        continue;
      }
      const o = (r.data && typeof r.data === "object" ? r.data : {}) as Record<string, unknown>;
      if (Array.isArray(o.kyu_days) || (o.backup && typeof o.backup === "object")) next.backup = { name: f.name, data: r.data, days: Array.isArray(o.kyu_days) ? o.kyu_days.length : 0 };
      else if (o.kind === "kyushin-names" || Array.isArray(o.staff)) next.names = { name: f.name, data: r.data, people: Array.isArray(o.staff) ? o.staff.length : 0 };
      else errs.push(`「${f.name}」：休診日アプリのバックアップでも、名前の対応ファイルでもないようです`);
    }
    setLoaded(next);
    if (errs.length) setMsg(errs.join("／"));
    const files = [next.backup?.data, next.names?.data].filter(Boolean);
    setFileName([next.backup?.name, next.names?.name].filter(Boolean).join("・"));
    if (next.backup && next.names) {
      setFile(files);
      await check(files, {});
    }
  };
  const check = async (f: unknown, m: Record<string, string>) => {
    setBusy(true);
    const r = await fetch("/api/kyushin", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "importPreview", file: f, mapping: m }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { preview?: ImportPreview; error?: string } | null;
    setBusy(false);
    if (!r?.ok || !j?.preview) return setMsg(j?.error ?? "読めませんでした");
    setPreview(j.preview);
  };
  const apply = async () => {
    setBusy(true);
    const r = await kyPost({ action: "importApply", file, mapping });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    onSaved({ plan: r.plan, todos: r.todos });
    setPreview((r.preview as ImportPreview) ?? preview);
    setMsg("✓ 取り込みました。下の数が今のアプリと同じか確かめてください");
  };
  const unmatched = preview?.people.filter((p) => !p.matchedName) ?? [];
  return (
    <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
      <h2 className="text-sm font-semibold text-[#2F3A34]">📦 今の休診日アプリから取り込む（担当）</h2>
      <p className="text-xs text-[#5F6B64]">
        ダウンロードフォルダの <b>kyushin-kinmu-（日付）.json</b>（今のアプリのバックアップ）と <b>kyushin-names-20261230.json</b>（名前の対応）の2つを、いっしょに選んでください（Ctrlを押しながら2つ目を押す）。取り込む前に中身と数を見比べられます。何度取り込んでも重なりません。今のアプリのデータは変わりません。
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className={`${btn} inline-flex cursor-pointer items-center`}>
          📂 ファイルを選ぶ（1つずつでも、2つまとめてでも）
          <input type="file" multiple accept=".json,application/json" onChange={(e) => (pick(e.target.files), (e.target.value = ""))} className="sr-only" />
        </label>
        {(loaded.backup || loaded.names) && (
          <button type="button" onClick={() => (setLoaded({}), setPreview(null), setFile(null), setFileName(""), setMsg(""))} className="text-xs text-[#5F6B64] underline">
            選びなおす
          </button>
        )}
      </div>
      <ul className="space-y-1 text-sm">
        <li className={loaded.backup ? "text-[#3F5442]" : "text-[#5F6B64]"}>{loaded.backup ? `✓ ① バックアップ：${loaded.backup.name}（休診日 ${loaded.backup.days}件）` : "① バックアップ（kyushin-kinmu-…json）：まだ"}</li>
        <li className={loaded.names ? "text-[#3F5442]" : "text-[#5F6B64]"}>{loaded.names ? `✓ ② 名前の対応：${loaded.names.name}（${loaded.names.people}人）` : "② 名前の対応（kyushin-names-…json）：まだ"}</li>
      </ul>
      {fileName && busy && <p className="text-xs text-[#5F6B64]">見比べています…</p>}
      {msg && <p className={`text-sm ${msg.startsWith("✓") ? "text-[#3F5442]" : "text-[#A9443C]"}`}>{msg}</p>}
      {preview && (
        <div className="space-y-3">
          <p className="text-xs text-[#5F6B64]">書き出した日時：{preview.exportedAt || "不明"}</p>
          <div>
            <p className="text-xs font-semibold text-[#4F5A54]">人の照らし合わせ（名前でポータルの名簿と合わせました）</p>
            <ul className="mt-1 grid gap-1 sm:grid-cols-2">
              {preview.people.map((p) => (
                <li key={p.legacyId} className="flex items-center gap-2 text-sm">
                  <span className="w-28 text-[#2F3A34]">{p.name}</span>
                  {p.matchedName ? (
                    <span className="text-[#3F5442]">→ ✓ {p.matchedName}</span>
                  ) : (
                    <select className={`${inputInline}`} value={mapping[p.legacyId] ?? ""} onChange={(e) => setMapping((x) => ({ ...x, [p.legacyId]: e.target.value }))} aria-label={`${p.name}さんに合う人`}>
                      <option value="">名前のまま残す</option>
                      {data.roster.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                </li>
              ))}
            </ul>
            {unmatched.length > 0 && (
              <button type="button" disabled={busy} onClick={() => check(file, mapping)} className={`${btn} mt-1`}>
                選んだ人で見比べなおす
              </button>
            )}
          </div>
          <table className="w-full max-w-md text-sm">
            <thead className="text-xs text-[#5F6B64]">
              <tr>
                <th className="text-left">項目</th>
                <th className="text-right">今のアプリ</th>
                <th className="text-right">ポータル</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {Object.keys(preview.before).map((k) => {
                const same = preview.before[k] === preview.after[k];
                return (
                  <tr key={k} className="border-t border-[#EFEBE4]">
                    <td>{k}</td>
                    <td className="text-right">{preview.before[k]}</td>
                    <td className="text-right">{preview.after[k] ?? 0}</td>
                    <td className="pl-2">{same ? "✓" : <span className="text-[#A9443C]">ちがう</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <details>
            <summary className="cursor-pointer text-xs text-[#5F6B64]">日ごとの見比べ</summary>
            <table className="mt-1 w-full max-w-lg text-xs">
              <tbody>
                {preview.perDay.map((p) => (
                  <tr key={p.date} className="border-t border-[#EFEBE4]">
                    <td className="py-1">{dayLabel(p.date)}</td>
                    <td>希望 {p.wishesBefore}→{p.wishesAfter}</td>
                    <td>記録 {p.recordsBefore}→{p.recordsAfter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <div className="flex justify-end">
            <button type="button" disabled={busy} onClick={apply} className={btnMain}>
              この内容で取り込む
            </button>
          </div>
        </div>
      )}
      {data.plan.importLog.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs text-[#5F6B64]">取り込みの記録（{data.plan.importLog.length}）</summary>
          <ul className="mt-1 space-y-1 text-xs text-[#5F6B64]">
            {[...data.plan.importLog].reverse().map((l, i) => (
              <li key={i}>
                {l.at.slice(0, 16).replace("T", " ")} {l.by}：{l.summary}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
