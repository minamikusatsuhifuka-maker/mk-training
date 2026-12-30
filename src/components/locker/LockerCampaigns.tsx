"use client";

// 第175便: 🔐 場所の移動の募集・希望・抽選（玉突き）・反映
//   スタッフ：受付中の募集に、置き場ごとに第3希望までマスを押して出す。結果は「わたしの結果」
//   担当（admin）：募集を作る（希望を出せるマス・しめきり・玉突き）→ 希望の一覧・代わりに出す → 抽選 → 結果を確かめて反映（やり直し・とりやめも）
import { useState } from "react";
import { cellName, type LockerCampaign, type LockerPlace, type LockerPlan } from "@/lib/locker";
import { btn, btnMain, chip, input, inputInline } from "@/components/kyushin/kyushin-client";

type Person = { id: string; name: string; away: string };
type Run = (b: Record<string, unknown>, ok?: string) => Promise<unknown>;
const STATUS: Record<string, string> = { open: "受付中", drawn: "抽選ずみ・反映まち", applied: "反映ずみ", cancelled: "とりやめ" };
const jst = (iso: string) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return iso;
  const j = new Date(d.getTime() + 9 * 3600 * 1000).toISOString();
  return `${Number(j.slice(5, 7))}/${Number(j.slice(8, 10))} ${j.slice(11, 16)}`;
};

export function LockerCampaigns({ plan, me, roster, admin, run }: { plan: LockerPlan; me: string; roster: Person[]; admin: boolean; run: Run }) {
  const nameOf = (id: string) => (id.startsWith("n:") ? id.slice(2) : roster.find((p) => p.id === id)?.name ?? "（名簿外）");
  const cellOf = (placeId: string, cellId: string) => {
    const p = plan.places.find((x) => x.id === placeId);
    const c = p?.cells.find((x) => x.id === cellId);
    return p && c ? cellName(p, c) : cellId ? "（もうないマス）" : "なし";
  };
  const own = plan.campaigns.filter((c) => !c.legacyId);
  const live = own.filter((c) => c.status === "open" || c.status === "drawn");
  const [newOpen, setNewOpen] = useState(false);
  return (
    <section className="space-y-3" data-locker-campaigns>
      {live.map((c) => (
        <Campaign key={c.id} c={c} plan={plan} me={me} roster={roster} admin={admin} run={run} nameOf={nameOf} cellOf={cellOf} />
      ))}
      {!admin && live.length === 0 && <p className="text-xs text-[#8A938D]">いまは場所の移動の募集はありません。</p>}
      {own.filter((c) => c.status === "applied").slice(0, 3).map((c) => {
        const mine = c.result?.assign.filter((a) => a.uid === me) ?? [];
        return (
          <p key={c.id} className="rounded-lg border border-[#EFEBE4] bg-white p-2 text-xs text-[#5F6B64]">
            「{c.title}」は反映ずみ（{jst(c.appliedAt)}）{mine.length ? `：あなたは ${mine.map((a) => `${cellOf(a.placeId, a.from)} → ${cellOf(a.placeId, a.to)}`).join("・")}` : ""}
            {admin && c.result ? `・移動 ${c.result.assign.length}人` : ""}
          </p>
        );
      })}
      {admin && (newOpen ? <CampaignForm plan={plan} run={run} onDone={() => setNewOpen(false)} /> : (
        <button type="button" className={btnMain} onClick={() => setNewOpen(true)}>
          ＋ 場所の移動の募集をつくる
        </button>
      ))}
      {admin && own.some((c) => c.status === "cancelled") && (
        <details className="text-xs">
          <summary className="cursor-pointer">とりやめた募集</summary>
          {own.filter((c) => c.status === "cancelled").map((c) => (
            <p key={c.id} className="mt-1 flex items-center gap-2">
              {c.title}（希望 {c.wishList.length}件）
              <button type="button" className={btn} onClick={() => run({ action: "restore", campaignId: c.id }, "戻しました")}>
                戻す
              </button>
            </p>
          ))}
        </details>
      )}
    </section>
  );
}

