// 第8便: 管理画面の入口「やりたいことから選ぶ」（目的別ハブ）
//
// どこを開けばいいか迷わないための入口カード。合わせて、その画面で扱う内容が
// スタッフにどこまで見えるかを**色とタグ**で示す（③の要望）:
//   🟢 emerald  = ここで作った内容はスタッフ画面に出る
//   🟡 amber    = 本人と共有する内容（公開範囲の決まりどおり）
//   ⚪ slate    = スタッフには見えない（管理者・指名された人だけ）
// 見た目だけの部品（権限の判定はしない）。出すカード・リンクは呼び出し側が決める。

import Link from "next/link";

export type PurposeShare = "staff" | "personal" | "admin";
export type PurposeCard = {
  icon: string;
  title: string;
  desc: string;
  share: PurposeShare;
  links: { label: string; href: string }[];
};

const SHARE_STYLE: Record<PurposeShare, { border: string; tag: string; tagCls: string }> = {
  staff: {
    border: "border-l-emerald-500",
    tag: "🟢 全スタッフが見ます",
    tagCls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  personal: {
    border: "border-l-amber-500",
    tag: "🟡 本人も自分の分だけ見ます",
    tagCls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  admin: {
    border: "border-l-slate-400",
    tag: "🔒 管理者だけ（本人も見られません）",
    tagCls: "bg-slate-100 text-[#38443E] border-[#E3DED6]",
  },
};

export function AdminPurposeHub({ cards }: { cards: PurposeCard[] }) {
  const visible = cards.filter((c) => c.links.length > 0);
  if (visible.length === 0) return null;
  return (
    <section className="space-y-2" data-admin-purpose-hub>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-sm font-bold text-[#2F3A34]">📍 やりたいことから選ぶ</h2>
        <p className="text-[11px] text-[#5F6B64]">
          左端の色＝スタッフにどこまで見えるか（🟢 全スタッフが見る／🟡 本人が自分の分だけ見る／⚪ 管理者だけ）
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {visible.map((c) => {
          const s = SHARE_STYLE[c.share];
          return (
            <div
              key={c.title}
              className={`rounded-xl border border-[#E3DED6] bg-white border-l-4 ${s.border} p-3 space-y-2`}
              data-purpose-card
            >
              <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                <p className="min-w-[8em] text-sm font-bold text-[#2F3A34]">
                  {c.icon} {c.title}
                </p>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${s.tagCls}`}>{s.tag}</span>
              </div>
              <p className="text-[11px] text-[#5F6B64] leading-relaxed">{c.desc}</p>
              <div className="flex flex-wrap gap-1.5">
                {c.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="rounded-full border border-[#C9D6C6] bg-[#F3F6F2] px-3 py-1.5 text-xs text-[#3F5442] hover:bg-[#E4ECE2] min-h-[36px] inline-flex items-center"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** 院長（管理者）用の入口カード一式（全部開ける前提）
 *  第90便: 管理画面の左のメニューと同じ10のまとまりに。説明は短く、反映先は左端の色とタグで */
export const ADMIN_PURPOSE_CARDS: PurposeCard[] = [
  { icon: "👥", title: "スタッフ管理", desc: "名簿・ポートフォリオ・アカウント・招待", share: "admin", links: [
    { label: "👥 スタッフ管理", href: "/admin/staff-members" },
    { label: "🔐 アカウント招待", href: "/admin/staff-accounts" },
    { label: "📇 連絡先の一覧", href: "/staff-contacts" },
  ] },
  { icon: "🔑", title: "担当・役割管理", desc: "誰が何を担当するか（スタッフの「みんなの担当・役割」に出る）と、見る・直す権限", share: "staff", links: [
    { label: "🧑‍🤝‍🧑 みんなの担当・役割", href: "/admin/role-board" },
    { label: "🔑 任せる機能・育成の担当", href: "/admin/delegation" },
  ] },
  { icon: "🌱", title: "人材育成", desc: "ポートフォリオ・1on1・事前アンケート・研修", share: "personal", links: [
    { label: "📄 ポートフォリオ", href: "/staff-growth" },
    { label: "🗓 1on1の日程", href: "/admin/one-on-one-slots" },
    { label: "📝 事前アンケートの回答", href: "/admin/presurvey-answers" },
  ] },
  { icon: "🗓", title: "業務管理", desc: "タスクの設定・業務チェック・書類進捗", share: "staff", links: [
    { label: "🏷️ タスクの設定", href: "/admin/task-categories" },
    { label: "📋 業務チェック", href: "/admin/operations" },
    { label: "📋 書類進捗", href: "/doc-tasks" },
  ] },
  { icon: "📣", title: "情報発信", desc: "ホームのお知らせ・イベント・A.I.R.通信・今日の格言", share: "staff", links: [
    { label: "📣 ポータルの中身", href: "/admin/portal" },
    { label: "📣 イベントの出欠", href: "/admin/notice-attendance" },
    { label: "📰 A.I.R.通信", href: "/admin/air-news" },
    { label: "📜 今日の格言", href: "/admin/quote-of-day" },
  ] },
  { icon: "📚", title: "知識・資料管理", desc: "院内知識・理念の背景・研修の中身", share: "staff", links: [
    { label: "🏛️ 組織知識ベース", href: "/admin/knowledge-system" },
    { label: "📚 疾患・薬剤・クイズ", href: "/admin/diseases" },
    { label: "💬 美容・カウンセリング", href: "/admin/counseling" },
  ] },
  { icon: "🏥", title: "経営・運営", desc: "関係先の名簿・四象限マトリクス・振り返り", share: "admin", links: [
    { label: "📇 関係先の名簿", href: "/admin/gifts" },
    { label: "🧭 四象限マトリクス", href: "/admin/priority-matrix" },
  ] },
  { icon: "💐", title: "組織文化", desc: "お誕生日のお花・上質世界の壁（チワワの部屋）", share: "staff", links: [
    { label: "💐 お花の演出", href: "/admin/flowers" },
    { label: "🖼 上質世界の壁", href: "/admin/quality-world" },
  ] },
  { icon: "✨", title: "AI・自動化", desc: "AIの開始・停止・予算・利用状況・減った時間", share: "admin", links: [
    { label: "✨ AIの管理", href: "/admin/ai-hub" },
    { label: "⚙️ AI設定", href: "/admin/settings" },
  ] },
  { icon: "⚙", title: "システム設定", desc: "スタッフのメニュー・公開・フォント・端末", share: "admin", links: [
    { label: "🧭 スタッフのメニューの並び", href: "/admin/nav" },
    { label: "👁 画面の公開", href: "/admin/publish" },
  ] },
];
