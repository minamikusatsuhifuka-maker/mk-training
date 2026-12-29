// 第21便: ❓ 使い方ガイド（よくある質問）。質問が来る前に、ここで解決できるように
import { ICON_MEANINGS } from "@/lib/icons";
import Link from "next/link";
// 第75便: ホームにあった「はじめての3ステップ」は、ここ（右上の ❓ ヘルプ）に移した
import { FirstTimeGuide } from "@/components/home/FirstTimeGuide";

export const metadata = { title: "使い方ガイド" };

type QA = { q: string; a: React.ReactNode };

const SECTIONS: { title: string; items: QA[] }[] = [
  // 第134便: アイコンの意味（全画面で同じ意味）
  {
    title: "🔣 アイコンの意味",
    items: [
      {
        q: "画面のアイコン（記号）には、決まった意味がありますか？",
        a: (
          <>
            あります。同じ記号は、どの画面でも同じ意味です。
            {ICON_MEANINGS.map((m) => (
              <span key={m.icon} className="block">
                {m.icon} {m.label}：{m.note}
              </span>
            ))}
          </>
        ),
      },
    ],
  },
  // 第123便: 端末・アプリのアイコン・共用端末・天気の地域
  {
    title: "📱 端末・アプリ",
    items: [
      {
        q: "スマホやタブレットのホーム画面に、アプリのようなアイコンを置けますか？",
        a: (
          <>
            置けます（アイコンはチワワです。アドレス欄のない、アプリのような画面で開きます）。
            <br />・iPhone・iPad：Safari で開く → 共有ボタン（□↑）→「ホーム画面に追加」→「追加」
            <br />・Android（スマホ・タブレット）：Chrome で開く → 右上の「︙」→「ホーム画面に追加」（または「アプリをインストール」）
            <br />・Windows・Mac：Chrome か Edge で開く → アドレス欄の右の「インストール」アイコン
          </>
        ),
      },
      {
        q: "院内の共用タブレットで使うときの注意は？",
        a: (
          <>
            使い終わったら、左のメニューのいちばん下（スマホ・タブレット縦は右上の 👤）の名前 →「ログアウト」を押してください。ほかの人に替わるときも、いったんログアウトしてから入り直します。ブラウザに「パスワードを保存しますか？」と出ても「保存しない」を選んでください。院内端末として登録した端末は、しばらく操作がないと自動でログアウトします（登録は管理画面「🖥 院内端末」）。
          </>
        ),
      },
      {
        q: "天気に自分の地域（実家・通勤先など）を出せますか？",
        a: (
          <>
            出せます。ホームの天気欄の右上「⚙ 地域」を押す → 市区町村の名前で探す →「追加」。草津市はいつも出ていて、そのほかに3つまで足せます。足した地域はあなたにだけ見え、天気欄の上のタブで切り替えると、その地域の3日分が出ます。
          </>
        ),
      },
    ],
  },
  {
    title: "🧭 はじめに",
    items: [
      {
        q: "開いたら、まず何をすればいいですか？",
        a: (
          <>
            ホームのいちばん上「☀️ 今日やること」を見てください。自分あての知らせ（期限が近いタスク・アンケート・お知らせなど）が出ます。何も出ていなければ、今日やることはありません。
          </>
        ),
      },
      {
        q: "使いたい画面が見つかりません",
        a: (
          <>
            ホームの「🔎 何をしますか？」に言葉を入れてください（例：住所、タスク、薬、サーベイ）。それでも無いときは、左のメニュー（スマホは左上の ☰）の「📂 すべてのメニュー」から探せます。
          </>
        ),
      },
      {
        q: "よく使う画面をすぐ開けるようにしたい",
        a: <>ホームの「⭐ よく使う」の「✏️ 自分用に選ぶ」で、選ぶ・並べ替えができます。左のメニューの「⭐ よく使う」も同じものです。</>,
      },
    ],
  },
  {
    title: "👤 自分の情報",
    items: [
      {
        q: "名前・写真・自己紹介を直したい",
        a: (
          <>
            右上の「👤 自分の名前」を押すと、マイプロフィールが開きます（<Link href="/profile" className="text-teal-700 underline">マイプロフィールを開く</Link>）。
          </>
        ),
      },
      {
        q: "住所・電話・引っ越し・結婚・産休などで変わったことがある",
        a: <>管理者に伝えてください。登録は管理者が行います。書類が必要なときは、管理者から案内があります。</>,
      },
      {
        q: "5つの基本的欲求サーベイの入れ方",
        a: (
          <>
            <Link href="/profile#needs-survey" className="text-teal-700 underline">マイプロフィールのサーベイ欄</Link>
            で「結果を入力する」→ 結果のPDFを入れる → AIが読み取った数字を確かめて「💾 保存」。保存すると「✅ 保存しました」と出ます。
          </>
        ),
      },
      {
        q: "自分の情報は、だれに見えますか？",
        a: <>それぞれの欄の近くに「🟢 全スタッフが見ます」「🟡 本人も自分の分だけ見ます」「🔒 管理者だけ」などの印が出ています。住所・電話などの連絡先は、ほかのスタッフには見えません。</>,
      },
    ],
  },
  {
    title: "📋 仕事・タスク",
    items: [
      {
        q: "やることは、どこに書けばいいですか？",
        a: (
          <>
            担当と期限が決まったことは、すべて
            <Link href="/tasks" className="mx-0.5 text-teal-700 underline">みんなのタスク</Link>
            に入れます。チャットワークで決まったことも、その日のうちにここへ登録してください。「🙋 自分の担当だけ」を押すと、自分の分だけになります。
          </>
        ),
      },
      {
        q: "終わったタスクはどうしますか？",
        a: <>タスクの左の丸を押すと「完了」になります。完了して7日たつと、自動で「🗄 タスク履歴」へ移ります。</>,
      },
    ],
  },
  {
    title: "🛠 困ったとき",
    items: [
      {
        q: "画面が古いまま・変わらない",
        a: <>上に「🔄 新しい版があります」が出ていたら押してください。出ていなければ、画面を一度読み込み直してください（スマホは下に引っぱる、パソコンは F5）。</>,
      },
      {
        q: "文字が小さくて読みにくい",
        a: <>左のメニューのいちばん下「🔤 文字の大きさ・フォント」で変えられます。</>,
      },
      {
        q: "パスワードを忘れた",
        a: <>ログイン画面の「パスワードをお忘れですか？」から、再設定のメールを受け取れます。届かないときは管理者へ。</>,
      },
      {
        q: "押しても開かない・「ページが見つかりません」と出る",
        a: <>その画面を使う権限がまだ無い可能性があります。どの画面で、何を押したかを添えて、院長か管理者にチャットワークで伝えてください。</>,
      },
    ],
  },
];

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <div>
        <h1 className="text-xl font-bold text-gray-900">❓ 使い方ガイド</h1>
        <p className="mt-1 text-sm text-gray-600">よくある質問です。知りたいところを押すと答えが開きます。</p>
      </div>
      <div className="-mx-4">
        <FirstTimeGuide />
      </div>
      {SECTIONS.map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="text-sm font-semibold text-teal-800">{s.title}</h2>
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
            {s.items.map((it) => (
              <details key={it.q} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-gray-900">
                  <span>{it.q}</span>
                  <span className="text-gray-400 transition-transform group-open:rotate-90">›</span>
                </summary>
                <div className="mt-2 text-sm leading-relaxed text-gray-700">{it.a}</div>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p className="text-sm text-gray-600">
        ここに無いことは、院長か管理者にチャットワークでどうぞ。
        <Link href="/" className="ml-1 text-teal-700 underline">ホームへ戻る</Link>
      </p>
    </div>
  );
}
