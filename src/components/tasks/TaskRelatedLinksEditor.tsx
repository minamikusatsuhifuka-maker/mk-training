"use client";

// 第20便: みんなのタスクの上に出す「🔗 あわせて使う場所」（スプレッドシート「★スタッフ共有」・院内アプリなど）
// 書けるのは管理者と、タスクの設定を任された人（content_store task_related_links・サーバー側で判定）。

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  loadTaskRelatedLinks,
  saveTaskRelatedLinks,
  safeTaskLink,
  type TaskRelatedLink,
} from "@/lib/staff-tasks";

function newId(): string {
  return `tl_${Math.random().toString(36).slice(2, 10)}`;
}

export function TaskRelatedLinksEditor() {
  const [links, setLinks] = useState<TaskRelatedLink[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    loadTaskRelatedLinks()
      .then(setLinks)
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const update = (id: string, patch: Partial<TaskRelatedLink>) =>
    setLinks((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const save = async () => {
    const bad = links.find((l) => !l.label.trim() || !safeTaskLink(l.url));
    if (bad) {
      setErr("名前と、https:// から始まるリンクの両方を入れてください（空の行は ✕ で消せます）");
      return;
    }
    setSaving(true);
    setErr("");
    const ok = await saveTaskRelatedLinks(links);
    setSaving(false);
    if (!ok) {
      setErr("保存できませんでした。時間をおいてもう一度お試しください");
      return;
    }
    setMsg("✅ 保存しました（みんなのタスクの上に出ます）");
    setTimeout(() => setMsg(""), 3000);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
      <div>
        <h2 className="text-base font-bold text-slate-800">🔗 あわせて使う場所</h2>
        <p className="text-xs text-slate-600 mt-1">
          「みんなのタスク」の上に、ほかの場所へのボタンとして出ます（スプレッドシート「★スタッフ共有」・院内アプリなど）。
          🟢 全スタッフが見ます。リンク先を開けるかどうかは、それぞれのアプリの権限のままです。
        </p>
      </div>
      {msg && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">{msg}</p>}
      {err && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{err}</p>}
      {!loaded ? (
        <p className="text-sm text-slate-500">読み込み中...</p>
      ) : (
        <>
          {links.length === 0 && (
            <p className="text-sm text-slate-500">まだありません。「＋ リンクを足す」から入れてください。</p>
          )}
          <ul className="space-y-2">
            {links.map((l) => (
              <li key={l.id} className="grid gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2 sm:grid-cols-[10rem_1fr_auto]">
                <Input
                  value={l.label}
                  onChange={(e) => update(l.id, { label: e.target.value })}
                  placeholder="名前（例：★スタッフ共有）"
                  className="h-8 text-sm"
                  aria-label="名前"
                />
                <Input
                  value={l.url}
                  onChange={(e) => update(l.id, { url: e.target.value })}
                  placeholder="https://..."
                  inputMode="url"
                  className="h-8 text-sm"
                  aria-label="リンク"
                />
                <button
                  type="button"
                  onClick={() => setLinks((ls) => ls.filter((x) => x.id !== l.id))}
                  className="text-xs px-2 py-1 border border-slate-200 rounded hover:bg-white text-slate-600"
                  aria-label={`${l.label || "この行"}を消す`}
                >
                  ✕ 消す
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={links.length >= 12}
              onClick={() => setLinks((ls) => [...ls, { id: newId(), label: "", url: "" }])}
            >
              ＋ リンクを足す
            </Button>
            <Button type="button" onClick={save} disabled={saving}>
              {saving ? "保存中..." : "💾 保存"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
