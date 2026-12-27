// 第86便: チワワの生活リズム（表紙とホームで同じ）
//   6:00〜8:30 起きて朝の活動／8:30〜12:00 遊ぶ・お出迎え／12:00〜13:30 お昼寝／
//   13:30〜17:30 午後の活動／17:30〜21:00 室内でくつろぐ／21:00〜翌6:00 眠る
// - 休診日（日曜・祝日）も一日中は寝ない。お散歩・遊び・くつろぎなど休日らしく過ごす
// - 同じ時間帯でも、日によって言うことや過ごし方が少しずつ変わる（日付で決まるので全員同じ）
// - 天気（雨・雪・寒い日）で室内か庭かは、景色の決め方（PortalScene）がこれまでどおり決める
// - キャラクター・育成データ・レベルには触らない
export type DogActivity = "night" | "nap" | "morning" | "play" | "afternoon" | "relax";

/** 祝日（2026〜2027年・振替休日と国民の休日を含む） */
const HOLIDAYS = new Set([
  "2026-01-01", "2026-01-12", "2026-02-11", "2026-02-23", "2026-03-20", "2026-04-29", "2026-05-03", "2026-05-04", "2026-05-05", "2026-05-06",
  "2026-07-20", "2026-08-11", "2026-09-21", "2026-09-22", "2026-09-23", "2026-10-12", "2026-11-03", "2026-11-23",
  "2027-01-01", "2027-01-11", "2027-02-11", "2027-02-23", "2027-03-21", "2027-03-22", "2027-04-29", "2027-05-03", "2027-05-04", "2027-05-05",
  "2027-07-19", "2027-08-11", "2027-09-20", "2027-09-23", "2027-10-11", "2027-11-03", "2027-11-23",
]);

function jstParts(now: Date) {
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const h = Number(now.toLocaleString("en-US", { timeZone: "Asia/Tokyo", hour: "numeric", hourCycle: "h23" }));
  const m = Number(now.toLocaleString("en-US", { timeZone: "Asia/Tokyo", minute: "numeric" }));
  const dow = new Date(`${ymd}T12:00:00+09:00`).getUTCDay();
  return { ymd, min: h * 60 + m, dow };
}

/** 休診日（日曜・祝日・年末年始 12/30〜1/3）。曜日ごとの休診は院の決まりが分かりしだい足す */
export function isClinicHoliday(now: Date): boolean {
  const { ymd, dow } = jstParts(now);
  const md = ymd.slice(5);
  return dow === 0 || HOLIDAYS.has(ymd) || md >= "12-30" || md <= "01-03";
}

export function dogActivityOf(now: Date): DogActivity {
  const { min } = jstParts(now);
  if (min >= 21 * 60 || min < 6 * 60) return "night";
  if (min < 8 * 60 + 30) return "morning";
  if (min < 12 * 60) return "play";
  if (min < 13 * 60 + 30) return "nap";
  if (min < 17 * 60 + 30) return "afternoon";
  return "relax";
}

/** 眠っている時間（お昼寝 12:00〜13:30・夜 21:00〜6:00） */
export function isDogSleeping(now: Date): boolean {
  const a = dogActivityOf(now);
  return a === "night" || a === "nap";
}

/** 室内で過ごす時間（くつろぎ・夜。雨や雪・寒い日は景色の決め方がさらに室内にする） */
export function prefersIndoor(now: Date): boolean {
  const a = dogActivityOf(now);
  return a === "relax" || a === "night" || a === "nap";
}

const LINES: Record<DogActivity, { work: string[]; off: string[] }> = {
  morning: {
    work: ["おはよう！朝ごはん、おいしかったよ", "おはよう！今日もいい一日にしようね", "朝のお庭は気持ちいいね"],
    off: ["おはよう！今日はお休みだね。ゆっくりしよう", "おはよう！お休みの朝はのんびりだよ"],
  },
  play: {
    work: ["いってらっしゃい！みんなを待ってるね", "お出迎えの準備はばっちりだよ", "おもちゃで遊んでたよ。いっしょに遊ぶ？"],
    off: ["お散歩に行ってきたよ！いいにおいがいっぱい", "今日はたっぷり遊ぶ日だよ", "お休みの日は、お庭でかけっこ！"],
  },
  nap: { work: ["お昼寝中……すやすや（13時半に起きるよ）"], off: ["お昼寝中……すやすや（13時半に起きるよ）"] },
  afternoon: {
    work: ["お昼寝したから元気いっぱい！午後もがんばろうね", "午後のお散歩、楽しかったよ", "ひなたぼっこ中だよ"],
    off: ["お休みの午後は、ひなたぼっこ", "夕方のお散歩が楽しみだな", "おもちゃを見つけたよ！"],
  },
  relax: {
    work: ["今日もおつかれさま！暖炉の前でくつろいでるよ", "おうちでのんびりタイム", "今日もありがとう。ゆっくり休んでね"],
    off: ["おうちでのんびりしてるよ", "今日はいい休日だったね", "暖炉の前、ぽかぽかだよ"],
  },
  night: { work: ["おやすみなさい……すやすや。今日も一日ありがとう"], off: ["おやすみなさい……すやすや。今日も一日ありがとう"] },
};

/** 今のひとこと（日付と時間帯で決まる・全員同じ） */
export function dogLineOf(now: Date): string {
  const a = dogActivityOf(now);
  const { ymd } = jstParts(now);
  const pool = isClinicHoliday(now) ? LINES[a].off : LINES[a].work;
  let hsh = 0;
  for (const c of `${ymd}${a}`) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
  return pool[hsh % pool.length];
}
