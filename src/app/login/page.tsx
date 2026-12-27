"use client";

// スタッフログイン（メール＋パスワード、Supabase Auth・招待制）
//
// 160: ここは「新しい人が最初に開く画面」なので、**サーバー側のHTMLに
// フォームがそのまま入っている**ことを最優先にする。
// 以前は useSearchParams を使っていたため Next.js がクライアント描画に切り替わり
// （BAILOUT_TO_CLIENT_SIDE_RENDERING）、JSが動くまで画面が空になっていた。
// 遷移先（next）は送信時に window.location から読むだけで足りるので、
// useSearchParams と Suspense をやめてサーバー描画できる形にしている。

import { useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { reloadTo } from "@/lib/auth-navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TerminalPinLogin, useTerminalPinAvailable } from "@/components/TerminalPinLogin";
import { TERMINAL_NOTICE } from "@/lib/terminal-auth";
import { LoginCover, LoginInfo } from "@/components/login/LoginCover";

/**
 * ログイン後の遷移先。`?next=` が付いていればそこへ戻す。
 * レンダー中ではなく送信時に読むので、サーバー描画を妨げない。
 * 外部サイトへ飛ばされないよう「/」で始まるパスだけを受け付ける。
 */
function nextPath(): string {
  if (typeof window === "undefined") return "/";
  const raw = new URLSearchParams(window.location.search).get("next") ?? "";
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

function LoginForm() {
  const [mode, setMode] = useState<"login" | "reset">("login");
  // 275: どの端末でも最初はメールアドレスとパスワード。院内端末（鍵あり・スイッチON）では、下から番号ログインを選べる
  const [usePin, setUsePin] = useState(false);
  const pinAvailable = useTerminalPinAvailable();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (error) {
      setError(
        error.message.includes("Invalid login credentials")
          ? "メールアドレスまたはパスワードが違います"
          : `ログインに失敗しました: ${error.message}`
      );
      return;
    }
    // 162: 画面ごと読み込み直す。ログイン前に先読みされた「ログイン画面へ戻す」判定が
    // クライアントに残っていても、ここで確実に捨てられる。
    reloadTo(nextPath());
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) {
      setError(`送信に失敗しました: ${error.message}`);
      return;
    }
    setInfo(
      "パスワード再設定メールを送信しました。メール内のリンクから新しいパスワードを設定してください。"
    );
  };

  return (
    // 第37便: PCは左に表紙（写真・当番マスコット）、右にログイン。スマホは表紙が上
    // 第78便: PCは左（約62%）がチワワの暮らしの景色だけ、右（約38%）に名称・理念・日付・天気・ひとこと・ログイン。
    // スマホは景色を小さく上に、その下にログイン（ログインしやすさを優先）→ 情報
    // 第96便: 横向き（タブレット・PC・横にしたスマホ）は左に部屋・右にログイン。縦向きは上にコンパクトな部屋・下にログイン
    <div className="min-h-screen flex flex-col sm:landscape:flex-row bg-[#F7F5F0]">
      <div className="h-[28vh] min-h-[180px] md:portrait:h-[34vh] sm:landscape:sticky sm:landscape:top-0 sm:landscape:h-screen sm:landscape:w-[56%] lg:landscape:w-[64%]">
        <LoginCover />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-5 py-6 sm:landscape:px-8">
      <div className="hidden w-full max-w-sm md:block sm:landscape:block">
        <LoginInfo />
      </div>
      <div className="w-full max-w-sm bg-white border border-[#E3DED6] rounded-2xl p-5 space-y-4 shadow-sm">
        <div>
          <h1 className="text-[15px] font-bold text-[#38443E] md:hidden sm:landscape:hidden">南草津皮フ科 <span className="tracking-widest">STAFF PORTAL</span></h1>
          <p className="text-sm font-semibold text-[#38443E]">ログイン</p>
        </div>

        {mode === "login" && usePin ? (
          <TerminalPinLogin onSuccess={() => reloadTo(nextPath())} onUsePassword={() => setUsePin(false)} />
        ) : mode === "login" ? (
          <>
          <form onSubmit={handleLogin} className="space-y-3" data-password-login>
            <div className="space-y-1">
              <Label htmlFor="login-email">メールアドレス</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="login-password">パスワード</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "ログイン中..." : "ログイン"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setMode("reset");
                setError("");
                setInfo("");
              }}
              className="block w-full text-center text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              パスワードをお忘れですか？
            </button>
          </form>
          {pinAvailable && (
            <div className="border-t border-slate-200 pt-3 space-y-1" data-terminal-pin-option>
              <button
                type="button"
                onClick={() => {
                  setUsePin(true);
                  setError("");
                }}
                className="w-full h-10 rounded-md border border-teal-300 bg-teal-50/60 text-sm text-teal-900 hover:bg-teal-100"
              >
                🖥 院内端末の番号でログイン
              </button>
              <p className="text-[11px] text-muted-foreground text-center" data-terminal-notice>{TERMINAL_NOTICE}</p>
            </div>
          )}
          </>
        ) : (
          <form onSubmit={handleReset} className="space-y-3">
            <p className="text-xs text-muted-foreground">
              登録済みメールアドレスに、パスワード再設定用のリンクを送ります。
            </p>
            {/* 275: 再設定のリンクは申し込んだブラウザにある控え（PKCE）と組みで使う。別のブラウザではリンクが無効になる */}
            <p className="text-xs text-muted-foreground" data-reset-same-browser>
              届いたメールは、この画面と同じブラウザで開いてください。別のブラウザや端末で開くと、リンクが使えません。
            </p>
            <div className="space-y-1">
              <Label htmlFor="reset-email">メールアドレス</Label>
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            {info && <p className="text-xs text-emerald-700">{info}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "送信中..." : "再設定メールを送る"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setInfo("");
              }}
              className="block w-full text-center text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              ← ログインに戻る
            </button>
          </form>
        )}

        <p className="text-[11px] text-muted-foreground text-center">
          はじめての方は
          <Link href="/join" className="underline underline-offset-2 mx-0.5">
            招待コードで登録 →
          </Link>
          <br />
          {/* 160: ログインなしでは閲覧できなくなったため、旧「ログインなしでも閲覧できます」の案内は削除 */}
          ポータルのご利用にはログインが必要です。
        </p>
      </div>
      {/* スマホは情報をログインの下に */}
      <div className="w-full max-w-sm md:hidden">
        <LoginInfo />
      </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <LoginForm />;
}
