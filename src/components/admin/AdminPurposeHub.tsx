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
    tagCls: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export function AdminPurposeHub({ cards }: { cards: PurposeCard[] }) {
  const visible = cards.filter((c) => c.links.length > 0);
  if (visible.length === 0) return null;
  return (
    <section className="space-y-2" data-admin-purpose-hub>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-sm font-bold text-slate-800">📍 やりたいことから選ぶ</h2>
        <p className="text-[11px] text-slate-500">
          左端の色＝スタッフにどこまで見えるか（🟢 全スタッフが見る／🟡 本人が自分の分だけ見る／⚪ 管理者だけ）
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {visible.map((c) => {
          const s = SHARE_STYLE[c.share];
          return (
            <div
              key={c.title}
              className={`rounded-xl border border-slate-200 bg-white border-l-4 ${s.border} p-3 space-y-2`}
              data-purpose-card
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-slate-800">
                  {c.icon} {c.title}
                </p>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${s.tagCls}`}>{s.tag}</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{c.desc}</p>
              <div className="flex flex-wrap gap-1.5">
                {c.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="rounded-full border border-teal-300 bg-teal-50/50 px-3 py-1.5 text-xs text-teal-800 hover:bg-teal-100 min-h-[36px] inline-flex items-center"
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

/** 院長（管理者）用の入口カード一式（全部開ける前提） */
export const ADMIN_PURPOSE_CARDS: PurposeCard[] = [
  {
    icon: "👥",
    title: "スタッフを管理する",
    desc: "1人ずつの情報（住所・緊急連絡先・資格・手続き・履歴書など）は、スタッフ管理 → 名前 → ポートフォリオにまとまっています。「連絡先の一覧」は全員分を一度に見たいとき（緊急時など）だけ使います。",
    share: "admin",
    links: [
      { label: "👥 スタッフ管理", href: "/admin/staff-members" },
      { label: "👤 アカウント招待", href: "/admin/staff-accounts" },
      { label: "📇 連絡先の一覧（全員）", href: "/staff-contacts" },
    ],
  },
  {
    icon: "🔑",
    title: "担当・権限",
    desc: "みんなの担当・役割（誰が何を担当しているか・主担当と副担当・相談先）は、スタッフの画面にそのまま出ます。見たり直したりできる権限は「委任の設定」で別に決めます。",
    share: "staff",
    links: [
      { label: "🧑‍🤝‍🧑 みんなの担当・役割", href: "/admin/role-board" },
      { label: "🔑 委任の設定（権限）", href: "/admin/delegation" },
    ],
  },
  {
    icon: "🌱",
    title: "育てる・1on1・サーベイ",
    desc: "流れ: 🗓 日程で1on1を登録 → 本人の画面に予定と事前アンケートが出る → 回答は「事前アンケートの回答」で確認 → 面談の記録はポートフォリオへ。",
    share: "personal",
    links: [
      { label: "📄 スタッフのポートフォリオ", href: "/staff-growth" },
      { label: "🗓 1on1の日程", href: "/admin/one-on-one-slots" },
      { label: "📝 事前アンケートの回答", href: "/admin/presurvey-answers" },
    ],
  },
  {
    icon: "📣",
    title: "スタッフに見せるものを作る",
    desc: "ポータルトップのお知らせ・今日の一言、イベントの出欠、左メニューの並び、どの画面を公開するか（準備中にするか）。ここで保存した内容はスタッフ画面にそのまま出ます。",
    share: "staff",
    links: [
      { label: "👁 スタッフに見せる画面（公開・準備中）", href: "/admin/publish" },
      { label: "📣 ポータルの中身", href: "/admin/portal" },
      { label: "📣 イベントの出欠", href: "/admin/notice-attendance" },
      { label: "🧭 スタッフのメニューの並び", href: "/admin/nav" },
    ],
  },
  {
    icon: "📜",
    title: "格言・上質世界",
    desc: "ホームと朝礼に出す今日の格言（日付ごとに指定）と、チワワの部屋の壁に飾る上質世界。保存するとスタッフの画面に出ます。",
    share: "staff",
    links: [
      { label: "📜 今日の格言の指定", href: "/admin/quote-of-day" },
      { label: "🖼 上質世界の壁", href: "/admin/quality-world" },
    ],
  },
  {
    icon: "🏢",
    title: "院の事務・おつきあい",
    desc: "取引先・連携先など、スタッフ以外で関わる方の名簿（だれに連絡するか・院内の担当・年賀状やお歳暮）と、書類の進み具合。見られるのは院長と任された人だけです。",
    share: "admin",
    links: [
      { label: "📇 関係先の名簿（取引先・年賀状）", href: "/admin/gifts" },
      { label: "📋 書類進捗ボード", href: "/doc-tasks" },
    ],
  },
  {
    icon: "📚",
    title: "学びの中身を整える",
    desc: "疾患・薬剤・クイズ・美容などの研修コンテンツ。スタッフの学習画面に出ます。",
    share: "staff",
    links: [
      { label: "📚 疾患・薬剤・クイズ", href: "/admin/diseases" },
      { label: "✨ 美容・カウンセリング", href: "/admin/counseling" },
    ],
  },
];
