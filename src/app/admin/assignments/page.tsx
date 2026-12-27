"use client";

// 第104便→第105便: 🔑 任せること — だれに何を任せるかの入口はここ1つ。見る・任せる・外すが、この画面だけでできる。
// 人ごとのカードに、担当業務・その他の任せごと・任せた管理画面・育成の担当・見られる記録を、アイコンと「何ができるか」で並べる。
// 「＋ 任せる」→ ①種類を選ぶ（5つ）→ ②内容を選ぶ（できることの説明つき）→ 任せる。外すときは各行の「外す」。
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";
import { KIND_LABEL, KIND_ORDER, type GrantKind, type PersonGrants } from "@/lib/assignments";
import { similarItems } from "@/lib/text-normalize";

type Catalog = {
  items: { key: string; label: string; can: string }[];
  access: { id: string; icon: string; label: string; can: string }[];
  duties: { id: string; name: string }[];
};

export default function AssignmentsPage() {
  const [people, setPeople] = useState<PersonGrants[] | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [karte, setKarte] = useState<Record<string, string[]>>({});
  const [mode, setMode] = useState<"person" | "what">("person");
  const [q, setQ] = useState("");
  const [onlyWith, setOnlyWith] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/assignments", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = r && r.ok ? ((await r.json()) as { people: PersonGrants[]; catalog: Catalog; karte: Record<string, string[]> }) : null;
    setPeople(j?.people ?? []);
    setCatalog(j?.catalog ?? null);
    setKarte(j?.karte ?? {});
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const post = async (body: Record<string, unknown>, done: string) => {
    setMsg("");
    const r = await fetch("/api/admin/assignments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) {
      setMsg(`⚠️ ${j.error ?? "保存できませんでした"}`);
      return false;
    }
    setMsg(`✓ ${done}`);
    await load();
    return true;
  };

  const staffOnly = (people ?? []).filter((p) => !p.isAdmin);
  const shown = staffOnly.filter((p) => (!q || p.name.includes(q) || p.grants.some((g) => g.label.includes(q))) && (!onlyWith || p.grants.length > 0));
  const byWhat = useMemo(() => {
    const m = new Map<string, { kind: GrantKind; icon: string; label: string; names: string[] }>();
    for (const p of staffOnly)
      for (const g of p.grants) {
        const k = `${g.kind}:${g.label}`;
        if (!m.has(k)) m.set(k, { kind: g.kind, icon: g.icon, label: g.label, names: [] });
        m.get(k)!.names.push(g.kind === "duty" && g.detail ? `${p.name}（${g.detail === "主担当" ? "主" : "副"}）` : p.name);
      }
    return [...m.values()].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.label.localeCompare(b.label, "ja"));
    // staffOnly は people から作る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people]);

  return (
    <div className="max-w-5xl space-y-4" data-assignments>
      <AdminHubTabs hub="roles" />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold text-[#2F3A34]">🔑 任せること</h1>
        <div role="tablist" aria-label="見方" className="flex gap-1 rounded-lg bg-[#ECE8E1] p-1">
          {(
            [
              ["person", "人ごと"],
              ["what", "任せることごと"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`min-h-[40px] rounded-md px-3 text-sm ${mode === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-[#5F6B64]">だれに何を任せるかは、ここだけで見る・任せる・外すができます。管理者（院長・河村さん）はすべて開けるので、ここには出しません。</p>
      <div className="flex flex-wrap gap-1.5">
        {KIND_ORDER.map((k) => (
          <span key={k} className={`rounded-full px-2 py-0.5 text-[11px] ${KIND_LABEL[k].cls}`} title={KIND_LABEL[k].desc}>
            {KIND_LABEL[k].title}：{KIND_LABEL[k].desc}
          </span>
        ))}
      </div>
      {msg && <p className="rounded-lg border border-[#E3DED6] bg-white px-3 py-2 text-sm text-[#38443E]" aria-live="polite">{msg}</p>}

      {people === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : mode === "what" ? (
        byWhat.length === 0 ? (
          <p className="rounded-xl border border-[#E3DED6] bg-white p-4 text-sm text-[#5F6B64]">まだ、だれにも任せていません。「人ごと」から任せられます。</p>
        ) : (
          <ul className="divide-y divide-[#F1EEE8] rounded-xl border border-[#E3DED6] bg-white">
            {byWhat.map((w) => (
              <li key={`${w.kind}:${w.label}`} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span aria-hidden className="w-6 text-center text-lg">{w.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-[#2F3A34]">{w.label}</span>
                  <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] ${KIND_LABEL[w.kind].cls}`}>{KIND_LABEL[w.kind].title}</span>
                </span>
                <span className="text-sm text-[#38443E]">{w.names.join("・")}</span>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 名前・任せることで探す" aria-label="探す" className="min-h-[40px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm sm:w-72" />
            <label className="inline-flex min-h-[40px] items-center gap-1.5 text-sm text-[#38443E]">
              <input type="checkbox" checked={onlyWith} onChange={(e) => setOnlyWith(e.target.checked)} className="h-4 w-4 accent-[#3F5442]" />
              任せている人だけ
            </label>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {shown.map((p) => (
              <section key={p.userId} className="rounded-xl border border-[#E3DED6] bg-white p-3" data-assign-person>
                <div className="mb-1 flex items-center gap-2">
                  <span aria-hidden className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E4ECE2] text-sm font-semibold text-[#38443E]">{p.name.slice(0, 1)}</span>
                  <Link href={`/admin/staff-members/${encodeURIComponent(p.userId)}?view=roles`} className="flex-1 font-semibold text-[#2F3A34] hover:underline">
                    {p.name}
                  </Link>
                  <button type="button" onClick={() => setAdding(adding === p.userId ? null : p.userId)} className="min-h-[40px] rounded-lg bg-[#3F5442] px-3 text-sm font-semibold text-white hover:bg-[#34463A]">
                    ＋ 任せる
                  </button>
                </div>
                {p.grants.length === 0 && adding !== p.userId && <p className="py-1 text-xs text-[#8A938D]">まだ任せていることはありません</p>}
                {KIND_ORDER.map((k) => {
                  const list = p.grants.filter((g) => g.kind === k);
                  if (list.length === 0) return null;
                  return (
                    <div key={k} className="mt-2">
                      <p className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] ${KIND_LABEL[k].cls}`}>{KIND_LABEL[k].title}</p>
                      <ul className="space-y-1">
                        {list.map((g, i) => (
                          <li key={`${g.ref}-${i}`} className="flex items-start gap-2 text-sm">
                            <span aria-hidden className="w-5 shrink-0 text-center">{g.icon}</span>
                            <span className="min-w-0 flex-1">
                              <span className="text-[#2F3A34]">{g.label}</span>
                              {g.detail && <span className="block text-xs text-[#5F6B64]">{g.detail}</span>}
                            </span>
                            {g.kind === "karte" ? (
                              <button type="button" onClick={() => setAdding(p.userId)} className="min-h-[32px] shrink-0 rounded px-2 text-xs text-[#56705A] underline">
                                変える
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void post({ op: "revoke", kind: g.kind, ref: g.ref, userId: p.userId }, `${p.name}さん：「${g.label}」を${g.kind === "note" ? "済みにしました" : "外しました"}`)}
                                className="min-h-[32px] shrink-0 rounded px-2 text-xs text-[#A9443C] hover:bg-[#FBEDEC]"
                              >
                                {g.kind === "note" ? "済み" : "外す"}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {adding === p.userId && catalog && (
                  <AddPanel
                    person={p}
                    catalog={catalog}
                    staff={staffOnly.filter((s) => s.userId !== p.userId)}
                    karteIds={karte[p.userId] ?? []}
                    onClose={() => setAdding(null)}
                    onPost={async (body, done) => {
                      if (await post({ ...body, userId: p.userId }, done)) setAdding(null);
                    }}
                  />
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** ＋ 任せる：①種類 → ②内容 */
function AddPanel({
  person,
  catalog,
  staff,
  karteIds,
  onClose,
  onPost,
}: {
  person: PersonGrants;
  catalog: Catalog;
  staff: PersonGrants[];
  karteIds: string[];
  onClose: () => void;
  onPost: (body: Record<string, unknown>, done: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<GrantKind | null>(null);
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [picked, setPicked] = useState<string[]>(karteIds);
  const [find, setFind] = useState("");
  const match = (t: string) => !find.trim() || t.includes(find.trim());
  const has = (k: GrantKind, ref: string) => person.grants.some((g) => g.kind === k && g.ref === ref);
  const row = "flex w-full items-center gap-2 rounded-lg border border-[#EEEAE3] px-3 py-2 text-left text-sm hover:bg-[#FAF8F4] min-h-[44px]";

  return (
    <div className="mt-3 rounded-xl border border-[#C9D6C6] bg-[#F7F9F6] p-3" data-assign-add>
      <div className="mb-2 flex items-center gap-2">
        <p className="flex-1 text-sm font-semibold text-[#2F3A34]">{kind ? `${KIND_LABEL[kind].title}を選ぶ` : `${person.name}さんに任せること（押すだけで任せます）`}</p>
        {kind && (
          <button type="button" onClick={() => setKind(null)} className="min-h-[36px] rounded px-2 text-xs text-[#56705A] underline">
            ← 一覧に戻る
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="閉じる" className="h-9 w-9 rounded-lg text-[#5F6B64] hover:bg-[#ECE8E1]">
          ×
        </button>
      </div>

      {/* 第106便: クリックを最小に — 種類を選ばずに、すべての「任せられること」から1回押すだけで任せる */}
      {!kind && (
        <div className="space-y-2">
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="🔎 任せることを探す（例：年間計画、連絡先、面談）" aria-label="任せることを探す" className="min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm" autoFocus />
          <div className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="📝 そのつど任せること（例：年賀状の宛名の確認）" aria-label="その他の任せごと" className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm" />
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="期限" className="min-h-[44px] w-36 rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm" />
            <button type="button" disabled={!text.trim()} onClick={() => void onPost({ op: "grant", kind: "note", text, due }, `${person.name}さんに「${text.trim()}」を任せました`)} className="min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white disabled:opacity-40">
              任せる
            </button>
          </div>
          {/* 第107便: 書いた内容と似た担当業務・機能がすでにあれば、新しく作る前にそちらへ案内する */}
          {(() => {
            const sd = similarItems(text, catalog.duties, (d) => d.name);
            const si = similarItems(text, catalog.items, (i) => i.label);
            if (sd.length + si.length === 0) return null;
            return (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900" data-similar-suggest>
                <p className="font-semibold">似たものがすでにあります。こちらで任せませんか？</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {sd.map((d) => (
                    <button key={d.id} type="button" onClick={() => void onPost({ op: "grant", kind: "duty", ref: d.id, role: "main" }, `${person.name}さんを「${d.name}」の主担当にしました`)} className="min-h-[36px] rounded-full border border-amber-300 bg-white px-3">
                      🧑‍💼 {d.name}（担当業務の主担当に）
                    </button>
                  ))}
                  {si.map((i) => (
                    <button key={i.key} type="button" onClick={() => void onPost({ op: "grant", kind: "item", ref: i.key }, `${person.name}さんに「${i.label}」を任せました`)} className="min-h-[36px] rounded-full border border-amber-300 bg-white px-3">
                      {i.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          <ul className="max-h-96 space-y-1 overflow-y-auto">
            {catalog.duties.filter((d) => match(d.name)).map((d) => (
              <li key={`d-${d.id}`} className="flex items-center gap-2 rounded-lg border border-[#EEEAE3] bg-white px-3 py-1.5">
                <span aria-hidden>🧑‍💼</span>
                <span className="min-w-0 flex-1 text-sm text-[#2F3A34]">
                  {d.name} <span className={`ml-1 rounded-full px-1.5 text-[10px] ${KIND_LABEL.duty.cls}`}>担当業務</span>
                </span>
                {(["main", "sub"] as const).map((r) => (
                  <button key={r} type="button" onClick={() => void onPost({ op: "grant", kind: "duty", ref: d.id, role: r }, `${person.name}さんを「${d.name}」の${r === "main" ? "主担当" : "副担当"}にしました`)} className="min-h-[40px] rounded-lg border border-[#C9D6C6] px-2.5 text-xs text-[#3F5442] hover:bg-[#E4ECE2]">
                    {r === "main" ? "主" : "副"}
                  </button>
                ))}
              </li>
            ))}
            {catalog.access.filter((a) => match(a.label + a.can)).map((a) => (
              <li key={`a-${a.id}`}>
                <button type="button" disabled={has("access", a.id)} onClick={() => void onPost({ op: "grant", kind: "access", ref: a.id }, `${person.name}さんに「${a.label}」を任せました`)} className={`${row} bg-white disabled:opacity-40`}>
                  <span aria-hidden className="text-lg">{a.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[#2F3A34]">{a.label} <span className={`ml-1 rounded-full px-1.5 text-[10px] ${KIND_LABEL.access.cls}`}>見られる記録</span></span>
                    <span className="block text-xs text-[#5F6B64]">{a.can}</span>
                  </span>
                  <span className="shrink-0 text-xs text-[#56705A]">{has("access", a.id) ? "任せ済み" : "任せる"}</span>
                </button>
              </li>
            ))}
            {match("育成の担当 ポートフォリオ") && (
              <li>
                <button type="button" onClick={() => setKind("karte")} className={`${row} bg-white`}>
                  <span aria-hidden className="text-lg">🌱</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[#2F3A34]">育成の担当 <span className={`ml-1 rounded-full px-1.5 text-[10px] ${KIND_LABEL.karte.cls}`}>育成の担当</span></span>
                    <span className="block text-xs text-[#5F6B64]">支えるスタッフを選ぶ（ポートフォリオを見られる）</span>
                  </span>
                  <span className="shrink-0 text-xs text-[#56705A]">選ぶ →</span>
                </button>
              </li>
            )}
            {catalog.items.filter((it) => match(it.label + it.can)).map((it) => (
              <li key={`i-${it.key}`}>
                <button type="button" disabled={has("item", it.key)} onClick={() => void onPost({ op: "grant", kind: "item", ref: it.key }, `${person.name}さんに「${it.label}」を任せました`)} className={`${row} bg-white disabled:opacity-40`}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[#2F3A34]">{it.label} <span className={`ml-1 rounded-full px-1.5 text-[10px] ${KIND_LABEL.item.cls}`}>管理画面</span></span>
                    <span className="block text-xs text-[#5F6B64]">{it.can}</span>
                  </span>
                  <span className="shrink-0 text-xs text-[#56705A]">{has("item", it.key) ? "任せ済み" : "任せる"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {kind === "duty" && (
        <div className="space-y-1.5">
          {catalog.duties.length === 0 && (
            <p className="text-xs text-[#5F6B64]">
              担当業務がまだありません。<Link href="/admin/role-board" className="underline">みんなの担当・役割</Link>で業務を足すと、ここで選べます。
            </p>
          )}
          {catalog.duties.map((d) => (
            <div key={d.id} className="flex items-center gap-2 rounded-lg border border-[#EEEAE3] bg-white px-3 py-1.5">
              <span className="flex-1 text-sm text-[#2F3A34]">{d.name}</span>
              {(["main", "sub"] as const).map((r) => (
                <button key={r} type="button" onClick={() => void onPost({ op: "grant", kind: "duty", ref: d.id, role: r }, `${person.name}さんを「${d.name}」の${r === "main" ? "主担当" : "副担当"}にしました`)} className="min-h-[40px] rounded-lg border border-[#C9D6C6] px-3 text-xs text-[#3F5442] hover:bg-[#E4ECE2]">
                  {r === "main" ? "主担当に" : "副担当に"}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {kind === "note" && (
        <div className="space-y-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="例：年賀状の宛名の確認、待合室の飾りつけ" aria-label="任せること" className="min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm" />
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-[#5F6B64]">
              期限（なくてもよい）
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="ml-2 min-h-[40px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm" />
            </label>
            <button type="button" disabled={!text.trim()} onClick={() => void onPost({ op: "grant", kind: "note", text, due }, `${person.name}さんに「${text.trim()}」を任せました`)} className="ml-auto min-h-[44px] rounded-lg bg-[#3F5442] px-5 text-sm font-semibold text-white disabled:opacity-50">
              任せる
            </button>
          </div>
        </div>
      )}

      {kind === "item" && (
        <div className="max-h-80 space-y-1.5 overflow-y-auto">
          {catalog.items.map((it) => (
            <button key={it.key} type="button" disabled={has("item", it.key)} onClick={() => void onPost({ op: "grant", kind: "item", ref: it.key }, `${person.name}さんに「${it.label}」を任せました`)} className={`${row} bg-white disabled:opacity-40`}>
              <span className="min-w-0 flex-1">
                <span className="block text-[#2F3A34]">{it.label}</span>
                <span className="block text-xs text-[#5F6B64]">できること：{it.can}</span>
              </span>
              <span className="shrink-0 text-xs text-[#56705A]">{has("item", it.key) ? "任せ済み" : "任せる"}</span>
            </button>
          ))}
        </div>
      )}

      {kind === "access" && (
        <div className="space-y-1.5">
          {catalog.access.map((a) => (
            <button key={a.id} type="button" disabled={has("access", a.id)} onClick={() => void onPost({ op: "grant", kind: "access", ref: a.id }, `${person.name}さんに「${a.label}」を任せました`)} className={`${row} bg-white disabled:opacity-40`}>
              <span aria-hidden className="text-lg">{a.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[#2F3A34]">{a.label}</span>
                <span className="block text-xs text-[#5F6B64]">できること：{a.can}</span>
              </span>
              <span className="shrink-0 text-xs text-[#56705A]">{has("access", a.id) ? "任せ済み" : "任せる"}</span>
            </button>
          ))}
        </div>
      )}

      {kind === "karte" && (
        <div className="space-y-2">
          <p className="text-xs text-[#5F6B64]">{person.name}さんが成長を支える（ポートフォリオを見られる）スタッフを選びます。面談メモ・評価・履歴書・連絡先は見られません。</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {staff.map((s) => (
              <label key={s.userId} className="flex min-h-[40px] items-center gap-2 rounded-lg border border-[#EEEAE3] bg-white px-3 text-sm">
                <input type="checkbox" checked={picked.includes(s.userId)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.userId] : picked.filter((x) => x !== s.userId))} className="h-4 w-4 accent-[#3F5442]" />
                {s.name}
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={() => void onPost({ op: "set", kind: "karte", staffIds: picked }, `${person.name}さんの育成の担当を${picked.length}人にしました`)} className="min-h-[44px] rounded-lg bg-[#3F5442] px-5 text-sm font-semibold text-white">
              {picked.length}人で決める
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
