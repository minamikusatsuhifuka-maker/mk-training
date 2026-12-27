// 第108便: 出産予定日から、産前休業・産後休業・育児休業の期間と、今の在籍区分を自動で決める。
// 入れるのは「出産予定日」だけ（実際の出産日・多胎・育休の終わりは、わかったときに足せばよい）。
// 予定日を変えると、産前休業の始まりなど全部が自動で変わる。画面のどこでも同じ計算を使う（手で何か所も直さない）。
//   産前休業：予定日の6週間前（多胎は14週間前）から出産日まで（労働基準法65条。本人の請求による。ここでは予定として出す）
//   産後休業：出産日の翌日から8週間
//   育児休業：産後休業のあとから、子が1歳になる前日まで（延長したときは「育休の終わり」を入れる）
export type MaternityInput = {
  dueDate?: string;
  birthDate?: string;
  multiple?: boolean;
  childcareEnd?: string;
  /** 第110便: 実際に休みに入った日（有給などで6週間より早く休みに入ったとき）。入れればこちらが産前休業の始まり */
  leaveStart?: string;
};
export type MaternityPhase = "before" | "prenatal" | "postnatal" | "childcare" | "after";
export type MaternityPlan = {
  phase: MaternityPhase;
  label: string;
  prenatalStart: string;
  birth: string;
  birthIsActual: boolean;
  postnatalEnd: string;
  childcareEnd: string;
};

const DAY = 86400000;
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00+09:00`);
const ymdOf = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
const add = (ymd: string, days: number) => ymdOf(new Date(toDate(ymd).getTime() + days * DAY));
const valid = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
export const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;

export function maternityPlan(m: MaternityInput, today = ymdOf(new Date())): MaternityPlan | null {
  if (!valid(m.dueDate)) return null;
  const due = m.dueDate!;
  const birthIsActual = valid(m.birthDate);
  const birth = birthIsActual ? m.birthDate! : due;
  const prenatalStart = valid(m.leaveStart) ? m.leaveStart! : add(due, -(m.multiple ? 98 : 42) + 1);
  const postnatalEnd = add(birth, 56);
  const oneYear = (() => {
    const d = toDate(birth);
    d.setFullYear(d.getFullYear() + 1);
    return add(ymdOf(d), -1);
  })();
  const childcareEnd = valid(m.childcareEnd) ? m.childcareEnd! : oneYear;
  let phase: MaternityPhase = "after";
  if (today < prenatalStart) phase = "before";
  else if (today <= birth) phase = "prenatal";
  else if (today <= postnatalEnd) phase = "postnatal";
  else if (today <= childcareEnd) phase = "childcare";
  const label =
    phase === "before"
      ? `産前休業の予定（${md(prenatalStart)}から）`
      : phase === "prenatal"
        ? `産前休業中（出産予定日 ${md(due)}）`
        : phase === "postnatal"
          ? `産後休業中（${md(postnatalEnd)}まで）`
          : phase === "childcare"
            ? `育児休業中（${md(childcareEnd)}まで）`
            : "育児休業を終えました";
  return { phase, label, prenatalStart, birth, birthIsActual, postnatalEnd, childcareEnd };
}

/** 休業の期間中なら true（在籍区分を「産休・育休」に自動でそろえる） */
export function onMaternityLeave(m: MaternityInput, today?: string): boolean {
  const p = maternityPlan(m, today);
  return !!p && (p.phase === "prenatal" || p.phase === "postnatal" || p.phase === "childcare");
}
