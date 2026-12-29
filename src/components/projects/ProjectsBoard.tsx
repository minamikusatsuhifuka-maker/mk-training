"use client";

// 第127便: 🤝 プロジェクト — スタッフ（/projects）と外部のサポートメンバー（/partner）が同じ画面を使う
// - 見えるのは参加しているプロジェクトだけ（院長・河村はすべて）。判定はサーバー（/api/projects）
// - 権限：見る／コメント／編集（やることの追加・完了）。プロジェクトの設定と参加者は管理者だけ
// - 第128便: 外部のサポートメンバーはログインなしで登録（名前・所属・役割・メモ）し、参加者に載せる。登録・編集は院長・河村だけ
import { useCallback, useEffect, useMemo, useState } from "react";
import { AddButton, FormActions } from "@/components/ui/form-actions";
import { formatPersonName } from "@/lib/staff-sheet";
import { PROJECT_PERMS, PROJECT_STATUSES, SUPPORTER_ROLES, type ProjectPerm, type ProjectStatus, type Supporter } from "@/lib/projects";

type Member = { userId: string; kind: "staff" | "external" | "supporter"; perm: ProjectPerm; name: string; org: string };
type Task = { id: string; title: string; owner: string; due: string; done: boolean };
type Post = { id: string; userId: string; name: string; text: string; at: string };
type ProjectView = { id: string; title: string; purpose: string; status: ProjectStatus; due: string; members: Member[]; tasks: Task[]; posts: Post[]; myPerm: ProjectPerm | null; updatedAt: string };
type Person = { userId: string; name: string; kind: "staff" | "external" | "supporter"; org: string; testSeed: boolean };
type Me = { userId: string; name: string; isAdmin: boolean; external: boolean };

const card = "rounded-xl border border-[#E3DED6] bg-white p-3";
const input = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";
const permLabel = (p: ProjectPerm | null) => PROJECT_PERMS.find((x) => x.value === p)?.label ?? "";
const statusLabel = (s: ProjectStatus) => PROJECT_STATUSES.find((x) => x.value === s)?.label ?? "";
const md = (ymd: string) => (ymd ? `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}` : "");

