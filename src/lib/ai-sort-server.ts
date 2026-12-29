// 第151便: 🗂️ AIによる振り分け（院長の承認 2026-12-30）
// - AI院長の入口（/ask）：聞いたことを、どの係（AI院長・くすり算定・文章づくり）が答えるか
// - 💡 みんなの声：ジャンル・優先度・全体ミーティングの議題にするとよいか
// 守ること
// - 名前（スタッフの名前・「〇〇さん」など）・電話番号・メール・長い数字は伏せてから送る。出した人の名前は送らない
// - 「💬 相談したい」（院長・河村だけ）は送らない
// - 管理画面「✨ AIの管理」で止められる。止まっている・上限・失敗のときは、いつもの言葉の判定（AIを使わない）に戻る
// - 院長・河村が最後に決める（AIは目安を付けるだけ）
import type { User } from "@supabase/supabase-js";
import { callAI } from "@/lib/ai-provider";
import { aiFeatureBlocked } from "@/lib/ai-meter-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { displayNameOf } from "@/lib/staff-profiles-server";
import { IDEA_CATEGORIES, type IdeaCategory, type IdeaPriority } from "@/lib/ideas";
import type { AskRoute } from "@/lib/ask-route";

let namesCache: { at: number; names: string[] } | null = null;

/** スタッフの名前（フルネーム・名字・名前）。5分ためておく */
async function staffNames(): Promise<string[]> {
  if (namesCache && Date.now() - namesCache.at < 5 * 60_000) return namesCache.names;
  const set = new Set<string>();
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.auth.admin.listUsers({ perPage: 500 });
    for (const u of data?.users ?? []) {
      const n = displayNameOf(u).replace(/@.*$/, "").trim();
      if (!n) continue;
      set.add(n.replace(/\s+/g, ""));
      for (const part of n.split(/[\s　]+/)) if (part.length >= 2) set.add(part);
    }
  } catch {
    /* 名前が取れなくても、下の決まりで伏せる */
  }
  const names = [...set].sort((a, b) => b.length - a.length);
  namesCache = { at: Date.now(), names };
  return names;
}

/** 外に送る前に、人を特定できそうなところを伏せる */
export async function maskForAI(text: string): Promise<string> {
  let t = text.slice(0, 600);
  for (const n of await staffNames()) if (n.length >= 2) t = t.split(n).join("（人）");
  return t
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "（メール）")
    .replace(/\d[\d\-‐－ー\s]{6,}\d/g, "（番号）")
    .replace(/[０-９\d]{5,}/g, "（番号）")
    .replace(/[\p{Script=Han}\p{Script=Katakana}A-Za-z]{1,5}(さん|様|さま|先生|くん|君|ちゃん|氏)/gu, "（人）$1");
}

function parseJson<T>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}

/** AI院長の入口：どの係が答えるか。使えないときは null（呼び出し側がいつもの判定を使う） */
export async function aiRouteOf(q: string, user: User): Promise<{ route: AskRoute; reason: string } | null> {
  if (q.trim().length < 4) return null;
  if (await aiFeatureBlocked("sort", user)) return null;
  const masked = await maskForAI(q);
  const r = await callAI({
    feature: "sort",
    json: true,
    maxTokens: 200,
    system:
      "あなたは皮膚科クリニックのスタッフポータルの受付係です。スタッフの質問を、答える係に振り分けます。\n" +
      "incho＝理念・判断に迷ったとき・考え方・働き方・人間関係・接遇・院内のルール\n" +
      "medical＝薬・禁忌・用量・年齢制限・妊娠授乳・病気・処置・保険・レセプト・算定\n" +
      "writing＝お知らせ・メール・議事録などの文章を作る・整える・要約する\n" +
      '{"route":"incho|medical|writing","reason":"20字以内の理由"} だけを返します。',
    messages: [{ role: "user", content: masked }],
  });
  if (!r.ok) return null;
  const j = parseJson<{ route?: string; reason?: string }>(r.text);
  const route = j?.route === "medical" || j?.route === "writing" || j?.route === "incho" ? j.route : null;
  return route ? { route, reason: String(j?.reason ?? "").slice(0, 40) } : null;
}

export type IdeaAiTag = { category: IdeaCategory; priority: Exclude<IdeaPriority, "">; agenda: boolean; reason: string };

/** みんなの声：ジャンル・優先度・議題にするとよいか。使えないときは null */
export async function aiTagIdea(input: { title: string; body: string; kind: string }, user: User): Promise<IdeaAiTag | null> {
  if (input.kind === "consult") return null; // 相談は外に送らない
  if (await aiFeatureBlocked("sort", user)) return null;
  const masked = await maskForAI(`${input.title}\n${input.body}`);
  const cats = IDEA_CATEGORIES.map((c) => `${c.value}＝${c.label.replace(/^\S+\s/, "")}`).join("／");
  const r = await callAI({
    feature: "sort",
    json: true,
    maxTokens: 300,
    system:
      "あなたは皮膚科クリニックの院長の補佐です。スタッフから出た声（改善・やってみたい・ほしいもの）を整理します。\n" +
      `ジャンル：${cats}\n` +
      "優先度：high＝安全・患者さんの不利益・苦情・急ぎ／mid＝ふつう／low＝いつかできれば\n" +
      "agenda：月1回の全体ミーティングでみんなで話し合うとよいなら true（複数の人に関わる・決めごとが要る・やってみたいことの賛同を集めたい）\n" +
      '{"category":"…","priority":"high|mid|low","agenda":true|false,"reason":"30字以内の理由"} だけを返します。',
    messages: [{ role: "user", content: masked }],
  });
  if (!r.ok) return null;
  const j = parseJson<{ category?: string; priority?: string; agenda?: boolean; reason?: string }>(r.text);
  if (!j) return null;
  const category = (IDEA_CATEGORIES.some((c) => c.value === j.category) ? j.category : "other") as IdeaCategory;
  const priority = (j.priority === "high" || j.priority === "low" ? j.priority : "mid") as Exclude<IdeaPriority, "">;
  return { category, priority, agenda: j.agenda === true, reason: String(j.reason ?? "").slice(0, 60) };
}
