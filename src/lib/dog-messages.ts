// 第92便: チワワのひとこと。時間帯・季節・天気・診療日／休診日・お世話の様子で、いくつかの言い方から自然に変わる。
// 大切にする言葉：感謝・愛情・承認・応援・仲間とのつながり。時間帯と食い違う言葉は、その時間帯の箱にしか入れない。
// 選び方は「日付＋時間帯＋10分ごと＋押した回数」で決まる（同じ時間ならみんな同じ・押すと次の言い方）。
import { dogActivityOf, isClinicHoliday, type DogActivity } from "./dog-rhythm";

type Sky = "clear" | "cloudy" | "rain" | "snow" | null;
type Season = "spring" | "summer" | "autumn" | "winter" | "xmas" | "newyear" | "halloween";

const BY_TIME: Record<DogActivity, { work: string[]; off: string[] }> = {
  morning: {
    work: ["おはよう！今日も会えてうれしいな", "おはよう！今日もいっしょにがんばろうね", "おはよう！みんなの笑顔が楽しみだよ", "朝のお庭は気持ちいいね。今日もよろしくね"],
    off: ["おはよう！今日はのんびり過ごそうね", "おはよう！お休みの朝はゆっくりだよ", "おはよう！いつもがんばってくれてありがとう"],
  },
  play: {
    work: ["いってらっしゃい！みんなのこと応援してるよ", "今日もチームのみんながいるから心強いね", "患者さんの「ありがとう」が届くといいな", "おもちゃで遊んでたよ。あとでなでてね"],
    off: ["今日はのんびり過ごそうね", "お散歩に行ってきたよ！いいにおいがいっぱい", "お休みの日は、お庭でかけっこ！", "ゆっくり休むのも、大事なお仕事だよ"],
  },
  nap: { work: ["お昼寝中……すやすや（13時半に起きるよ）", "すやすや……午前中おつかれさま"], off: ["お昼寝中……すやすや", "すやすや……いい夢見てるよ"] },
  afternoon: {
    work: ["お昼寝したから元気いっぱい！午後もいっしょにがんばろうね", "午後も応援してるよ。無理しないでね", "ひとりで抱えないで、仲間に声をかけてね", "ひなたぼっこ中だよ。ぽかぽか"],
    off: ["お休みの午後は、ひなたぼっこ", "夕方のお散歩が楽しみだな", "今日はのんびり過ごそうね"],
  },
  relax: {
    work: ["今日も一日ありがとう", "おつかれさま！今日もよくがんばったね", "みんなのおかげで、いい一日だったよ", "ゆっくり休んでね。また明日会おうね"],
    off: ["今日はいい休日だったね", "おうちでのんびりしてるよ", "暖炉の前、ぽかぽかだよ。ゆっくり休んでね"],
  },
  night: { work: ["おやすみなさい……今日も一日ありがとう", "すやすや……また明日ね"], off: ["おやすみなさい……すやすや", "すやすや……ゆっくり休んでね"] },
};

const BY_SEASON: Partial<Record<Season, string[]>> = {
  spring: ["お庭にお花が咲いてきたよ", "春のにおいがするね"],
  summer: ["暑いから、お水をこまめに飲んでね", "夏の空、きれいだね"],
  autumn: ["落ち葉のお庭、楽しいね", "秋はおいしいものがいっぱいだね"],
  winter: ["寒いから、あたたかくしてね", "暖炉のそば、あったかいよ"],
  xmas: ["もうすぐクリスマスだね。みんなに感謝のきもち🎄"],
  newyear: ["今年もいっしょに、いい一年にしようね"],
  halloween: ["ハロウィンだね。おやつ、もらえるかな？"],
};

const BY_SKY: Partial<Record<Exclude<Sky, null>, string[]>> = {
  rain: ["雨の日は、おうちでぬくぬく。足もとに気をつけてね", "雨の音が聞こえるね。気をつけて来てね"],
  snow: ["雪だ！道がすべるから気をつけてね", "雪の日は、おうちがいちばん"],
  clear: ["いいお天気だね！", "お日さまがあったかいね"],
};

/** 起きているときのひとこと（寝ているときは時間帯の言葉だけ） */
export function dogMessageOf(now: Date, o: { sky?: Sky; season?: Season; cold?: boolean; feeders?: number; petters?: number; turn?: number } = {}): string {
  const a = dogActivityOf(now);
  const off = isClinicHoliday(now);
  const base = off ? BY_TIME[a].off : BY_TIME[a].work;
  if (a === "nap" || a === "night") return pick(base, now, a, o.turn ?? 0);
  const pool = [...base, ...base]; // 時間帯の言葉を中心に
  if (o.season && BY_SEASON[o.season]) pool.push(...BY_SEASON[o.season]!);
  if (o.sky && BY_SKY[o.sky] && !(o.sky === "clear" && (a === "relax"))) pool.push(...BY_SKY[o.sky]!);
  if (o.cold) pool.push("今日は冷えるね。あたたかくしてね");
  const people = Math.max(o.feeders ?? 0, o.petters ?? 0);
  if (people >= 2) pool.push(`今日は${people}人が会いに来てくれたよ。みんなありがとう`);
  else if (people === 1) pool.push("今日も会いに来てくれてありがとう");
  return pick(pool, now, a, o.turn ?? 0);
}

export const FEED_LINES = ["わぁ、おいしい！ありがとう", "おやつだ！うれしいな、ありがとう", "もぐもぐ……しあわせ！ありがとう", "いちばん好きなおやつ！ありがとう"];
export const PET_LINES = ["うれしいな♡ 大好きだよ", "えへへ、もっとなでて♡", "なでてもらうと元気が出るよ。ありがとう", "いつもやさしいね。大好き♡"];
export const ALREADY_LINES = ["今日はもうもらったよ。また明日ね！", "おなかいっぱい！気持ちだけで十分うれしいよ"];

export function pickReaction(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

function pick(pool: string[], now: Date, a: string, turn: number): string {
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const slot = Math.floor(now.getTime() / 600000);
  let h = 0;
  for (const c of `${ymd}${a}${slot}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pool[(h + turn) % pool.length];
}
