// 第87便: ✨ AIアシスタント（STAFF PORTAL 全体の業務支援）— 設定・目的別の入口・個人情報の歯止め
// 役割の分け方：
//   🤖 AI院長        … 院長の知識・考え方・院内方針・診療の学び（既存の別アプリ。そのまま）
//   🤖 医療・研修AI  … 薬剤・年齢制限・レセプトなどの研修の質問（既存の /ai-chat。そのまま）
//   ✨ AIアシスタント … 日常業務の効率化（文章づくり・整理・アイデア・相談）。ここで新しく作る
// 外部サービス（Gmail・Chatwork・Googleカレンダー）とのつながりは未接続（接続の前に、権限・費用・安全性をご相談）
// 患者情報・スタッフの個人情報は送らない（送る前に画面とサーバーの両方で確かめる）。メール・Chatworkの送信は本人が確認してから

export const AI_ASSISTANT_KEY = "ai_assistant_settings";

export type AiTemplate = { id: string; title: string; prompt: string };
export type AiAssistantSettings = { enabled: boolean; templates: AiTemplate[]; updatedAt?: string; updatedBy?: string };

export const DEFAULT_TEMPLATES: AiTemplate[] = [
  { id: "report", title: "報告書", prompt: "次の内容を、院内向けの報告書の形（目的・経過・結果・今後）に整えてください。\n\n" },
  { id: "minutes", title: "議事録", prompt: "次のメモを、議事録（日時・参加者・決まったこと・宿題と担当・期限）に整えてください。個人名は役割に置き換えてかまいません。\n\n" },
  { id: "notice", title: "案内文", prompt: "次の内容で、スタッフ向けのやさしく分かりやすい案内文を作ってください。\n\n" },
  { id: "message", title: "連絡文（Chatwork用）", prompt: "次の内容を、Chatworkで送る短く丁寧な連絡文にしてください（送るのは自分で確かめてから）。\n\n" },
  { id: "oneonone", title: "1on1の準備", prompt: "次の自分の振り返りから、1on1で話したいこと（できたこと・困っていること・次に挑戦したいこと）を整理してください。\n\n" },
  { id: "kaizen", title: "業務改善のアイデア", prompt: "次の業務について、手間を減らす・ミスを防ぐ改善案を、すぐできる順に3つ出してください。\n\n" },
];

export function normalizeSettings(raw: unknown): AiAssistantSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AiAssistantSettings>;
  const templates = (Array.isArray(r.templates) ? r.templates : DEFAULT_TEMPLATES)
    .filter((t) => t && typeof t.title === "string" && typeof t.prompt === "string")
    .map((t, i) => ({ id: String(t.id || `t${i}`).slice(0, 30), title: t.title.trim().slice(0, 30), prompt: t.prompt.slice(0, 1500) }))
    .filter((t) => t.title)
    .slice(0, 20);
  return { enabled: r.enabled === true, templates, updatedAt: r.updatedAt, updatedBy: r.updatedBy };
}

/** 送る前の歯止め：個人情報らしいもの（電話番号・メール・長い番号・生年月日）を見つけたら、その種類を返す */
export function findPersonalInfo(text: string): string[] {
  const hits: string[] = [];
  if (/0\d{1,4}[-‐ー−\s]?\d{1,4}[-‐ー−\s]?\d{3,4}/.test(text)) hits.push("電話番号");
  if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(text)) hits.push("メールアドレス");
  if (/\d{7,}/.test(text.replace(/[-‐ー−\s]/g, ""))) hits.push("長い番号（患者番号・保険証番号など）");
  if (/(生年月日|誕生日)\s*[:：]?\s*\d|(19|20)\d{2}[年/.-]\d{1,2}[月/.-]\d{1,2}日?生/.test(text)) hits.push("生年月日");
  if (/(様|さん|氏)の?(カルテ|病名|診断|症状|処方)/.test(text)) hits.push("患者さんの診療情報");
  return hits;
}

export type Purpose = {
  id: string;
  icon: string;
  title: string;
  examples: string[];
  /** assistant＝このAIアシスタントで／link＝既存の画面へ／soon＝未接続（準備中） */
  mode: "assistant" | "link" | "soon";
  href?: string;
  note?: string;
};

/** 目的別の入口（何に使えるかが分かるように） */
export const PURPOSES: Purpose[] = [
  { id: "write", icon: "📝", title: "資料・報告書・議事録・案内文をつくる", mode: "assistant", examples: ["このメモを議事録に整えて", "来週の勉強会の案内文を作って", "ヒヤリハットの報告書の形にして"] },
  { id: "kaizen", icon: "💡", title: "業務改善・自動化・アイデア・相談", mode: "assistant", examples: ["受付の待ち時間を減らすアイデアを3つ", "毎朝の準備で手間を減らす方法は？", "院内イベントの企画案を考えて"] },
  { id: "growth", icon: "🌱", title: "1on1・目標・振り返りの支援", mode: "assistant", examples: ["今月の振り返りを整理したい", "次の目標を具体的な行動にしたい", "1on1で話すことをまとめて"] },
  { id: "learn", icon: "📚", title: "研修・勉強会・学び", mode: "link", href: "/ai-chat", note: "薬剤・年齢制限・レセプトなどは「医療・研修AI」で（情報源を確かめ、医師の判断の代わりにはしない）", examples: ["デュピクセントの小児の用量は？", "妊婦にステロイド外用は使える？"] },
  { id: "incho", icon: "🤖", title: "院長の考え方・院内方針・診療の学び", mode: "link", href: "AI_INCHO", note: "院長が築いた「AI院長」で", examples: ["当院の判断基準を教えて", "四方よしとは？"] },
  { id: "search", icon: "🔎", title: "院内の情報・資料・マニュアルを探す", mode: "link", href: "/library", note: "資料庫・知識ベースから", examples: ["身だしなみのマニュアル", "接遇の研修資料"] },
  { id: "research", icon: "🔬", title: "医療・美容・経営のリサーチ", mode: "soon", note: "毎朝8時のA.I.R.通信と一緒に準備中", examples: ["美容医療の最新の動向", "皮膚科の新しい薬"] },
  { id: "gmail", icon: "✉️", title: "Gmailの確認・要約・返信文", mode: "soon", note: "未接続（接続の前に権限・費用・安全性をご相談）。返信は本人が確かめてから送る", examples: ["未返信のメールをまとめて", "このメールの返信文を作って"] },
  { id: "chatwork", icon: "💬", title: "Chatworkの連絡文・要約", mode: "soon", note: "未接続。いまは「連絡文」のひな形で文章だけ作れます", examples: ["今日の連絡を要約して"] },
  { id: "calendar", icon: "🗓", title: "予定・タスク・締切の整理", mode: "soon", note: "Googleカレンダーは未接続。院内のタスクは「タスク」の画面で", examples: ["今週の予定と締切を整理して"] },
];
