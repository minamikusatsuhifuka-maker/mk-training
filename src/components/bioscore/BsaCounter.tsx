"use client";

// バイオスコア：「病変の広がりを数える」（手掌法による BSA の概算）
// 患者さん本人の手のひら（指を含む。手首のしわから指先まで）1枚分 ≒ 全身の約1％として、何枚分かを数える。
// 根拠：手掌法は熱傷・皮膚科で広く使われる概算法。実測では成人の手（指を含む）は全身の0.8〜0.9％前後とする報告が多い
// （Agarwal P, Sahu S. Indian J Plast Surg 2010;43:49-53 ／ 同論文が引く Rossiter 1996・Perry 1996・Nagel 1997・Sheridan 1995）。
// そのため「約1％」として数えると、やや多めの値になる。値は看護師が「BSAに入れる」を押したときだけ入る。
import { useState } from "react";
import { NumberField, btn } from "@/components/bioscore/ui";
import { fmt } from "@/lib/bioscore/engine";

function HandFigure() {
  return (
    <svg viewBox="0 0 120 150" className="h-36 w-28" role="img" aria-label="患者さん本人の手のひら（指を含む）＝全身の約1％">
      <g fill="#fcd9c4" stroke="#b45309" strokeWidth="1.5">
        <rect x="30" y="70" width="60" height="62" rx="14" fill="#fca5a5" />
        <rect x="31" y="18" width="12" height="58" rx="6" fill="#fca5a5" />
        <rect x="46" y="8" width="12" height="66" rx="6" fill="#fca5a5" />
        <rect x="61" y="10" width="12" height="64" rx="6" fill="#fca5a5" />
        <rect x="76" y="22" width="11" height="54" rx="5.5" fill="#fca5a5" />
        <rect x="6" y="74" width="12" height="40" rx="6" transform="rotate(-35 12 94)" fill="#fca5a5" />
        <rect x="38" y="132" width="44" height="16" rx="4" fill="#fcd9c4" />
      </g>
      <line x1="34" y1="132" x2="86" y2="132" stroke="#7c2d12" strokeWidth="1.5" strokeDasharray="3 2" />
      <text x="60" y="145" fontSize="8" textAnchor="middle" fill="#7c2d12">手首のしわ</text>
      <text x="60" y="104" fontSize="11" textAnchor="middle" fill="#7f1d1d" fontWeight="bold">約1％</text>
    </svg>
  );
}

export function BsaCounter({ onUse, disabled }: { onUse: (pct: number) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [hands, setHands] = useState<number | null>(null);
  return (
    <div className="space-y-2">
      <button type="button" className={btn.secondary} onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="bsa-counter-open" disabled={disabled}>
        ✋ 病変の広がりを数える（手のひら法）
      </button>
      {open && (
        <div className="grid gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3 sm:grid-cols-[auto_minmax(0,1fr)]" data-testid="bsa-counter">
          <HandFigure />
          <div className="space-y-2 text-sm text-slate-800">
            <p>
              <b>患者さん本人の手のひら（指を含む）1枚分＝全身の約1％</b>として数えます。手首のしわから指先まで、指はそろえた状態です。看護師の手では数えません。
            </p>
            <ul className="ml-4 list-disc text-xs text-slate-700">
              <li>全身（前面・背面）の病変が、本人の手のひら何枚分かを数える。小さな病変は寄せ集めて数える。</li>
              <li>半分くらいなら 0.5 枚。</li>
              <li>概算です。実測では成人の手のひら（指を含む）は全身の0.8〜0.9％前後という報告が多く、1％として数えるとやや多めになります。</li>
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <NumberField label="手のひら" unit="枚分" min={0} max={100} step={0.5} value={hands} onChange={setHands} testId="bsa-hands" width="w-24" />
              <span data-testid="bsa-estimate">→ 約 <b className="text-lg">{hands === null ? "—" : fmt(hands)}</b> ％</span>
              <button type="button" className={btn.primary} disabled={hands === null || disabled} onClick={() => hands !== null && onUse(hands)} data-testid="bsa-use">
                この値をBSAに入れる
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              根拠：手掌法（熱傷・皮膚科で使われる面積の概算法）。Agarwal P, Sahu S. Indian J Plast Surg 2010;43:49-53（成人の手〔指を含む〕0.92％・小児1.06％）ほか。入れた値はBSAの欄でいつでも直せます。
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
