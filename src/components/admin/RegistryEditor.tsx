"use client";

// 第126便: メンバーの区分を直す・アカウントのない人を足す（院長・河村だけ）
// - アカウントのない人（運用開始前から育休中の人・医師など）：氏名・ふりがな・職種・勤務形態・在籍・入職日・拠点・メモ
// - アカウントのある人：勤務形態・拠点だけ（職種は本人のプロフィール、在籍は その人のページ › 基本情報 が正本）
// - 新しく足した人は、今までの名簿（タスクの担当者候補）にも同じ名前で入る（二重に入力しない）
import { useState } from "react";
import { FormActions } from "@/components/ui/form-actions";
import { addStaffMemberCanonical } from "@/lib/staff-tasks";
import { formatPersonName } from "@/lib/staff-sheet";
import {
  JOB_TYPES,
  REGISTRY_STATUSES,
  WORK_STYLES,
  DEFAULT_SITE,
  registryKeyForName,
  type RegistryEntry,
  type Site,
  type StaffRegistry,
} from "@/lib/staff-registry";

export type RegistryTarget = { key: string; name: string; noAccount: boolean } | "new";

const field = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";

export function RegistryEditor({
  target,
  registry,
  onClose,
  onSaved,
}: {
  target: RegistryTarget;
  registry: StaffRegistry;
  onClose: () => void;
  onSaved: (reg: StaffRegistry) => void;
}) {
  const isNew = target === "new";
  const noAccount = isNew || target.noAccount;
  const existing = isNew ? undefined : registry.items.find((x) => x.key === target.key);
  const [e, setE] = useState<RegistryEntry>(
    existing ?? {
      key: isNew ? "" : target.key,
      name: isNew ? "" : formatPersonName(target.name),
      kana: "",
      jobType: "",
      workStyle: "full",
      siteId: DEFAULT_SITE.id,
      status: "active",
      joinedOn: "",
      memo: "",
      updatedAt: "",
    }
  );
  const [sites, setSites] = useState<Site[]>(registry.sites);
  const [newSite, setNewSite] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const call = async (init: RequestInit & { url?: string }) => {
    const r = await fetch(init.url ?? "/api/admin/staff-registry", { ...init, headers: { "Content-Type": "application/json" }, credentials: "same-origin" });
    const j = (await r.json().catch(() => null)) as (StaffRegistry & { error?: string }) | null;
    if (!r.ok || !j) throw new Error(j?.error ?? "保存できませんでした");
    return j;
  };

  const addSite = async () => {
    if (!newSite.trim()) return;
    try {
      const reg = await call({ method: "PUT", body: JSON.stringify({ site: { name: newSite } }) });
      setSites(reg.sites);
      const added = reg.sites.find((s) => s.name === newSite.trim());
      if (added) setE({ ...e, siteId: added.id });
      setNewSite("");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "拠点を足せませんでした");
    }
  };

  const save = async () => {
    const name = formatPersonName(e.name);
    if (noAccount && !name) return setMsg("氏名を入れてください");
    if (noAccount && !e.jobType) return setMsg("職種を選んでください");
    setSaving(true);
    setMsg("");
    try {
      const key = isNew ? registryKeyForName(name) : e.key;
      if (isNew && registry.items.some((x) => x.key === key)) throw new Error("同じ名前の人がすでにいます");
      const reg = await call({ method: "PUT", body: JSON.stringify({ entry: { ...e, key, name } }) });
      if (isNew) {
        const r = await addStaffMemberCanonical(name);
        if (!r.ok && r.reason !== "同じ名前がすでに名簿にあります") throw new Error(`区分は保存しましたが、名簿に足せませんでした（${r.reason}）`);
      }
      onSaved(reg);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "保存できませんでした");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`${e.name} さんの区分の行を消します。名簿の名前は「✏️ 名簿の編集」で消せます。よろしいですか？`)) return;
    try {
      onSaved(await call({ method: "DELETE", url: `/api/admin/staff-registry?key=${encodeURIComponent(e.key)}` }));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "消せませんでした");
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="メンバーの区分" className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-[#FAF8F4] p-4 sm:rounded-2xl" onClick={(ev) => ev.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#2F3A34]">{isNew ? "＋ アカウントのない人を追加" : `${formatPersonName(e.name)} さんの区分`}</h2>
        <p className="mt-1 text-xs text-[#5F6B64]">
          {noAccount
            ? "運用開始前から休業中の人・医師など、まだポータルのアカウントがない人を名簿に入れます。あとでアカウントを作ったら、同じ名前で自動的につながります。"
            : "職種は本人のプロフィール、在籍（産休・育休・休職・退職）は その人のページ › 基本情報 で変えます。ここでは勤務形態と拠点を決めます。"}
        </p>
        <div className="mt-3 space-y-3">
          {noAccount && (
            <>
              <label className="block text-sm">
                <span className="text-[#38443E]">氏名（必須）</span>
                <input className={field} value={e.name} disabled={!isNew} onChange={(ev) => setE({ ...e, name: ev.target.value })} placeholder="例：南草津花子" />
              </label>
              <label className="block text-sm">
                <span className="text-[#38443E]">ふりがな</span>
                <input className={field} value={e.kana} onChange={(ev) => setE({ ...e, kana: ev.target.value })} />
              </label>
              <label className="block text-sm">
                <span className="text-[#38443E]">職種（必須）</span>
                <select className={field} value={e.jobType} onChange={(ev) => setE({ ...e, jobType: ev.target.value as RegistryEntry["jobType"] })}>
                  <option value="">選んでください</option>
                  {JOB_TYPES.map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[#38443E]">在籍</span>
                <select className={field} value={e.status} onChange={(ev) => setE({ ...e, status: ev.target.value as RegistryEntry["status"] })}>
                  {REGISTRY_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[#38443E]">入職日</span>
                <input type="date" className={field} value={e.joinedOn} onChange={(ev) => setE({ ...e, joinedOn: ev.target.value })} />
              </label>
            </>
          )}
          <fieldset className="text-sm">
            <legend className="text-[#38443E]">勤務形態</legend>
            <div className="mt-1 flex gap-2">
              {WORK_STYLES.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  aria-pressed={e.workStyle === w.value}
                  onClick={() => setE({ ...e, workStyle: w.value })}
                  className={`min-h-[44px] flex-1 rounded-lg border text-sm ${e.workStyle === w.value ? "border-[#3F5442] bg-[#E4ECE2] font-semibold text-[#2F3A34]" : "border-[#DDD6CB] bg-white text-[#38443E]"}`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm">
            <span className="text-[#38443E]">拠点</span>
            <select className={field} value={e.siteId} onChange={(ev) => setE({ ...e, siteId: ev.target.value })}>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <input className={field} value={newSite} onChange={(ev) => setNewSite(ev.target.value)} placeholder="拠点を足す（例：美容棟）" aria-label="拠点を足す" />
            <button type="button" onClick={addSite} className="min-h-[44px] shrink-0 rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E]">足す</button>
          </div>
          {noAccount && (
            <label className="block text-sm">
              <span className="text-[#38443E]">メモ（管理者だけ）</span>
              <textarea className={`${field} min-h-[72px] py-2`} value={e.memo} onChange={(ev) => setE({ ...e, memo: ev.target.value })} />
            </label>
          )}
        </div>
        <FormActions
          onSave={save}
          onCancel={onClose}
          onDelete={!isNew && noAccount && existing ? remove : undefined}
          saving={saving}
          message={msg ? <span className="text-xs text-[#A9443C]">{msg}</span> : undefined}
        />
      </div>
    </div>
  );
}
