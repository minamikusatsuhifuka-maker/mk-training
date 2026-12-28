"use client";

// 第36便: ⚙ 設定のまとめ（院長のみ）— 設定がどこにあるか迷わないための入口。
// 「だれの画面の設定か」で3つに分けて、それぞれの画面へ案内するだけ（ここでは何も変えない）。
import Link from "next/link";

type Card = { href: string; title: string; desc: string };

const SECTIONS: { title: string; lead: string; tone: string; cards: Card[] }[] = [
  {
    title: "🖥 スタッフ画面（全スタッフが見る画面）",
    lead: "スタッフに何を見せるか・どう並べるか",
    tone: "border-teal-200 bg-teal-50/50",
    cards: [
      { href: "/admin/publish", title: "👁 スタッフに見せる画面（公開・準備中）", desc: "メニューの画面ごとに「公開中／準備中」を切り替える。ホームの今日の予定に出す予定の言葉もここ" },
      { href: "/admin/nav", title: "🧭 スタッフのメニューの並び", desc: "スタッフ画面の左のメニューのカテゴリ・順番・表示名" },
      { href: "/admin/portal?tab=features", title: "⚙ 機能のオン・オフ", desc: "メールの知らせ・季節の装飾など、画面ではない機能のスイッチ" },
      { href: "/admin/font-default", title: "🔤 全員の既定のフォント", desc: "文字の種類と大きさの既定（一人ひとりの選択はそのまま）" },
      { href: "/admin/weather", title: "🌤 天気の設定", desc: "草津市（固定）・3日分・台風・一人ひとりの地域・表紙に出すか" },
    ],
  },
  {
    title: "📣 ポータルの中身（スタッフ画面に出す内容）",
    lead: "お知らせや投稿など、毎日の中身",
    tone: "border-amber-200 bg-amber-50/50",
    cards: [
      { href: "/admin/portal", title: "📣 ポータルの中身", desc: "お知らせ・気づきシェア・朝礼・勉強会・イベント・今日の一言・キャラクター など" },
      { href: "/admin/task-categories", title: "🏷️ タスクの設定", desc: "みんなのタスクの分類とリンク" },
      { href: "/admin/operations", title: "📋 業務チェック管理", desc: "業務の手順とチェック" },
    ],
  },
  {
    title: "🛠 管理画面（院長と任された人が使う、この画面）",
    lead: "管理画面の並び・任せる人・AI",
    tone: "border-slate-200 bg-slate-50",
    cards: [
      { href: "/admin/admin-menu", title: "🗂 管理画面のメニューの並び", desc: "この画面の左のメニューのグループと順番" },
      { href: "/admin/assignments", title: "🔑 任せること", desc: "だれに何を任せるか（見る・任せる・外すをここ1つで）" },
      { href: "/admin/settings", title: "⚙️ AI設定", desc: "AIのプロバイダとモデル" },
      { href: "/admin/test-seed", title: "🧪 検証用データ", desc: "テスト花子・テスト次郎と架空データ" },
      // 第106便: 左メニューの「システム設定」はこのまとめ1つにしたので、ここに全部を置く
      { href: "/admin/terminals", title: "🖥 院内端末", desc: "共用端末のPINログインと自動ログアウト" },
      { href: "/admin/delete-password", title: "🗑 削除用パスワード", desc: "大切なデータを消すときの確認" },
      { href: "/admin/changelog", title: "📝 更新履歴", desc: "STAFF PORTAL の変更の記録" },
    ],
  },
];

export default function AdminSetupPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">⚙ 設定のまとめ</h1>
        <p className="mt-1 text-sm text-slate-600">設定は「だれの画面の設定か」で3つに分かれています。変えたいものを選んでください。</p>
      </div>
      {SECTIONS.map((s) => (
        <section key={s.title} className={`rounded-xl border p-4 space-y-2 ${s.tone}`}>
          <h2 className="text-base font-semibold text-slate-800">{s.title}</h2>
          <p className="text-xs text-slate-600">{s.lead}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {s.cards.map((c) => (
              <Link key={c.href} href={c.href} className="block rounded-lg border border-slate-200 bg-white p-3 hover:border-slate-400">
                <p className="text-sm font-medium text-slate-800">{c.title}</p>
                <p className="mt-0.5 text-xs text-slate-600">{c.desc}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
