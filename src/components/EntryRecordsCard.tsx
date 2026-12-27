"use client";

// 第34便: 入職時の記録（履歴書・スカウターなど）を、面談の前に見る — 院長・担当の幹部だけ。読むだけ
// 登録・AI整理は院長が「🔒 採用・管理者メモ」タブで行う（今までどおり）。
import { useEffect, useState } from "react";
import { loadEntryRecords, type EntryRecords } from "@/lib/entry-records";

export function EntryRecordsCard({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const [data, setData] = useState<EntryRecords | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    loadEntryRecords(userId).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [userId]);

  if (data === undefined) return null;
  const p = data?.profile;
  const s = data?.scouter[0];
  const empty = !data || (!p?.motivation && !p?.selfPr && !p?.career && !p?.licenses && !s && data.docs.length === 0);

  return (
    <details className="rounded-xl border border-gray-200 bg-white p-3" data-entry-records>
      <summary className="cursor-pointer select-none text-sm font-semibold text-gray-900">
        入職時の記録（履歴書・面接・スカウター）
        <span className="ml-2 text-[11px] font-normal text-gray-500">院長と担当の管理者だけ</span>
      </summary>
      {empty ? (
        <p className="mt-2 text-xs text-gray-600">
          まだ登録がありません。
          {isAdmin ? "「🔒 採用・管理者メモ」タブで、履歴書やスカウターの結果を入れると、ここと面談の分析に使われます。" : "院長が登録すると、ここに出ます。"}
        </p>
      ) : (
        <div className="mt-2 space-y-3 text-sm text-gray-800">
          {(p?.motivation || p?.selfPr) && (
            <div>
              <p className="text-xs font-semibold text-gray-600">入職時の想い</p>
              {p?.motivation && <p className="whitespace-pre-wrap">志望動機：{p.motivation}</p>}
              {p?.selfPr && <p className="whitespace-pre-wrap">自己PR：{p.selfPr}</p>}
            </div>
          )}
          {(p?.career || p?.licenses || p?.education) && (
            <div>
              <p className="text-xs font-semibold text-gray-600">経歴</p>
              {p?.education && <p className="whitespace-pre-wrap">学歴：{p.education}</p>}
              {p?.career && <p className="whitespace-pre-wrap">職歴：{p.career}</p>}
              {p?.licenses && <p className="whitespace-pre-wrap">免許・資格：{p.licenses}</p>}
            </div>
          )}
          {s && (
            <div>
              <p className="text-xs font-semibold text-gray-600">
                スカウター{s.testDate ? `（${s.testDate}）` : ""}
              </p>
              {s.strengths.length > 0 && <p>強み：{s.strengths.join("／")}</p>}
              {s.hints.length > 0 && <p>関わり方のヒント：{s.hints.join("／")}</p>}
              {s.questions.length > 0 && <p>面談で確かめたい問い：{s.questions.join("／")}</p>}
            </div>
          )}
          {data!.docs.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-600">原本（開くと10分間だけ見られます）</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {data!.docs.map((d) =>
                  d.url ? (
                    <li key={d.id}>
                      <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[36px] items-center rounded-full border border-gray-300 px-3 text-xs hover:bg-gray-50">
                        {d.kind}
                        {d.docDate ? `（${d.docDate}）` : ""}
                      </a>
                    </li>
                  ) : null
                )}
              </ul>
            </div>
          )}
          <p className="text-[11px] text-gray-500">入職時の記録は、成長を支えるために使います。評価・等級には使いません。</p>
        </div>
      )}
    </details>
  );
}
