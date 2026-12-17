// 第34便: 入職時の記録（読むだけ）の型と、面談の分析の材料にする文
export type EntryRecords = {
  profile: { education: string; career: string; licenses: string; motivation: string; selfPr: string } | null;
  scouter: { testDate: string; testName: string; strengths: string[]; hints: string[]; questions: string[] }[];
  docs: { id: string; kind: string; docDate: string; fileName: string; url: string }[];
};

export async function loadEntryRecords(userId: string): Promise<EntryRecords | null> {
  try {
    const r = await fetch(`/api/growth/entry-records?user=${encodeURIComponent(userId)}`, { cache: "no-store", credentials: "same-origin" });
    if (!r.ok) return null;
    return (await r.json()) as EntryRecords;
  } catch {
    return null;
  }
}

/** 分析の材料（経歴の細部は入れず、想い・資格・スカウターのポイントだけ） */
export function entryRecordsMaterial(e: EntryRecords | null): string {
  if (!e) return "";
  const lines: string[] = [];
  if (e.profile?.motivation) lines.push(`・入職時の志望動機：${e.profile.motivation.slice(0, 600)}`);
  if (e.profile?.selfPr) lines.push(`・入職時の自己PR：${e.profile.selfPr.slice(0, 600)}`);
  if (e.profile?.licenses) lines.push(`・免許・資格：${e.profile.licenses.slice(0, 300)}`);
  const s = e.scouter[0];
  if (s) {
    if (s.strengths.length) lines.push(`・適性検査から見た強み：${s.strengths.join("／")}`);
    if (s.hints.length) lines.push(`・関わり方のヒント：${s.hints.join("／")}`);
  }
  return lines.join("\n");
}
