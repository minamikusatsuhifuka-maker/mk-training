"use client";

// 第155便: 休診日のカード（1日ぶん）
// 上：日付・理由・状態（受付中／確定待ち／確定ずみ）・締切・午前午後の人数・希望の集まり具合
// 中：わたし（希望 → 確定 → 記録）
// 下：出勤する人と目的・研修で不在の人・予定・立ち会い・調整役の欄
import { useState } from "react";
import { AI_INCHO_URL } from "@/lib/external-links";
import {
  CHOICES,
  PARTS,
  SCORES,
  STAGE_LABEL,
  choiceOf,
  dayLabel,
  daysUntil,
  deadlineOf,
  draftFinal,
  finalOf,
  headcount,
  jstToday,
  membersOf,
  nameOf,
  partLabel,
  scoreOf,
  stageOf,
  type Choice,
  type Final,
  type KyushinDay,
  type Part,
} from "@/lib/kyushin";
import { btn, btnMain, chip, input, inputInline, kyPost, type KyData } from "./kyushin-client";

type Props = { d: KyushinDay; data: KyData; onSaved: (p: Pick<KyData, "plan" | "todos">) => void; open?: boolean; admin?: boolean };

export function DayCard({ d, data, onSaved, open: openInit = false, admin = false }: Props) {
  const { roster, me, plan } = data;
  // 第158便: 確定・立ち会いの登録は管理画面「休診日管理」だけ（スタッフの画面には出さない）
  const isCoordinator = admin && data.isCoordinator;
  const today = jstToday();
  const members = membersOf(d, roster, plan.config);
  // 管理画面では「わたし」の欄は出さない（院長・河村も、自分の希望はスタッフの画面で）
  const isMember = !admin && members.some((m) => m.id === me);
  const st = stageOf(d, today);
  const dl = deadlineOf(d);
  const left = daysUntil(dl, today);
  const hc = headcount(d, members);
  const wished = members.filter((m) => d.wishes[m.id]).length;
  const myWish = d.wishes[me];
  const myFinal = finalOf(d, me);
  const working = Object.keys({ ...d.final, ...d.wishes }).filter((id) => finalOf(d, id)?.status === "work");
  const [open, setOpen] = useState(openInit || (isMember && st === "wish" && !myWish));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const send = async (body: Record<string, unknown>, done?: string) => {
    setBusy(true);
    setMsg("");
    const r = await kyPost({ dayId: d.id, ...body });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    onSaved({ plan: r.plan, todos: r.todos });
    if (done) setMsg(done);
  };

  return (
    <article id={`day-${d.id}`} className="scroll-mt-24 rounded-xl border border-[#E3DED6] bg-white" data-kyushin-day>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-3 text-left" aria-expanded={open}>
        <span className="text-base font-bold text-[#2F3A34]">{dayLabel(d.date)}</span>
        <span className="text-sm text-[#4F5A54]">
          {d.kind === "work" ? "🔧 協力会社の作業日" : d.reason || "休診"}
          {!d.allDay && d.start ? `（${d.start}〜${d.end} 休診）` : ""}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STAGE_LABEL[st].cls}`}>{STAGE_LABEL[st].text}</span>
        {st === "wish" && <span className={`text-xs ${left <= 2 ? "font-semibold text-[#A9443C]" : "text-[#5F6B64]"}`}>締切 {dayLabel(dl)}{left === 0 ? "（今日）" : `（あと${left}日）`}</span>}
        <span className="flex w-full flex-wrap items-center gap-2 whitespace-nowrap text-xs text-[#4F5A54] sm:ml-auto sm:w-auto">
          <span title="出勤（午前・午後）">☀️ 午前{hc.am}人・午後{hc.pm}人</span>
          {st === "wish" && (
            <span className="flex items-center gap-1" title="希望を出した人">
              <span className="inline-block h-1.5 w-14 overflow-hidden rounded-full bg-[#ECE8E1]">
                <span className="block h-full bg-[#7F9C7A]" style={{ width: `${members.length ? Math.round((wished / members.length) * 100) : 0}%` }} />
              </span>
              希望 {wished}/{members.length}
            </span>
          )}
          {isMember && (st === "wish" || myWish || d.final[me]) && <MyBadge choice={myWish?.choice} final={d.decided ? (d.final[me] ?? null) : null} />}
          <span aria-hidden="true" className="ml-auto sm:ml-0">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-[#EFEBE4] px-3 py-3">
          {d.memo && <p className="whitespace-pre-wrap rounded-lg bg-[#F7F5F1] px-3 py-2 text-sm text-[#4F5A54]">{d.memo}</p>}

          {/* わたし */}
          {isMember && st === "wish" && <WishForm key={myWish?.at ?? "new"} d={d} me={me} busy={busy} onSend={send} />}
          {isMember && d.decided && myFinal && (
            <div className={`rounded-lg px-3 py-2 text-sm ${myFinal.status === "work" ? "bg-[#EEF3EC] text-[#2F3A34]" : "bg-[#F4F0E8] text-[#5A4A2F]"}`}>
              {myFinal.status === "work" ? `✓ 出勤に決まりました（${partLabel(myFinal.part)}）` : "🌿 お休みに決まりました"}
              {myFinal.note && <span className="ml-1 text-xs">／{myFinal.note}</span>}
              {myFinal.status === "off" && myWish && myWish.choice !== "yes" && d.date >= today && (
                <label className="ml-3 inline-flex items-center gap-1 text-xs">
                  <input type="checkbox" className="h-5 w-5" checked={myWish.leaveApplied} disabled={busy} onChange={(e) => send({ action: "leave", value: e.target.checked })} />
                  freee人事労務で有給などを申請した（印だけ。申請はfreeeで）
                </label>
              )}
            </div>
          )}
          {isMember && d.decided && !myFinal && d.date >= today && <p className="text-sm text-[#5F6B64]">あなたは、この日の確定に入っていません。</p>}
          {isMember && d.decided && d.date >= today && <ChangeForm d={d} me={me} busy={busy} onSend={send} />}
          {isMember && st === "deciding" && myWish && <p className="rounded-lg bg-[#FDF3E4] px-3 py-2 text-sm text-[#5A4A2F]">締切がすぎました。担当の確定を待っています（あなたの希望：{choiceOf(myWish.choice)?.label}）。</p>}
          {!admin && d.date <= today && (myFinal?.status === "work" || d.records[me]) && <RecordForm d={d} me={me} busy={busy} onSend={send} />}
          {!admin && d.date <= today && !myFinal && !d.records[me] && d.decided && (
            <details className="text-sm">
              <summary className="min-h-[36px] cursor-pointer text-[#3F5442]">＋ 予定になかったけれど出勤した（記録を書く）</summary>
              <RecordForm d={d} me={me} busy={busy} onSend={send} />
            </details>
          )}

          {/* みんな */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#4F5A54]">出勤する人と目的（{working.length}人）</p>
            {working.length === 0 ? (
              <p className="text-sm text-[#5F6B64]">まだいません</p>
            ) : (
              <ul className="space-y-1">
                {working.map((id) => {
                  const f = finalOf(d, id);
                  const purpose = d.records[id]?.purpose || d.wishes[id]?.purpose;
                  return (
                    <li key={id} className="flex flex-wrap gap-x-2 text-sm">
                      <span className="font-semibold text-[#2F3A34]">{nameOf(id, roster)}</span>
                      <span className="text-xs text-[#5F6B64]">{partLabel(f?.part ?? "all")}</span>
                      {purpose && <span className="text-[#4F5A54]">— {purpose}</span>}
                      {d.records[id] && <span className="text-xs text-[#3F5442]">✓記録 {scoreOf(d.records[id].score)?.icon ?? ""}</span>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {d.training.length > 0 && <p className="text-xs text-[#5F6B64]">研修などで不在：{d.training.map((id) => nameOf(id, roster)).join("・")}</p>}
          {d.events.length > 0 && (
            <ul className="space-y-0.5 text-sm text-[#4F5A54]">
              {d.events.map((e, i) => (
                <li key={i}>
                  📌 {e.start ? `${e.start}${e.end ? `〜${e.end}` : ""} ` : ""}
                  {e.title}
                  {e.people.length > 0 && <span className="text-xs">（{e.people.map((p) => nameOf(p, roster)).join("・")}）</span>}
                </li>
              ))}
            </ul>
          )}
          <Jobs d={d} data={data} busy={busy} onSend={send} admin={admin} />
          {isCoordinator && <CoordinatorPanel d={d} data={data} busy={busy} onSend={send} />}

          {msg && <p className={`text-sm ${msg.startsWith("✓") ? "text-[#3F5442]" : "text-[#A9443C]"}`}>{msg}</p>}
        </div>
      )}
    </article>
  );
}

function MyBadge({ choice, final }: { choice?: Choice; final: Final | null }) {
  if (final) return <span className={`rounded-full px-2 py-0.5 font-semibold ${final.status === "work" ? "bg-[#3F5442] text-white" : "bg-[#EDE6DA] text-[#5A4A2F]"}`}>{final.status === "work" ? "わたし：出勤" : "わたし：お休み"}</span>;
  if (choice) return <span className="rounded-full bg-[#EEF3EC] px-2 py-0.5 text-[#3F5442]">わたし：{choiceOf(choice)?.icon} {choiceOf(choice)?.short}</span>;
  return <span className="rounded-full bg-[#FBEDEC] px-2 py-0.5 font-semibold text-[#A9443C]">わたし：まだ</span>;
}

type Send = (body: Record<string, unknown>, done?: string) => Promise<void>;

function WishForm({ d, me, busy, onSend }: { d: KyushinDay; me: string; busy: boolean; onSend: Send }) {
  const w = d.wishes[me];
  const [choice, setChoice] = useState<Choice | "">(w?.choice ?? "");
  const [part, setPart] = useState<Part>(w?.part ?? "all");
  const [purpose, setPurpose] = useState(w?.purpose ?? "");
  const [consult, setConsult] = useState(w?.consult ?? "");
  const [note, setNote] = useState(w?.note ?? "");
  return (
    <div className="space-y-2 rounded-lg border border-[#CCD8CA] bg-[#F7FAF6] p-3" data-wish-form>
      <p className="text-sm font-semibold text-[#2F3A34]">{w ? "あなたの希望（締切までは何度でも出しなおせます）" : "あなたの希望を出してください"}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CHOICES.map((c) => (
          <button key={c.id} type="button" onClick={() => setChoice(c.id)} className={chip(choice === c.id)}>
            {c.icon} {c.label}
          </button>
        ))}
      </div>
      {choice === "yes" && (
        <>
          <div className="flex flex-wrap gap-2">
            {PARTS.map((p) => (
              <button key={p.id} type="button" onClick={() => setPart(p.id)} className={chip(part === p.id)}>
                {p.label}
              </button>
            ))}
          </div>
          <input className={input} placeholder="出勤の目的（この日にやりたいこと。例：滅菌の手順書を写真つきで1枚にする）" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
          <a href={`${AI_INCHO_URL}?q=${encodeURIComponent("休診日に、ふだん後回しになる大切なことに取り組みます。私の仕事で、終わりの形が分かる目的の例を3つください")}`} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[#2F5D8A] underline">
            🤖 目的に迷ったら AI院長に相談
          </a>
        </>
      )}
      {choice === "consult" && <textarea className={`${input} min-h-[70px] py-2`} placeholder="相談したいこと（例：午前だけなら出られます）" value={consult} onChange={(e) => setConsult(e.target.value)} />}
      {(choice === "either" || choice === "no") && <input className={input} placeholder="担当に伝えたいこと（あれば）" value={note} onChange={(e) => setNote(e.target.value)} />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {w && (
          <button type="button" disabled={busy} onClick={() => onSend({ action: "unwish" }, "✓ 取り下げました（未回答にもどりました）")} className="mr-auto text-xs text-[#5F6B64] underline">
            出した希望を取り下げる
          </button>
        )}
        {choice === "yes" && !purpose.trim() && <span className="text-xs text-[#8A6A2F]">出勤の目的を書くと出せます</span>}
        <button type="button" disabled={busy || !choice || (choice === "yes" && !purpose.trim())} onClick={() => onSend({ action: "wish", choice, part, purpose, consult, note }, "✓ 希望を出しました")} className={btnMain}>
          {w ? "出しなおす" : "希望を出す"}
        </button>
      </div>
    </div>
  );
}

function ChangeForm({ d, me, busy, onSend }: { d: KyushinDay; me: string; busy: boolean; onSend: Send }) {
  const c = d.wishes[me]?.change;
  const [choice, setChoice] = useState<Choice>("yes");
  const [part, setPart] = useState<Part>("all");
  const [note, setNote] = useState("");
  if (c)
    return (
      <p className="rounded-lg bg-[#F7F5F1] px-3 py-2 text-sm text-[#4F5A54]">
        変更のお願い：{choiceOf(c.choice)?.label}
        {c.choice === "yes" ? `（${partLabel(c.part)}）` : ""}・{c.note || "わけなし"} →{" "}
        <b>{c.status === "open" ? "返事待ち" : c.status === "ok" ? "OKになりました" : "今回は見送り"}</b>
        {c.reply && `（${c.reply}）`}
        {c.status === "open" && (
          <button type="button" disabled={busy} onClick={() => onSend({ action: "change", cancel: true })} className="ml-2 text-xs underline">
            とりけす
          </button>
        )}
      </p>
    );
  return (
    <details className="text-sm">
      <summary className="min-h-[36px] cursor-pointer text-[#3F5442]">確定のあとに変えたいとき：変更をお願いする</summary>
      <div className="mt-2 space-y-2">
        <div className="flex flex-wrap gap-2">
          {CHOICES.filter((x) => x.id === "yes" || x.id === "no").map((x) => (
            <button key={x.id} type="button" onClick={() => setChoice(x.id)} className={chip(choice === x.id)}>
              {x.icon} {x.label}
            </button>
          ))}
          {choice === "yes" &&
            PARTS.map((p) => (
              <button key={p.id} type="button" onClick={() => setPart(p.id)} className={chip(part === p.id)}>
                {p.label}
              </button>
            ))}
        </div>
        <input className={input} placeholder="わけ（例：子どもの行事が入りました）" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex justify-end">
          <button type="button" disabled={busy || !note.trim()} onClick={() => onSend({ action: "change", choice, part, note }, "✓ 担当にお願いを出しました")} className={btnMain}>
            お願いを出す
          </button>
        </div>
      </div>
    </details>
  );
}

function RecordForm({ d, me, busy, onSend }: { d: KyushinDay; me: string; busy: boolean; onSend: Send }) {
  const r = d.records[me];
  const [edit, setEdit] = useState(!r);
  const [from, setFrom] = useState(r?.from ?? "");
  const [to, setTo] = useState(r?.to ?? "");
  const [score, setScore] = useState(r?.score ?? 0);
  const [review, setReview] = useState(r?.review ?? "");
  const [handover, setHandover] = useState(r?.handover ?? "");
  const purpose = r?.purpose || d.wishes[me]?.purpose || "";
  if (r && !edit)
    return (
      <div className="rounded-lg border border-[#CCD8CA] bg-[#F7FAF6] p-3 text-sm">
        <p className="font-semibold text-[#2F3A34]">
          ✓ 記録しました {r.from && `${r.from}〜${r.to}`} {scoreOf(r.score)?.icon} {scoreOf(r.score)?.label}
        </p>
        {purpose && <p className="text-xs text-[#5F6B64]">目的：{purpose}</p>}
        <p className="mt-1 whitespace-pre-wrap text-[#4F5A54]">{r.review}</p>
        {r.handover && <p className="mt-1 whitespace-pre-wrap text-xs text-[#5F6B64]">引継ぎ：{r.handover}</p>}
        <p className="mt-1 text-xs text-[#5F6B64]">👍 {r.likes.length}　この記録は「私のポートフォリオ」にも出ます</p>
        <button type="button" onClick={() => setEdit(true)} className={`${btn} mt-2`}>
          ✏️ 記録・評価をなおす
        </button>
      </div>
    );
  return (
    <div className="space-y-2 rounded-lg border border-[#CCD8CA] bg-[#F7FAF6] p-3" data-record-form>
      <p className="text-sm font-semibold text-[#2F3A34]">出勤の記録（1回でOK・ポートフォリオにも出ます）</p>
      {purpose && <p className="rounded bg-white px-2 py-1 text-sm text-[#4F5A54]">目的：{purpose}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {[
          ["08:30", "12:00"],
          ["08:30", "17:30"],
          ["13:00", "17:30"],
        ].map(([f, t]) => (
          <button key={f + t} type="button" onClick={() => (setFrom(f), setTo(t))} className={chip(from === f && to === t)}>
            {f}〜{t}
          </button>
        ))}
        <input type="time" className={`${inputInline}`} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="出勤の時刻" />
        〜
        <input type="time" className={`${inputInline}`} value={to} onChange={(e) => setTo(e.target.value)} aria-label="退勤の時刻" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {SCORES.map((x) => (
          <button key={x.v} type="button" onClick={() => setScore(x.v)} className={chip(score === x.v)} title={x.hint}>
            {x.icon} {x.label}
          </button>
        ))}
      </div>
      <textarea className={`${input} min-h-[80px] py-2`} placeholder="ふりかえり：やったこと・できたこと・次にやること" value={review} onChange={(e) => setReview(e.target.value)} />
      <textarea className={`${input} min-h-[56px] py-2`} placeholder="引継ぎ（あれば）：次の人に伝えたいこと →「🔁 引継ぎ」に入ります" value={handover} onChange={(e) => setHandover(e.target.value)} />
      <div className="flex justify-end gap-2">
        {r && (
          <button type="button" onClick={() => setEdit(false)} className={btn}>
            キャンセル
          </button>
        )}
        <button
          type="button"
          disabled={busy || !score || !review.trim()}
          onClick={async () => {
            await onSend({ action: "record", from, to, score, review, handover, purpose }, "✓ 記録しました。ポートフォリオにも出ます");
            setEdit(false);
          }}
          className={btnMain}
        >
          記録する
        </button>
      </div>
    </div>
  );
}

function Jobs({ d, data, busy, onSend, admin }: { d: KyushinDay; data: KyData; busy: boolean; onSend: Send; admin: boolean }) {
  const { roster, me } = data;
  const isCoordinator = admin && data.isCoordinator;
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  if (!d.jobs.length && (!isCoordinator || d.date < jstToday())) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-[#4F5A54]">🔧 立ち会い（協力会社の作業）</p>
      {d.jobs.map((j) => (
        <div key={j.id} className="rounded-lg bg-[#F7F5F1] px-3 py-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#2F3A34]">
              {j.done ? "✅ " : ""}
              {j.start && `${j.start} `}
              {j.title}
            </span>
            <span className="text-xs text-[#4F5A54]">
              当日の立ち会い：{j.leadId ? nameOf(j.leadId, roster) : <b className="text-[#A9443C]">まだ</b>}
              {j.withIds.length > 0 && `／いっしょに：${j.withIds.map((x) => nameOf(x, roster)).join("・")}`}
            </span>
            {!j.done && d.date >= jstToday() && (
              <span className="ml-auto flex gap-1">
                {(!j.leadId || j.leadId === me) && (
                  <button type="button" disabled={busy} onClick={() => onSend({ action: "jobJoin", jobId: j.id, role: "lead" })} className={chip(j.leadId === me)}>
                    {j.leadId === me ? "✓ わたしがやります" : "わたしがやります"}
                  </button>
                )}
                {j.leadId !== me && (
                  <button type="button" disabled={busy} onClick={() => onSend({ action: "jobJoin", jobId: j.id, role: "with" })} className={chip(j.withIds.includes(me))}>
                    {j.withIds.includes(me) ? "✓ いっしょに入る" : "いっしょに入る"}
                  </button>
                )}
              </span>
            )}
          </div>
          {j.afterMemo && <p className="mt-1 whitespace-pre-wrap text-xs text-[#5F6B64]">🔁 {j.afterMemo}</p>}
          {!j.done && d.date <= jstToday() && (isCoordinator || j.leadId === me || j.withIds.includes(me)) && <JobDone jobId={j.id} busy={busy} onSend={onSend} />}
        </div>
      ))}
      {isCoordinator && d.date >= jstToday() && (
        <div className="flex flex-wrap gap-2">
          <input className={`${inputInline} min-w-0 flex-1`} placeholder="立ち会いを足す（例：エアコン点検・ダスキン）" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input type="time" className={`${inputInline}`} value={start} onChange={(e) => setStart(e.target.value)} aria-label="はじまり" />
          <button type="button" disabled={busy || !title.trim()} onClick={() => onSend({ action: "jobSave", title, start }).then(() => (setTitle(""), setStart("")))} className={btn}>
            ＋ 足す
          </button>
        </div>
      )}
    </div>
  );
}

function JobDone({ jobId, busy, onSend }: { jobId: string; busy: boolean; onSend: Send }) {
  const [memo, setMemo] = useState("");
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <input className={`${inputInline} min-w-0 flex-1`} placeholder="終わったあとのメモ（時間・人数・言われたこと・鍵や書類の場所）" value={memo} onChange={(e) => setMemo(e.target.value)} />
      <button type="button" disabled={busy} onClick={() => onSend({ action: "jobDone", jobId, afterMemo: memo }, "✓ すんだにしました")} className={btn}>
        ✅ すんだ
      </button>
    </div>
  );
}

export function CoordinatorPanel({ d, data, busy, onSend }: { d: KyushinDay; data: KyData; busy: boolean; onSend: Send }) {
  const { roster, plan } = data;
  const members = membersOf(d, roster, plan.config);
  const [draft, setDraft] = useState<Record<string, Final>>(() => (d.decided ? { ...draftFinal(d, members), ...d.final } : draftFinal(d, members)));
  const changes = Object.entries(d.wishes).filter(([, w]) => w.change?.status === "open");
  const set = (id: string, f: Partial<Final>) => setDraft((x) => ({ ...x, [id]: { ...(x[id] ?? { status: "off", part: "all", note: "" }), ...f } }));
  return (
    <details className="rounded-lg border border-[#E8D9A6] bg-[#FFFBEF] px-3 py-2" open>
      <summary className="min-h-[40px] cursor-pointer text-sm font-semibold text-[#6B5420]">
        🧭 担当：{d.decided ? "確定ずみ（1人ずつ直す）" : "出勤を確定する"}
        {changes.length > 0 && ` ・変更のお願い ${changes.length}件`}
      </summary>
      {changes.map(([id, w]) => (
        <ChangeAnswer key={id} id={id} name={nameOf(id, roster)} w={w} busy={busy} onSend={onSend} />
      ))}
      <ul className="mt-2 divide-y divide-[#F0E6C8]">
        {members.map((m) => {
          const w = d.wishes[m.id];
          const f = draft[m.id] ?? { status: "off", part: "all", note: "" };
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <span className="w-24 font-semibold text-[#2F3A34]">{m.name}</span>
              <span className="min-w-0 flex-1 text-xs text-[#5F6B64]">
                {w ? `${choiceOf(w.choice)?.icon} ${choiceOf(w.choice)?.label}${w.choice === "yes" ? `（${partLabel(w.part)}）` : ""} ${w.purpose || w.consult || w.note}` : "まだ出していません"}
              </span>
              <button type="button" onClick={() => set(m.id, { status: "work" })} className={chip(f.status === "work")}>
                出勤
              </button>
              {f.status === "work" &&
                PARTS.map((p) => (
                  <button key={p.id} type="button" onClick={() => set(m.id, { part: p.id })} className={`${chip(f.part === p.id)} px-2 text-xs`}>
                    {p.label}
                  </button>
                ))}
              <button type="button" onClick={() => set(m.id, { status: "off" })} className={chip(f.status === "off")}>
                お休み
              </button>
              {d.decided && (
                <button type="button" disabled={busy} onClick={() => onSend({ action: "finalEdit", userId: m.id, status: f.status, part: f.part, note: f.note }, `✓ ${m.name}さんを直しました（本人に知らせます）`)} className={`${btn} text-xs`}>
                  この人を保存
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!d.decided ? (
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <span className="text-xs text-[#6B5420]">確定すると、一人ひとりにホームの通知で知らせます</span>
          <button type="button" disabled={busy} onClick={() => onSend({ action: "decide", final: draft }, "✓ 確定しました。本人に知らせました")} className={btnMain}>
            この内容で確定する
          </button>
        </div>
      ) : (
        <div className="flex justify-end pt-2">
          <button type="button" disabled={busy} onClick={() => confirm("確定をとりけして、希望の受付にもどしますか？") && onSend({ action: "undecide" })} className="text-xs text-[#5F6B64] underline">
            確定をとりけす
          </button>
        </div>
      )}
    </details>
  );
}

function ChangeAnswer({ id, name, w, busy, onSend }: { id: string; name: string; w: NonNullable<KyushinDay["wishes"][string]>; busy: boolean; onSend: Send }) {
  const [reply, setReply] = useState("");
  const c = w.change!;
  return (
    <div className="mt-2 rounded-lg bg-white px-3 py-2 text-sm">
      <p>
        <b>{name}</b>さん：{choiceOf(c.choice)?.label}
        {c.choice === "yes" ? `（${partLabel(c.part)}）` : ""}にしたい — {c.note}
      </p>
      <div className="mt-1 flex flex-wrap gap-2">
        <input className={`${inputInline} min-w-0 flex-1`} placeholder="ひとこと（任意）" value={reply} onChange={(e) => setReply(e.target.value)} />
        <button type="button" disabled={busy} onClick={() => onSend({ action: "changeAnswer", userId: id, ok: true, reply }, "✓ OKにしました")} className={btnMain}>
          OK
        </button>
        <button type="button" disabled={busy} onClick={() => onSend({ action: "changeAnswer", userId: id, ok: false, reply }, "✓ 見送りにしました")} className={btn}>
          今回は見送り
        </button>
      </div>
    </div>
  );
}