export function ProjectsBoard({ mode }: { mode: "staff" | "partner" }) {
  const [me, setMe] = useState<Me | null>(null);
  const [projects, setProjects] = useState<ProjectView[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [supporters, setSupporters] = useState<Supporter[]>([]);
  const [openId, setOpenId] = useState("");
  const [editing, setEditing] = useState<ProjectView | "new" | null>(null);
  const [showPartners, setShowPartners] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/projects", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { me: Me; projects: ProjectView[]; people?: Person[]; supporters?: Supporter[] }) : null;
    if (!j) {
      setErr("読み込めませんでした");
      setProjects([]);
      return;
    }
    setMe(j.me);
    setProjects(j.projects);
    setPeople(j.people ?? []);
    setSupporters(j.supporters ?? []);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const post = async (body: Record<string, unknown>) => {
    setErr("");
    const r = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    if (!r.ok) {
      setErr(j?.error ?? "できませんでした");
      return false;
    }
    await load();
    return true;
  };

  const open = projects?.find((p) => p.id === openId) ?? null;

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-[#2F3A34]">🤝 プロジェクト</h1>
          <p className="mt-0.5 text-sm text-[#4F5A54]">
            {mode === "partner"
              ? "南草津皮フ科と一緒に進めているプロジェクトです。参加しているものだけが見えます。"
              : "院内の取り組みを、スタッフと外部のサポートメンバーで進めます。スタッフは参加しているものだけが見えます。"}
          </p>
        </div>
        {me?.isAdmin && mode === "staff" && (
          <>
            <button type="button" onClick={() => setShowPartners((v) => !v)} className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E]">
              🏢 サポートメンバー
            </button>
            <AddButton onClick={() => setEditing("new")}>プロジェクトを作る</AddButton>
          </>
        )}
      </div>
      {err && <p className="rounded-lg bg-[#FBEDEC] px-3 py-2 text-sm text-[#A9443C]">{err}</p>}
      {showPartners && me?.isAdmin && <SupportersPanel supporters={supporters} onPost={post} />}

      {projects === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : projects.length === 0 ? (
        <p className={`${card} text-sm text-[#5F6B64]`}>参加しているプロジェクトはまだありません。</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
          <ul className="space-y-2" aria-label="プロジェクトの一覧">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(p.id)}
                  aria-pressed={openId === p.id}
                  className={`w-full text-left ${card} min-h-[64px] ${openId === p.id ? "border-[#789480] ring-2 ring-[#789480]" : "hover:bg-[#FAF8F4]"}`}
                >
                  <span className="flex items-center gap-2">
                    <span className="flex-1 font-semibold text-[#2F3A34]">{p.title}</span>
                    <span className="rounded-full bg-[#EEF3EC] px-2 py-0.5 text-[11px] text-[#3F5442]">{statusLabel(p.status)}</span>
                  </span>
                  <span className="mt-1 block text-xs text-[#5F6B64]">
                    {p.due && `期限 ${md(p.due)}・`}やること {p.tasks.filter((t) => !t.done).length}件・参加 {p.members.length}人・あなた：{permLabel(p.myPerm)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div>
            {open ? (
              <ProjectDetail p={open} me={me} onPost={post} onEdit={me?.isAdmin && mode === "staff" ? () => setEditing(open) : undefined} />
            ) : (
              <p className={`${card} text-sm text-[#5F6B64]`}>左の一覧からプロジェクトを選んでください。</p>
            )}
          </div>
        </div>
      )}

      {editing && me?.isAdmin && (
        <ProjectEditor
          initial={editing === "new" ? null : editing}
          people={people}
          onClose={() => setEditing(null)}
          onSave={async (project) => {
            if (await post({ action: "save", project })) setEditing(null);
          }}
          onDelete={
            editing !== "new"
              ? async () => {
                  if (!window.confirm(`「${editing.title}」を消します。コメントとやることも消えます。よろしいですか？`)) return;
                  if (await post({ action: "delete", projectId: editing.id })) {
                    setEditing(null);
                    setOpenId("");
                  }
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function ProjectDetail({ p, me, onPost, onEdit }: { p: ProjectView; me: Me | null; onPost: (b: Record<string, unknown>) => Promise<boolean>; onEdit?: () => void }) {
  const [text, setText] = useState("");
  const [task, setTask] = useState({ title: "", owner: "", due: "" });
  const canComment = p.myPerm === "comment" || p.myPerm === "edit";
  const canEdit = p.myPerm === "edit";
  return (
    <section className={`${card} space-y-4`} aria-label={p.title}>
      <div className="flex flex-wrap items-start gap-2">
        <div className="mr-auto min-w-0">
          <h2 className="text-lg font-bold text-[#2F3A34]">{p.title}</h2>
          {p.purpose && <p className="mt-1 whitespace-pre-wrap text-sm text-[#38443E]">{p.purpose}</p>}
        </div>
        {onEdit && (
          <button type="button" onClick={onEdit} className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E]">
            設定・参加者
          </button>
        )}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[#2F3A34]">参加者</h3>
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {p.members.map((m) => (
            <li key={m.userId} className={`rounded-full px-2.5 py-1 text-xs ${m.kind !== "staff" ? "bg-[#EEF2F5] text-[#3A4C5B]" : "bg-[#EEF3EC] text-[#3F5442]"}`}>
              {m.kind !== "staff" ? "🏢 " : ""}
              {formatPersonName(m.name)}
              {m.org && <span className="opacity-75">（{m.org}）</span>}
              {m.kind === "supporter" ? "" : `・${permLabel(m.perm)}`}
            </li>
          ))}
          {p.members.length === 0 && <li className="text-xs text-[#5F6B64]">まだいません</li>}
        </ul>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[#2F3A34]">やること</h3>
        <ul className="mt-1 space-y-1">
          {p.tasks.map((t) => (
            <li key={t.id} className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FAF8F4] px-2">
              <input
                type="checkbox"
                checked={t.done}
                disabled={!canEdit}
                onChange={() => void onPost({ action: "task-update", projectId: p.id, task: { id: t.id, done: !t.done } })}
                aria-label={`${t.title}を完了にする`}
                className="h-5 w-5"
              />
              <span className={`flex-1 text-sm ${t.done ? "text-[#8A938D] line-through" : "text-[#2F3A34]"}`}>{t.title}</span>
              {t.owner && <span className="text-xs text-[#5F6B64]">{t.owner}</span>}
              {t.due && <span className="text-xs text-[#5F6B64]">{md(t.due)}</span>}
              {canEdit && (
                <button type="button" onClick={() => void onPost({ action: "task-delete", projectId: p.id, task: { id: t.id } })} className="min-h-[40px] px-2 text-xs text-[#A9443C]" aria-label={`${t.title}を消す`}>
                  消す
                </button>
              )}
            </li>
          ))}
          {p.tasks.length === 0 && <li className="text-xs text-[#5F6B64]">まだありません</li>}
        </ul>
        {canEdit && (
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_8rem_9rem_auto]">
            <input className={input} placeholder="やることを足す" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} aria-label="やること" />
            <input className={input} placeholder="担当" value={task.owner} onChange={(e) => setTask({ ...task, owner: e.target.value })} aria-label="担当" />
            <input type="date" className={input} value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} aria-label="期限" />
            <button
              type="button"
              onClick={async () => {
                if (await onPost({ action: "task-add", projectId: p.id, task })) setTask({ title: "", owner: "", due: "" });
              }}
              className="min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white"
            >
              足す
            </button>
          </div>
        )}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[#2F3A34]">コメント</h3>
        <ul className="mt-1 space-y-2">
          {p.posts.map((c) => (
            <li key={c.id} className={`rounded-lg px-3 py-2 text-sm ${c.userId === me?.userId ? "bg-[#EEF3EC]" : "bg-[#FAF8F4]"}`}>
              <p className="text-xs text-[#5F6B64]">
                {formatPersonName(c.name)}・{new Date(c.at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
              <p className="mt-0.5 whitespace-pre-wrap text-[#2F3A34]">{c.text}</p>
            </li>
          ))}
          {p.posts.length === 0 && <li className="text-xs text-[#5F6B64]">まだありません</li>}
        </ul>
        {canComment ? (
          <div className="mt-2 flex gap-2">
            <textarea className={`${input} min-h-[64px] py-2`} value={text} onChange={(e) => setText(e.target.value)} placeholder="コメントを書く（患者さんの情報・スタッフの個人情報は書かないでください）" aria-label="コメント" />
            <button
              type="button"
              onClick={async () => {
                if (await onPost({ action: "post", projectId: p.id, text })) setText("");
              }}
              className="min-h-[44px] shrink-0 self-end rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white"
            >
              送る
            </button>
          </div>
        ) : (
          <p className="mt-1 text-xs text-[#5F6B64]">このプロジェクトは「見る」だけです。</p>
        )}
      </div>
    </section>
  );
}

function ProjectEditor({
  initial,
  people,
  onClose,
  onSave,
  onDelete,
}: {
  initial: ProjectView | null;
  people: Person[];
  onClose: () => void;
  onSave: (p: Record<string, unknown>) => Promise<void>;
  onDelete?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [purpose, setPurpose] = useState(initial?.purpose ?? "");
  const [status, setStatus] = useState<ProjectStatus>(initial?.status ?? "active");
  const [due, setDue] = useState(initial?.due ?? "");
  const [members, setMembers] = useState<{ userId: string; perm: ProjectPerm }[]>(initial?.members.map((m) => ({ userId: m.userId, perm: m.perm })) ?? []);
  const [saving, setSaving] = useState(false);
  const [pick, setPick] = useState("");
  const sorted = useMemo(() => [...people].sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, "ja") : a.kind === "staff" ? -1 : 1)), [people]);
  const nameOf = (id: string) => people.find((x) => x.userId === id);
  return (
    <div role="dialog" aria-modal="true" aria-label="プロジェクトの設定" className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[#FAF8F4] p-4 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#2F3A34]">{initial ? "プロジェクトの設定" : "＋ プロジェクトを作る"}</h2>
        <div className="mt-3 space-y-3 text-sm">
          <label className="block">
            <span className="text-[#38443E]">名前（必須）</span>
            <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例：美容棟の開設準備" />
          </label>
          <label className="block">
            <span className="text-[#38443E]">目的・内容</span>
            <textarea className={`${input} min-h-[80px] py-2`} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[#38443E]">状態</span>
              <select className={input} value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[#38443E]">期限</span>
              <input type="date" className={input} value={due} onChange={(e) => setDue(e.target.value)} />
            </label>
          </div>
          <div>
            <p className="text-[#38443E]">参加者と権限</p>
            <p className="text-xs text-[#5F6B64]">🏢 はサポートメンバー（ログインなし）。名前・所属・役割を参加者として載せるだけで、ポータルは開けません。権限（見る・コメント・編集）はスタッフに付けます。</p>
            <ul className="mt-2 space-y-1.5">
              {members.map((m) => {
                const p = nameOf(m.userId);
                return (
                  <li key={m.userId} className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-2 py-1.5">
                    <span className="flex-1 text-sm">
                      {p && p.kind !== "staff" ? "🏢 " : ""}
                      {p ? formatPersonName(p.name) : "（止めたアカウント）"}
                      {p?.org && <span className="text-xs text-[#5F6B64]">（{p.org}）</span>}
                    </span>
                    {p?.kind === "supporter" ? (
                      <span className="text-xs text-[#5F6B64]">サポート（ログインなし）</span>
                    ) : (
                    <select
                      className="min-h-[40px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm"
                      value={m.perm}
                      onChange={(e) => setMembers(members.map((x) => (x.userId === m.userId ? { ...x, perm: e.target.value as ProjectPerm } : x)))}
                      aria-label="権限"
                    >
                      {PROJECT_PERMS.map((x) => (
                        <option key={x.value} value={x.value}>{x.label}（{x.desc}）</option>
                      ))}
                    </select>
                    )}
                    <button type="button" onClick={() => setMembers(members.filter((x) => x.userId !== m.userId))} className="min-h-[40px] px-2 text-xs text-[#A9443C]">
                      外す
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex gap-2">
              <select className={input} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="参加者を選ぶ">
                <option value="">参加者を選ぶ</option>
                {sorted
                  .filter((x) => !members.some((m) => m.userId === x.userId))
                  .map((x) => (
                    <option key={x.userId} value={x.userId}>
                      {x.kind !== "staff" ? "🏢 " : ""}
                      {formatPersonName(x.name)}
                      {x.org ? `（${x.org}）` : ""}
                      {x.testSeed ? "（🧪 検証用）" : ""}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!pick) return;
                  const kind = nameOf(pick)?.kind;
                  setMembers([...members, { userId: pick, perm: kind === "staff" ? "edit" : "view" }]);
                  setPick("");
                }}
                className="min-h-[44px] shrink-0 rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm"
              >
                足す
              </button>
            </div>
          </div>
        </div>
        <FormActions
          saving={saving}
          onCancel={onClose}
          onDelete={onDelete}
          onSave={async () => {
            setSaving(true);
            await onSave({ id: initial?.id, title, purpose, status, due, members });
            setSaving(false);
          }}
        />
      </div>
    </div>
  );
}

function SupportersPanel({ supporters, onPost }: { supporters: Supporter[]; onPost: (b: Record<string, unknown>) => Promise<boolean> }) {
  const empty = { id: "", name: "", org: "", role: "コンサルタント", memo: "" };
  const [f, setF] = useState(empty);
  return (
    <section className={`${card} space-y-3`} aria-label="サポートメンバー">
      <div>
        <h2 className="font-bold text-[#2F3A34]">🏢 サポートメンバー（院長・河村だけ）</h2>
        <p className="text-xs text-[#5F6B64]">
          コンサルタント・事務長代行・税理士・社会保険労務士など、院外で協力してくださる方。ログインアカウントは作りません。登録すると、プロジェクトの「設定・参加者」で参加者に載せられます。
        </p>
      </div>
      <ul className="space-y-1.5">
        {supporters.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-[#FAF8F4] px-2 py-1.5 text-sm">
            <span className="flex-1">
              🏢 {formatPersonName(x.name)}
              {(x.org || x.role) && <span className="text-xs text-[#5F6B64]">（{[x.org, x.role].filter(Boolean).join("・")}）</span>}
              {x.memo && <span className="ml-1 block text-xs text-[#5F6B64]">{x.memo}</span>}
            </span>
            <button type="button" onClick={() => setF({ id: x.id, name: x.name, org: x.org, role: x.role || "その他", memo: x.memo })} className="min-h-[40px] rounded-md border border-[#DDD6CB] bg-white px-2 text-xs">
              直す
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`${x.name} さんをサポートメンバーの一覧から消します。よろしいですか？`)) void onPost({ action: "supporter-delete", supporterId: x.id });
              }}
              className="min-h-[40px] rounded-md px-2 text-xs text-[#A9443C]"
            >
              消す
            </button>
          </li>
        ))}
        {supporters.length === 0 && <li className="text-xs text-[#5F6B64]">まだいません</li>}
      </ul>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_10rem]">
        <input className={input} placeholder="名前（例：都筑）" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="名前" />
        <input className={input} placeholder="所属（例：クレドメディカル）" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} aria-label="所属" />
        <select className={input} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} aria-label="役割">
          {SUPPORTER_ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>
      <input className={input} placeholder="メモ（院長・河村だけが見ます。連絡方法など）" value={f.memo} onChange={(e) => setF({ ...f, memo: e.target.value })} aria-label="メモ" />
      <FormActions
        saveLabel={f.id ? "直す" : "登録する"}
        onCancel={f.id ? () => setF(empty) : undefined}
        onSave={async () => {
          if (await onPost({ action: "supporter-save", supporter: f })) setF(empty);
        }}
      />
    </section>
  );
}
