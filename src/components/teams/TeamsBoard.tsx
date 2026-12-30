"use client";

// 第169便: 👥 チーム — チームの一覧（わたしのチームが先）→ チームの画面（取り組み・タスク／チームの声／メンバーと設定）
// admin=true：担当の画面（新しいチーム・しまう・旧アプリから取り込み）
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { isLeader, isMember, ROLE_LABEL, STATUS_LABEL, STATUSES, taskProgress, type TeamPlan, type TRole, type TStatus, type TTask, type TTeam } from "@/lib/teams";
import { btn, btnMain, chip, input, inputInline } from "@/components/kyushin/kyushin-client";

type Person = { id: string; name: string; away: string };
type Data = { plan: TeamPlan; roster: Person[]; me: string; canManage: boolean };
type Run = (b: Record<string, unknown>, ok?: string) => Promise<Record<string, unknown> | null>;

export function TeamsBoard({ admin = false }: { admin?: boolean }) {
  const [d, setD] = useState<Data | null>(null);
  const [hidden, setHidden] = useState(false);
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/api/teams", { cache: "no-store", credentials: "same-origin" })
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
  const nameOf = useMemo(() => (id: string) => (!id ? "" : id.startsWith("n:") ? id.slice(2) : d?.roster.find((p) => p.id === id)?.name ?? "（名簿外）"), [d]);
  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{msg || "読み込み中…"}</div>;
  if (admin && !d.canManage) return <div className="p-6 text-sm text-[#5F6B64]">チームの管理は、院長と任された人だけが使えます。</div>;
  const run: Run = async (body, ok) => {
    setMsg("");
    const r = await fetch("/api/teams", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as Record<string, unknown> | null;
    if (!r?.ok || !j) {
      setMsg(`⚠️ ${(j?.error as string) ?? "保存できませんでした"}`);
      return null;
    }
    if (j.plan) setD((x) => (x ? { ...x, plan: j.plan as TeamPlan } : x));
    if (ok) setMsg(`✅ ${ok}`);
    return j;
  };
  const team = d.plan.teams.find((t) => t.id === open);
  const list = d.plan.teams.filter((t) => admin || !t.archived);
  const mine = list.filter((t) => isMember(t, d.me));
  const others = list.filter((t) => !isMember(t, d.me));

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6" data-teams>
      <div className="flex flex-wrap items-center gap-2">
        {team ? (
          <button type="button" className={btn} onClick={() => setOpen("")}>
            ← チームの一覧
          </button>
        ) : null}
        <h1 className="flex-1 text-xl font-bold text-[#2F3A34]">👥 {team ? team.name : `チーム${admin ? "の管理" : ""}`}</h1>
        {!team &&
          (admin ? (
            <Link href="/teams" className={`${btn} inline-flex items-center`}>
              スタッフの画面を見る
            </Link>
          ) : (
            d.canManage && (
              <Link href="/admin/teams" className={`${btn} inline-flex items-center`}>
                ⚙ 管理
              </Link>
            )
          ))}
      </div>
      {msg && <p className={`text-sm ${msg.startsWith("⚠️") ? "text-[#A9443C]" : "text-[#2F5A3A]"}`}>{msg}</p>}
      {team ? (
        <TeamView t={team} d={d} run={run} nameOf={nameOf} />
      ) : (
        <>
          {[
            ["わたしのチーム", mine],
            ["ほかのチーム", others],
          ].map(([label, ts]) =>
            (ts as TTeam[]).length ? (
              <section key={label as string} className="space-y-2">
                <p className="text-sm font-semibold text-[#5F6B64]">{label as string}</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {(ts as TTeam[]).map((t) => {
                    const doing = t.tasks.filter((x) => !x.archived && x.status !== "done");
                    return (
                      <button key={t.id} type="button" onClick={() => setOpen(t.id)} className="min-h-[44px] rounded-xl border border-[#E3DED6] bg-white p-3 text-left hover:bg-[#F7F5F0]" style={{ borderLeft: `6px solid ${t.color}` }}>
                        <p className="font-semibold text-[#2F3A34]">
                          {t.name}
                          {t.archived && <span className="ml-1 text-xs text-[#8A938D]">（しまったチーム）</span>}
                        </p>
                        <p className="text-xs text-[#5F6B64]">
                          {t.kind === "project" ? "プロジェクト" : "常設"}・メンバー {t.members.filter((m) => !m.leftOn).length}人・進行中のタスク {doing.length}
                        </p>
                        {t.goal && <p className="mt-1 line-clamp-2 text-xs text-[#5F6B64]">🎯 {t.goal}</p>}
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null,
          )}
          {list.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">チームはまだありません</p>}
          {admin && <TeamForm run={run} onDone={(id) => setOpen(id)} />}
          {admin && <TeamsImport run={run} roster={d.roster} />}
          {admin && d.plan.importLog.length > 0 && (
            <details className="text-xs text-[#5F6B64]">
              <summary className="cursor-pointer">取り込みの記録</summary>
              {d.plan.importLog.map((l, i) => (
                <p key={i}>
                  {l.at.slice(0, 16).replace("T", " ")} {l.by}：{l.summary}
                </p>
              ))}
            </details>
          )}
        </>
      )}
    </div>
  );
}

function TeamView({ t, d, run, nameOf }: { t: TTeam; d: Data; run: Run; nameOf: (id: string) => string }) {
  const [tab, setTab] = useState<"work" | "voice" | "members">("work");
  const lead = d.canManage || isLeader(t, d.me);
  const member = lead || isMember(t, d.me);
  return (
    <div className="space-y-3">
      {(t.goal || t.vision) && (
        <section className="rounded-xl border border-[#E3DED6] bg-white p-3 text-sm" style={{ borderLeft: `6px solid ${t.color}` }}>
          {t.goal && <p>🎯 {t.goal}</p>}
          {t.vision && <p className="mt-1 text-[#5F6B64]">🌱 {t.vision}</p>}
          {(t.startsOn || t.endsOn) && (
            <p className="mt-1 text-xs text-[#8A938D]">
              {t.startsOn}〜{t.endsOn}
            </p>
          )}
        </section>
      )}
      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            ["work", "📋 取り組み・タスク"],
            ["voice", `💬 チームの声（${t.messages.filter((m) => !m.archived).length}）`],
            ["members", "👤 メンバー・設定"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={chip(tab === k)} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      {!member && <p className="text-xs text-[#8A938D]">見るだけ（このチームのメンバーになると、タスクや声を書けます）</p>}
      {tab === "work" && <WorkTab t={t} d={d} run={run} nameOf={nameOf} member={member} lead={lead} />}
      {tab === "voice" && <VoiceTab t={t} d={d} run={run} nameOf={nameOf} member={member} lead={lead} />}
      {tab === "members" && <MembersTab t={t} d={d} run={run} nameOf={nameOf} lead={lead} />}
    </div>
  );
}

function WorkTab({ t, d, run, nameOf, member, lead }: { t: TTeam; d: Data; run: Run; nameOf: (id: string) => string; member: boolean; lead: boolean }) {
  const [edit, setEdit] = useState<Partial<TTask> | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [ini, setIni] = useState<{ id?: string; title: string; description: string; status: TStatus; owner: string } | null>(null);
  const tasks = t.tasks.filter((x) => !x.archived && (showDone || x.status !== "done"));
  const groups = [...t.initiatives.filter((i) => !i.archived && (showDone || i.status !== "done")).map((i) => ({ id: i.id, i })), { id: "", i: null }];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-[44px] items-center gap-1 text-xs">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> 完了も見る
        </label>
        <span className="flex-1" />
        {lead && (
          <button type="button" className={btn} onClick={() => setIni({ title: "", description: "", status: "next", owner: d.me })}>
            ＋ 取り組み
          </button>
        )}
        {member && (
          <button type="button" className={btnMain} onClick={() => setEdit({ title: "", status: "next", assignee: d.me, steps: [], supporters: [], initiativeId: "" })}>
            ＋ タスク
          </button>
        )}
      </div>
      {ini && (
        <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-[#FCFBF8] p-3 text-sm">
          <input className={input} value={ini.title} onChange={(e) => setIni({ ...ini, title: e.target.value })} placeholder="取り組みの名前" aria-label="取り組みの名前" />
          <textarea className={input} rows={2} value={ini.description} onChange={(e) => setIni({ ...ini, description: e.target.value })} placeholder="ねらい・中身" aria-label="ねらい" />
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <button key={s} type="button" className={chip(ini.status === s)} onClick={() => setIni({ ...ini, status: s })}>
                {STATUS_LABEL[s]}
              </button>
            ))}
            <select className={inputInline} value={ini.owner} onChange={(e) => setIni({ ...ini, owner: e.target.value })} aria-label="まとめ役">
              <option value="">まとめ役なし</option>
              {d.roster.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={btn} onClick={() => setIni(null)}>
              キャンセル
            </button>
            <button type="button" className={btnMain} onClick={async () => { if (await run({ action: "initiativeSave", teamId: t.id, initiative: ini }, "保存しました")) setIni(null); }}>
              保存
            </button>
          </div>
        </div>
      )}
      {edit && <TaskForm t={t} d={d} task={edit} run={run} onClose={() => setEdit(null)} />}
      {groups.map(({ id, i }) => {
        const ts = tasks.filter((x) => x.initiativeId === id);
        if (!i && ts.length === 0) return null;
        return (
          <section key={id || "none"} className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 font-semibold text-[#2F3A34]">{i ? `📌 ${i.title}` : "取り組みに入っていないタスク"}</p>
              {i && <span className="rounded-full bg-[#EEF3EC] px-2 py-0.5 text-xs">{STATUS_LABEL[i.status]}</span>}
              {i?.owner && <span className="text-xs text-[#5F6B64]">まとめ役 {nameOf(i.owner)}</span>}
              {i && lead && (
                <button type="button" className={btn} onClick={() => setIni({ id: i.id, title: i.title, description: i.description, status: i.status, owner: i.owner })}>
                  直す
                </button>
              )}
            </div>
            {i?.description && <p className="text-xs text-[#5F6B64]">{i.description}</p>}
            {ts.length === 0 && <p className="text-xs text-[#8A938D]">タスクはまだありません</p>}
            {ts.map((x) => (
              <div key={x.id} className="rounded-lg border border-[#EFEBE4] p-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={`flex-1 ${x.status === "done" ? "text-[#8A938D] line-through" : ""}`}>{x.title}</p>
                  <span className="text-xs text-[#5F6B64]">
                    {nameOf(x.assignee) || "担当なし"}
                    {x.supporters.length ? `（サポート ${x.supporters.map(nameOf).join("・")}）` : ""}
                    {x.due ? `・${x.due.slice(5).replace("-", "/")}まで` : ""}
                  </span>
                  {member ? (
                    <select className={inputInline} value={x.status} onChange={(e) => run({ action: "taskStatus", teamId: t.id, taskId: x.id, status: e.target.value })} aria-label="状態">
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs">{STATUS_LABEL[x.status]}</span>
                  )}
                  {member && (
                    <button type="button" className={btn} onClick={() => setEdit(x)}>
                      直す
                    </button>
                  )}
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF3EC]">
                  <div className="h-full bg-[#6E8B74]" style={{ width: `${taskProgress(x)}%` }} />
                </div>
                {x.steps.length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {x.steps.map((p) => (
                      <li key={p.id}>
                        <label className="flex min-h-[32px] items-center gap-2 text-xs">
                          <input type="checkbox" checked={p.done} disabled={!member} onChange={() => run({ action: "stepToggle", teamId: t.id, taskId: x.id, stepId: p.id })} />
                          <span className={p.done ? "text-[#8A938D] line-through" : ""}>{p.title}</span>
                          {p.done && p.doneBy && <span className="text-[#8A938D]">（{nameOf(p.doneBy)}）</span>}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function TaskForm({ t, d, task, run, onClose }: { t: TTeam; d: Data; task: Partial<TTask>; run: Run; onClose: () => void }) {
  const [x, setX] = useState<Partial<TTask>>(task);
  const [step, setStep] = useState("");
  const people = d.roster;
  return (
    <div className="space-y-2 rounded-xl border border-[#CCD8CA] bg-[#F4F7F2] p-3 text-sm">
      <input className={input} value={x.title ?? ""} onChange={(e) => setX({ ...x, title: e.target.value })} placeholder="タスクの名前" aria-label="タスクの名前" />
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs">
          取り組み
          <select className={input} value={x.initiativeId ?? ""} onChange={(e) => setX({ ...x, initiativeId: e.target.value })}>
            <option value="">（入れない）</option>
            {t.initiatives.filter((i) => !i.archived).map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          担当
          <select className={input} value={x.assignee ?? ""} onChange={(e) => setX({ ...x, assignee: e.target.value })}>
            <option value="">担当なし</option>
            {x.assignee?.startsWith("n:") && <option value={x.assignee}>{x.assignee.slice(2)}（名簿外）</option>}
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.away ? "（お休み中）" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          しめきり
          <input type="date" className={input} value={x.due ?? ""} onChange={(e) => setX({ ...x, due: e.target.value })} />
        </label>
        <div className="text-xs">
          サポート
          <div className="mt-1 flex flex-wrap gap-1">
            {people.filter((p) => !p.away && p.id !== x.assignee).map((p) => {
              const on = (x.supporters ?? []).includes(p.id);
              return (
                <button key={p.id} type="button" className={chip(on)} onClick={() => setX({ ...x, supporters: on ? (x.supporters ?? []).filter((s) => s !== p.id) : [...(x.supporters ?? []), p.id] })}>
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="text-xs">
        手順（✓の数で進み具合が分かります）
        <ul className="mt-1 space-y-1">
          {(x.steps ?? []).map((p, i) => (
            <li key={p.id} className="flex items-center gap-2">
              <span className="flex-1">{p.title}</span>
              <button type="button" className={btn} onClick={() => setX({ ...x, steps: (x.steps ?? []).filter((_, j) => j !== i) })}>
                外す
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex gap-2">
          <input className={`${inputInline} min-w-0 flex-1`} value={step} onChange={(e) => setStep(e.target.value)} placeholder="手順を足す" aria-label="手順" />
          <button type="button" className={btn} disabled={!step.trim()} onClick={() => { setX({ ...x, steps: [...(x.steps ?? []), { id: "", title: step.trim(), done: false, doneAt: "", doneBy: "" }] }); setStep(""); }}>
            足す
          </button>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {x.id && (
          <button type="button" className={`${btn} mr-auto`} onClick={async () => { if (await run({ action: "taskSave", teamId: t.id, task: { ...x, archived: true } }, "しまいました（記録は残ります）")) onClose(); }}>
            しまう
          </button>
        )}
        <button type="button" className={btn} onClick={onClose}>
          キャンセル
        </button>
        <button type="button" className={btnMain} onClick={async () => { if (await run({ action: "taskSave", teamId: t.id, task: x }, "保存しました")) onClose(); }}>
          保存
        </button>
      </div>
    </div>
  );
}

function VoiceTab({ t, d, run, nameOf, member, lead }: { t: TTeam; d: Data; run: Run; nameOf: (id: string) => string; member: boolean; lead: boolean }) {
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<{ id: string; body: string } | null>(null);
  const live = t.messages.filter((m) => !m.archived);
  const roots = live.filter((m) => !m.parentId).sort((a, b) => b.at.localeCompare(a.at));
  const Msg = ({ m }: { m: TTeam["messages"][number] }) => (
    <div className="text-sm">
      <p className="text-xs text-[#8A938D]">
        {nameOf(m.author) || "（名前なし）"}・{m.at.slice(0, 16).replace("T", " ")}
      </p>
      <p className="whitespace-pre-wrap">{m.body}</p>
      <div className="mt-1 flex flex-wrap gap-2">
        <button type="button" className={chip(m.likes.includes(d.me))} disabled={!member} onClick={() => run({ action: "like", teamId: t.id, messageId: m.id })}>
          👍 {m.likes.length || ""}
        </button>
        {(m.author === d.me || lead) && (
          <button type="button" className={btn} onClick={() => run({ action: "messageArchive", teamId: t.id, messageId: m.id }, "しまいました")}>
            しまう
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div className="space-y-3">
      {member && (
        <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
          <textarea className={input} rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="チームへの連絡・気づき・ありがとう" aria-label="チームの声" />
          <div className="flex justify-end">
            <button type="button" className={btnMain} disabled={!body.trim()} onClick={async () => { if (await run({ action: "message", teamId: t.id, body })) setBody(""); }}>
              送る
            </button>
          </div>
        </div>
      )}
      {roots.length === 0 && <p className="text-sm text-[#8A938D]">まだありません</p>}
      {roots.map((m) => (
        <section key={m.id} className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3">
          <Msg m={m} />
          {live.filter((r) => r.parentId === m.id).sort((a, b) => a.at.localeCompare(b.at)).map((r) => (
            <div key={r.id} className="ml-4 border-l-2 border-[#EFEBE4] pl-3">
              <Msg m={r} />
            </div>
          ))}
          {member &&
            (reply?.id === m.id ? (
              <div className="ml-4 flex gap-2">
                <input className={`${inputInline} min-w-0 flex-1`} value={reply.body} onChange={(e) => setReply({ id: m.id, body: e.target.value })} placeholder="返信" aria-label="返信" />
                <button type="button" className={btnMain} disabled={!reply.body.trim()} onClick={async () => { if (await run({ action: "message", teamId: t.id, parentId: m.id, body: reply.body })) setReply(null); }}>
                  送る
                </button>
              </div>
            ) : (
              <button type="button" className={`${btn} ml-4`} onClick={() => setReply({ id: m.id, body: "" })}>
                返信する
              </button>
            ))}
        </section>
      ))}
    </div>
  );
}

function MembersTab({ t, d, run, nameOf, lead }: { t: TTeam; d: Data; run: Run; nameOf: (id: string) => string; lead: boolean }) {
  const cur = t.members.filter((m) => !m.leftOn);
  const [list, setList] = useState(cur.map((m) => ({ uid: m.uid, role: m.role })));
  const [add, setAdd] = useState("");
  const past = t.members.filter((m) => m.leftOn);
  return (
    <div className="space-y-3">
      <section className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
        <p className="font-semibold">メンバー</p>
        {list.map((m, i) => (
          <div key={m.uid} className="flex flex-wrap items-center gap-2">
            <span className="flex-1">{nameOf(m.uid)}</span>
            {lead ? (
              <>
                {(["leader", "member", "support"] as TRole[]).map((r) => (
                  <button key={r} type="button" className={chip(m.role === r)} onClick={() => setList(list.map((x, j) => (j === i ? { ...x, role: r } : x)))}>
                    {ROLE_LABEL[r]}
                  </button>
                ))}
                <button type="button" className={btn} onClick={() => setList(list.filter((_, j) => j !== i))}>
                  外す
                </button>
              </>
            ) : (
              <span className="text-xs text-[#5F6B64]">{ROLE_LABEL[m.role]}</span>
            )}
          </div>
        ))}
        {lead && (
          <>
            <div className="flex gap-2">
              <select className={`${inputInline} min-w-0 flex-1`} value={add} onChange={(e) => setAdd(e.target.value)} aria-label="足す人">
                <option value="">足す人を選ぶ</option>
                {d.roster.filter((p) => !list.some((m) => m.uid === p.id)).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button type="button" className={btn} disabled={!add} onClick={() => { setList([...list, { uid: add, role: "member" }]); setAdd(""); }}>
                足す
              </button>
            </div>
            <p className="text-xs text-[#8A938D]">外した人は記録に「抜けた日」が残ります（これまでの記録は消えません）。</p>
            <div className="flex justify-end">
              <button type="button" className={btnMain} onClick={() => run({ action: "members", teamId: t.id, members: list }, "メンバーを保存しました")}>
                メンバーを保存
              </button>
            </div>
          </>
        )}
        {past.length > 0 && (
          <p className="text-xs text-[#8A938D]">
            これまでのメンバー：{past.map((m) => `${nameOf(m.uid)}（〜${m.leftOn}）`).join("・")}
          </p>
        )}
      </section>
      {lead && <TeamForm t={t} run={run} />}
      {d.canManage && (
        <div className="flex justify-end">
          <button type="button" className={btn} onClick={() => run({ action: "teamArchive", teamId: t.id, archived: !t.archived }, t.archived ? "もどしました" : "しまいました（記録は残ります）")}>
            {t.archived ? "チームをもどす" : "チームをしまう"}
          </button>
        </div>
      )}
    </div>
  );
}

function TeamForm({ t, run, onDone }: { t?: TTeam; run: Run; onDone?: (id: string) => void }) {
  const [open, setOpen] = useState(!!t);
  const [x, setX] = useState({ name: t?.name ?? "", kind: t?.kind ?? "standing", goal: t?.goal ?? "", vision: t?.vision ?? "", startsOn: t?.startsOn ?? "", endsOn: t?.endsOn ?? "", color: t?.color ?? "#6E8B74" });
  if (!open)
    return (
      <button type="button" className={btnMain} onClick={() => setOpen(true)}>
        ＋ 新しいチーム
      </button>
    );
  return (
    <section className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
      <p className="font-semibold">{t ? "チームの設定" : "新しいチーム"}</p>
      <input className={input} value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} placeholder="チームの名前" aria-label="チームの名前" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip(x.kind === "standing")} onClick={() => setX({ ...x, kind: "standing" })}>
          常設
        </button>
        <button type="button" className={chip(x.kind === "project")} onClick={() => setX({ ...x, kind: "project" })}>
          プロジェクト
        </button>
        <label className="flex items-center gap-1 text-xs">
          色 <input type="color" value={x.color} onChange={(e) => setX({ ...x, color: e.target.value })} className="h-9 w-12" />
        </label>
      </div>
      <textarea className={input} rows={2} value={x.goal} onChange={(e) => setX({ ...x, goal: e.target.value })} placeholder="目標" aria-label="目標" />
      <textarea className={input} rows={2} value={x.vision} onChange={(e) => setX({ ...x, vision: e.target.value })} placeholder="めざす姿" aria-label="めざす姿" />
      <div className="flex flex-wrap gap-2 text-xs">
        <label>
          はじまり <input type="date" className={inputInline} value={x.startsOn} onChange={(e) => setX({ ...x, startsOn: e.target.value })} />
        </label>
        <label>
          おわり <input type="date" className={inputInline} value={x.endsOn} onChange={(e) => setX({ ...x, endsOn: e.target.value })} />
        </label>
      </div>
      <div className="flex justify-end gap-2">
        {!t && (
          <button type="button" className={btn} onClick={() => setOpen(false)}>
            キャンセル
          </button>
        )}
        <button type="button" className={btnMain} onClick={async () => { const r = await run({ action: "teamSave", teamId: t?.id, team: x }, "保存しました"); if (r && !t) { setOpen(false); onDone?.(String(r.teamId)); } }}>
          保存
        </button>
      </div>
    </section>
  );
}

type Preview = { teams: { legacyId: string; name: string; kind: string; members: number; initiatives: number; tasks: number; steps: number; messages: number; archived: boolean; exists: boolean }[]; unknown: { oldId: string; name: string }[] };
function TeamsImport({ run, roster }: { run: Run; roster: Person[] }) {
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
        const slim = { all_data: Object.fromEntries(Object.entries(all).filter(([k]) => k === "staff" || k === "team_boards" || k.startsWith("team_board_"))) };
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
      <summary className="cursor-pointer text-sm font-semibold">📦 旧アプリ（チームボード）から取り込む</summary>
      <div className="mt-2 space-y-2 text-sm">
        <p className="text-xs text-[#5F6B64]">旧院内アプリの全データ（院内アプリ_全データ_….json）を選ぶと、取り込む前に中身を確かめられます。取り込みずみのチームは上書きしません。</p>
        <label className={`${btn} inline-flex cursor-pointer items-center`}>
          📂 ファイルを選ぶ
          <input type="file" accept=".json,application/json" className="hidden" onChange={(x) => pick(x.target.files?.[0])} />
        </label>
        {err && <p className="text-[#A9443C]">⚠️ {err}</p>}
        {preview && (
          <div className="space-y-1 text-xs">
            {preview.teams.map((t) => (
              <p key={t.legacyId}>
                {t.name}（{t.kind === "project" ? "プロジェクト" : "常設"}{t.archived ? "・しまったチーム" : ""}）メンバー {t.members}・取り組み {t.initiatives}・タスク {t.tasks}（手順 {t.steps}）・声 {t.messages} — {t.exists ? "取り込みずみ" : "✓ 取り込む"}
              </p>
            ))}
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
