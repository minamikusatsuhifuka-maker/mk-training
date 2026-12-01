"use client";

// バイオスコア：画面で共通に使う小さな部品
import { useEffect, useState, type ReactNode } from "react";
import { TERM_BY_ID, type Term } from "@/data/bioscore/terms";
import { SOURCES, type Fact, type Status } from "@/data/bioscore/drugs";
import type { Mark } from "@/lib/bioscore/engine";

export const btn = {
  primary: "rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600",
  secondary: "rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50",
  small: "rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50",
};

export function Section({ title, sub, children, id, tone = "white" }: { title: ReactNode; sub?: ReactNode; children: ReactNode; id?: string; tone?: "white" | "sky" | "amber" }) {
  const bg = tone === "sky" ? "bg-sky-50 border-sky-200" : tone === "amber" ? "bg-amber-50 border-amber-200" : "bg-white border-slate-200";
  return (
    <section id={id} className={`space-y-3 rounded-xl border p-4 ${bg}`}>
      <div>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {sub && <p className="mt-0.5 text-xs text-slate-600">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

const STATUS_STYLE: Record<Status, string> = {
  確認済: "bg-emerald-100 text-emerald-800",
  院長確認: "bg-amber-200 text-amber-900",
  医事確認: "bg-violet-200 text-violet-900",
  公式資料確認: "bg-rose-100 text-rose-900",
};
export function StatusChip({ status }: { status: Status }) {
  return <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-bold ${STATUS_STYLE[status]}`}>{status === "確認済" ? "資料で確認済" : status}</span>;
}

/** 1つの記載と、その出典・区分 */
export function FactLine({ f }: { f: Fact }) {
  const s = f.src ? SOURCES[f.src] : null;
  return (
    <li className="text-sm leading-relaxed text-slate-800">
      {f.text}{" "}
      <span className="inline-flex flex-wrap items-center gap-1 align-middle">
        <StatusChip status={f.status} />
        {s && (
          <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] text-slate-600">
            {s.kind}
            {s.url ? (
              <>
                ・
                <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                  資料
                </a>
              </>
            ) : null}
          </span>
        )}
      </span>
    </li>
  );
}

/** ふりがな付きの用語。押すと説明が開く */
export function TermWord({ id, children }: { id: string; children?: ReactNode }) {
  const t = TERM_BY_ID[id];
  if (!t) return <>{children}</>;
  return (
    <ruby className="font-bold">
      {children ?? t.word}
      <rt className="text-[10px] font-normal text-slate-500">{t.kana}</rt>
    </ruby>
  );
}

/** 用語の7つの観点（意味・どこを見る・何を観察・触診・根拠・間違いやすい点・判断できないとき） */
export function TermDetail({ t, compact }: { t: Term; compact?: boolean }) {
  const rows: [string, ReactNode][] = [
    ["意味", t.meaning],
    ["どこを見る", t.where],
    ["何を観察する", t.observe],
    [
      "触診",
      <>
        <span className="mr-1 rounded bg-slate-200 px-1.5 text-[11px] font-bold">{t.touch.need}</span>
        {t.touch.text}
      </>,
    ],
    ["点数の根拠", t.basis],
    [
      "間違いやすい点",
      <ul key="p" className="ml-4 list-disc">
        {t.pitfalls.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>,
    ],
    ["判断できないとき", t.cannotJudge],
  ];
  return (
    <dl className={`grid gap-x-3 gap-y-1.5 ${compact ? "text-xs" : "text-sm"} sm:grid-cols-[8em_minmax(0,1fr)]`}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-bold text-sky-900">{k}</dt>
          <dd className="text-slate-800">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TermHelp({ id, label = "この用語の説明" }: { id: string; label?: string }) {
  const t = TERM_BY_ID[id];
  if (!t) return null;
  return (
    <details className="rounded-lg bg-sky-50 px-3 py-2">
      <summary className="cursor-pointer text-xs font-bold text-sky-900">
        📘 {label}：
        <ruby>
          {t.word}
          <rt>{t.kana}</rt>
        </ruby>
        ＝{t.plain}
      </summary>
      <div className="mt-2">
        <TermDetail t={t} compact />
      </div>
    </details>
  );
}

/** 押すと「はい／いいえ」を出してから実行するボタン（ブラウザの確認ダイアログを使わない） */
export function ConfirmButton({ label, question, onConfirm, className, testId }: { label: string; question: string; onConfirm: () => void; className?: string; testId?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" data-testid={testId} onClick={() => setAsking(true)} className={className}>
        {label}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900" role="group">
      {question}
      <button
        type="button"
        data-testid={testId ? `${testId}-yes` : undefined}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
        className="rounded bg-amber-700 px-2.5 py-1 font-bold text-white"
      >
        はい
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700">
        いいえ
      </button>
    </span>
  );
}

/** 点数のボタン列（数値・未評価・医師確認） */
export function MarkPicker({
  value,
  values,
  onChange,
  disabled,
  testId,
  labels,
}: {
  value: Mark | undefined;
  values: number[];
  onChange: (v: Mark | undefined) => void;
  disabled?: boolean;
  testId?: string;
  labels?: Record<number, string>;
}) {
  const base = "min-h-[38px] min-w-[44px] rounded-lg border px-2.5 py-1 text-sm";
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid={testId}>
      {values.map((n) => {
        const on = value === n;
        const half = !Number.isInteger(n);
        return (
          <button
            key={n}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            data-value={n}
            onClick={() => onChange(on ? undefined : n)}
            className={`${base} ${on ? "border-teal-700 bg-teal-700 font-bold text-white" : half ? "border-dashed border-slate-300 bg-slate-50 text-slate-700" : "border-slate-300 bg-white text-slate-800 hover:border-teal-500"} disabled:opacity-60`}
            title={labels?.[n]}
          >
            {n}
            {labels?.[n] && <span className="ml-1 text-[11px] font-normal opacity-80">{labels[n]}</span>}
          </button>
        );
      })}
      <button
        type="button"
        disabled={disabled}
        aria-pressed={value === "doctor"}
        data-value="doctor"
        onClick={() => onChange(value === "doctor" ? undefined : "doctor")}
        className={`${base} ${value === "doctor" ? "border-violet-700 bg-violet-700 font-bold text-white" : "border-violet-300 bg-white text-violet-800"} disabled:opacity-60`}
      >
        医師確認
      </button>
      <button
        type="button"
        disabled={disabled || value === undefined || value === "unrated"}
        data-value="unrated"
        onClick={() => onChange(undefined)}
        className={`${base} border-slate-200 bg-white text-xs text-slate-500 disabled:opacity-40`}
      >
        未評価に戻す
      </button>
    </div>
  );
}

export function MarkBadge({ v, unit = "" }: { v: Mark | undefined; unit?: string }) {
  if (typeof v === "number") return <span className="rounded bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-900">入力済：{v}{unit}</span>;
  if (v === "doctor") return <span className="rounded bg-violet-200 px-2 py-0.5 text-xs font-bold text-violet-900">医師確認</span>;
  return <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">未評価</span>;
}

export function NumberField({
  value,
  onChange,
  label,
  unit,
  min,
  max,
  step,
  disabled,
  testId,
  width = "w-28",
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  label: string;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  testId?: string;
  width?: string;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-slate-700">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        data-testid={testId}
        value={value ?? ""}
        placeholder="未入力"
        onChange={(e) => {
          const t = e.target.value;
          if (t === "") return onChange(null);
          const n = Number(t);
          if (Number.isNaN(n)) return;
          onChange(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n)));
        }}
        className={`${width} rounded-lg border border-slate-300 px-3 py-1.5 text-base disabled:bg-slate-100`}
        aria-label={label}
      />
      {unit && <span className="text-slate-600">{unit}</span>}
    </label>
  );
}

export function TextField({ value, onChange, label, placeholder, testId, wide, type = "text", disabled }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string; testId?: string; wide?: boolean; type?: "text" | "date"; disabled?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        data-testid={testId}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-base disabled:bg-slate-100"
      />
    </label>
  );
}

/** 拡大表示（Esc・ボタンで閉じる。入力はそのまま） */
export function Zoom({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-600">入力した内容はそのまま残っています。</p>
          </div>
          <button type="button" onClick={onClose} className={btn.primary} data-testid="zoom-close">
            閉じて入力に戻る
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** コピー（クリップボードが使えない環境では選択してコピー） */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyBox({ title, who, text, testId }: { title: string; who: string; text: string; testId: string }) {
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-slate-900">{title}</p>
          <p className="text-xs text-slate-600">{who}</p>
        </div>
        <div className="flex items-center gap-2">
          {msg && <span className="text-xs text-teal-800">{msg}</span>}
          <button
            type="button"
            className={btn.primary}
            data-testid={`${testId}-copy`}
            onClick={async () => setMsg((await copyText(text)) ? "コピーしました" : "コピーできませんでした。下の文を選んでコピーしてください")}
          >
            📋 コピー
          </button>
        </div>
      </div>
      <textarea readOnly value={text} rows={Math.min(16, text.split("\n").length + 1)} className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-xs leading-relaxed text-slate-800" />
    </div>
  );
}