function Campaign({ c, plan, me, roster, admin, run, nameOf, cellOf }: { c: LockerCampaign; plan: LockerPlan; me: string; roster: Person[]; admin: boolean; run: Run; nameOf: (id: string) => string; cellOf: (p: string, c: string) => string }) {
  const [proxy, setProxy] = useState("");
  const [edit, setEdit] = useState(false);
  const who = admin && proxy ? proxy : me;
  const places = plan.places.filter((p) => p.cells.some((x) => c.targetCellIds.includes(x.id)));
  const closed = !!c.deadline && c.deadline < new Date().toISOString();
  return (
    <div className="space-y-2 rounded-xl border border-[#CCD8CA] bg-[#F7FAF6] p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 font-semibold text-[#2F3A34]">📮 {c.title}</p>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs">{STATUS[c.status] ?? c.status}</span>
        {c.deadline && <span className="text-xs text-[#5F6B64]">しめきり {jst(c.deadline)}{closed ? "（すぎました）" : ""}</span>}
      </div>
      {c.note && <p className="whitespace-pre-wrap text-xs text-[#5F6B64]">{c.note}</p>}
      <p className="text-xs text-[#8A938D]">
        {c.chain ? "玉突きあり：移った人の元の場所も、ほかの人の希望先になります。" : "玉突きなし：いま空いている場所だけを抽選します。"}希望は第3希望まで。同じ場所に何人もいれば抽選です。
      </p>
      {edit && <CampaignForm plan={plan} run={run} cur={c} onDone={() => setEdit(false)} />}
      {c.status === "open" && admin && (
        <label className="flex flex-wrap items-center gap-2 text-xs">
          代わりに出す人
          <select className={inputInline} value={proxy} onChange={(e) => setProxy(e.target.value)}>
            <option value="">（自分）</option>
            {roster.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {c.status === "open" && (!closed || admin) && places.map((p) => <WishPicker key={p.id + who} c={c} p={p} uid={who} run={run} />)}
      {c.status === "drawn" && c.result && (
        <div className="rounded-lg border border-[#E3DED6] bg-white p-2 text-xs">
          <p className="font-semibold">抽選の結果（{jst(c.result.at)}）{admin ? "：確かめてから「反映する」" : "：担当が反映するまでお待ちください"}</p>
          {(admin ? c.result.assign : c.result.assign.filter((a) => a.uid === me)).map((a, i) => (
            <p key={i}>
              {nameOf(a.uid)}：{cellOf(a.placeId, a.from)} → <b>{cellOf(a.placeId, a.to)}</b>（第{a.rank}希望）
            </p>
          ))}
          {!admin && !c.result.assign.some((a) => a.uid === me) && c.wishList.length > 0 && <p>今回は移動はありません（いまの場所のままです）。</p>}
          {admin && c.result.assign.length === 0 && <p>移動する人はいませんでした。</p>}
          {admin && (() => {
            const lost = c.wishList.filter((w) => !c.result!.assign.some((a) => a.uid === w.uid && a.placeId === w.placeId));
            return lost.length ? <p className="mt-1 text-[#8A938D]">希望が通らなかった人：{lost.map((w) => nameOf(w.uid)).join("・")}</p> : null;
          })()}
        </div>
      )}
      {admin && (
        <div className="space-y-2 border-t border-[#E3DED6] pt-2">
          <p className="text-xs font-semibold">出ている希望（{c.wishList.length}件）</p>
          {c.wishList.map((w, i) => (
            <p key={i} className="text-xs">
              {nameOf(w.uid)}：{w.cellIds.map((id, j) => `${j + 1}.${cellOf(w.placeId, id)}`).join("　")}
              {w.proxyBy ? `（代わりに：${nameOf(w.proxyBy)}）` : ""}
            </p>
          ))}
          <div className="flex flex-wrap justify-end gap-2">
            {c.status === "open" && (
              <>
                <button type="button" className={btn} onClick={() => setEdit((x) => !x)}>
                  募集を直す
                </button>
                <button type="button" className={btn} onClick={() => run({ action: "cancel", campaignId: c.id }, "とりやめにしました（希望は残ります）")}>
                  とりやめ
                </button>
                <button type="button" className={btnMain} disabled={!c.wishList.length} onClick={() => run({ action: "draw", campaignId: c.id }, "抽選しました。結果を確かめて「反映する」を押してください")}>
                  🎲 抽選する
                </button>
              </>
            )}
            {c.status === "drawn" && (
              <>
                <button type="button" className={btn} onClick={() => run({ action: "redo", campaignId: c.id }, "抽選をやり直せる状態に戻しました（希望はそのまま）")}>
                  抽選をやり直す
                </button>
                <button type="button" className={btnMain} onClick={() => run({ action: "apply", campaignId: c.id }, "地図に反映しました")}>
                  ✅ 反映する
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function WishPicker({ c, p, uid, run }: { c: LockerCampaign; p: LockerPlace; uid: string; run: Run }) {
  const cur = c.wishList.find((w) => w.uid === uid && w.placeId === p.id);
  const [pick, setPick] = useState<string[]>(cur?.cellIds ?? []);
  const toggle = (id: string) => setPick((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length >= 3 ? x : [...x, id]));
  const mineNow = p.cells.find((x) => x.holder === uid);
  return (
    <div className="space-y-1 rounded-lg border border-[#E3DED6] bg-white p-2">
      <p className="text-xs font-semibold">
        {p.name}：希望のマスを押す（押した順に第1・第2・第3希望）{mineNow ? `／いまの場所 ${mineNow.label || `${mineNow.row + 1}-${mineNow.col + 1}`}` : ""}
      </p>
      <div className="overflow-x-auto">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${p.cols}, minmax(3.5rem, 1fr))` }}>
          {p.cells.map((x) => {
            const ok = c.targetCellIds.includes(x.id) && x.enabled && x.holder !== uid;
            const n = pick.indexOf(x.id);
            return (
              <button key={x.id} type="button" disabled={!ok} onClick={() => toggle(x.id)} className={`min-h-[44px] rounded-lg border text-xs ${n >= 0 ? "border-[#3F5442] bg-[#3F5442] text-white" : ok ? "border-[#CCD8CA] bg-[#F4F7F2]" : "border-dashed border-[#E3DED6] bg-[#F4F2EE] text-[#B0B6B2]"}`}>
                {x.label || `${x.row + 1}-${x.col + 1}`}
                {n >= 0 && <span className="block text-[10px]">第{n + 1}希望</span>}
                {n < 0 && x.holder && ok && <span className="block text-[10px] text-[#8A938D]">使用中</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {cur && (
          <button type="button" className={btn} onClick={async () => { if (await run({ action: "unwish", campaignId: c.id, placeId: p.id, uid }, "希望を取り下げました")) setPick([]); }}>
            取り下げる
          </button>
        )}
        <button type="button" className={btnMain} disabled={!pick.length} onClick={() => run({ action: "wish", campaignId: c.id, placeId: p.id, cellIds: pick, uid }, "希望を出しました")}>
          {cur ? "希望を直す" : "希望を出す"}
        </button>
      </div>
    </div>
  );
}

function CampaignForm({ plan, run, cur, onDone }: { plan: LockerPlan; run: Run; cur?: LockerCampaign; onDone: () => void }) {
  const toLocal = (iso: string) => {
    const d = new Date(iso);
    if (!iso || Number.isNaN(d.getTime())) return "";
    return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16);
  };
  const [title, setTitle] = useState(cur?.title ?? "ロッカー・下駄箱の場所の移動の希望");
  const [note, setNote] = useState(cur?.note ?? "");
  const [deadline, setDeadline] = useState(toLocal(cur?.deadline ?? ""));
  const [chain, setChain] = useState(cur?.chain ?? true);
  // 初めは：使っていないマス以外すべて（玉突きなら使用中のマスも希望先になれる）
  const [targets, setTargets] = useState<string[]>(cur?.targetCellIds ?? plan.places.flatMap((p) => p.cells.filter((x) => x.enabled).map((x) => x.id)));
  const toggle = (id: string) => setTargets((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  return (
    <div className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
      <p className="font-semibold">{cur ? "募集を直す" : "場所の移動の募集をつくる"}</p>
      <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="募集の名前" />
      <textarea className={input} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="スタッフへのひとこと（例：1月から新しい場所に移ります）" aria-label="ひとこと" />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label>
          しめきり <input type="datetime-local" className={inputInline} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <button type="button" className={chip(chain)} onClick={() => setChain(true)}>
          玉突きあり
        </button>
        <button type="button" className={chip(!chain)} onClick={() => setChain(false)}>
          空いている場所だけ
        </button>
      </div>
      <p className="text-xs text-[#5F6B64]">希望を出せるマス（押して外す・入れる）</p>
      {plan.places.map((p) => (
        <div key={p.id} className="overflow-x-auto">
          <p className="text-xs">{p.name}</p>
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${p.cols}, minmax(3rem, 1fr))` }}>
            {p.cells.map((x) => (
              <button key={x.id} type="button" disabled={!x.enabled} onClick={() => toggle(x.id)} className={`min-h-[44px] rounded border text-xs ${targets.includes(x.id) ? "border-[#3F5442] bg-[#E4ECE2]" : "border-dashed border-[#E3DED6] text-[#B0B6B2]"}`}>
                {x.label || `${x.row + 1}-${x.col + 1}`}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-end gap-2">
        <button type="button" className={btn} onClick={onDone}>
          キャンセル
        </button>
        <button
          type="button"
          className={btnMain}
          onClick={async () => {
            // しめきりは日本時間で入れる → 保存はUTC
            const iso = deadline ? new Date(`${deadline}:00+09:00`).toISOString() : "";
            if (await run({ action: "campaignSave", campaign: { id: cur?.id, title, note, deadline: iso, chain, targetCellIds: targets } }, cur ? "募集を直しました" : "募集をつくりました（スタッフが希望を出せます）")) onDone();
          }}
        >
          保存
        </button>
      </div>
    </div>
  );
}
