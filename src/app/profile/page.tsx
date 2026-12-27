"use client";

// マイプロフィール編集（要ログイン。未ログインは /login へ）
// テキスト保存: PUT /api/profile ／ 写真: POST・DELETE /api/profile/photos
// 編集できるのは自分のプロフィールのみ（サーバー側でセッション検証）。

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { TerminalPinSection } from "@/components/TerminalPinSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import {
  resizeImageToJpeg,
  AVATAR_MAX_EDGE,
  PHOTO_MAX_EDGE,
} from "@/lib/image-resize";
import {
  MAX_SHARED_PHOTOS,
  emptyProfile,
  type StaffProfile,
} from "@/lib/staff-profiles";
import {
  DEFAULT_PROFILE_ROLES,
  loadProfileRoleConfig,
  resolveRole,
  visibleProfileRoles,
  type ProfileRoleDef,
} from "@/lib/profile-roles";
import {
  loadProfileFieldConfig,
  visibleProfileFields,
  type ProfileFieldDef,
} from "@/lib/profile-fields";
import { loadPortalItems } from "@/lib/portal-store";
import { loadPortalFeatures } from "@/lib/portal-features";
import {
  PORTAL_KEYS,
  thankyouToNames,
  normalizeThankyouName as normalizeName,
  type ThankyouItem,
} from "@/types/portal";
import {
  NEED_KEYS,
  NEED_LABELS,
  NEEDS_GROUPS,
  NEED_DETAIL_ITEMS,
  NEED_GROUP_STYLE,
  clampNeedValue,
  isPdfAsset,
  radarValuesOf,
  surveyCompletion,
  surveyPdfUrl,
  surveyPictureUrl,
  SURVEY_ACTION_LABEL,
  SURVEY_MISSING,
  type NeedKey,
  type NeedDetailValues,
  type SurveyVisibility,
} from "@/lib/needs-survey";
import { SurveyStateChip } from "@/components/SurveyStateChip";
import {
  SURVEY_HISTORY_NOTE,
  SURVEY_OPTIONS_NOTICE,
  type SurveyHistoryEntry,
} from "@/lib/survey-history";
import { NeedsRadarChart } from "@/components/NeedsRadarChart";
import { NeedsDirectorNoticeInline, useNeedsDirectorView } from "@/components/NeedsDirectorNotice";
import {
  PROFILE_ADMIN_NOTE_OFF,
  PROFILE_ADMIN_NOTE_ON,
  PROFILE_FOCUS_NOTE_ON,
} from "@/lib/needs-director-view";
import {
  DEFAULT_VALUE_KEYWORDS_CONFIG,
  loadValueKeywordsConfig,
  normalizeValueKeywords,
  valueKeywordLabel,
  type ValueKeywordsConfig,
} from "@/lib/value-keywords";
import { FileDropArea } from "@/components/DropZone";

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [email, setEmail] = useState("");
  const [fieldDefs, setFieldDefs] = useState<ProfileFieldDef[]>([]);
  // 役職の選択肢（管理画面で編集可・指示書51）。読み込み失敗時は既定セット（64で4件）
  const [roleDefs, setRoleDefs] = useState<ProfileRoleDef[]>(
    DEFAULT_PROFILE_ROLES
  );
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  // 162: 登録直後だけ出す「ようこそ」案内。
  // 登録後にここへ来るのは以前からの設計だが、案内が無いため
  // 「ホームに着いていない」ことが本人に伝わらなかった。
  // useSearchParams は使わない（160: サーバー描画をやめてしまい初回が空白になる）。
  const [welcome, setWelcome] = useState(false);
  useEffect(() => {
    setWelcome(
      new URLSearchParams(window.location.search).get("welcome") === "1"
    );
  }, []);

  // パスワード変更（仮パスワードでログインした人が自分で変更できるように）
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // 📮 今月あなたに届いたありがとう（46R-B。thanksShowcase OFF・0件なら非表示）
  const [myThanks, setMyThanks] = useState<ThankyouItem[]>([]);

  // 💎 大切にしている価値観（指示書68→172。保存は「💾 保存」に含める。常に公開）
  // 値は語の識別子。一覧（表記・個数）は管理画面の設定から読む（画面に語を直書きしない。172-5-2）
  const [valueKeywords, setValueKeywords] = useState<string[]>([]);
  // 保存済みの選択（一覧から外れた語でも解除するまで残す＝172-3-1）
  const [savedValueKeywords, setSavedValueKeywords] = useState<string[]>([]);
  const [vkConfig, setVkConfig] = useState<ValueKeywordsConfig>(
    DEFAULT_VALUE_KEYWORDS_CONFIG
  );

  // 🧭 5つの基本的欲求サーベイ（指示書58。保存は「💾 保存」に含める）
  const [surveyValues, setSurveyValues] = useState<
    Partial<Record<NeedKey, number>>
  >({});
  const [surveyDetails, setSurveyDetails] = useState<
    Record<string, NeedDetailValues>
  >({});
  // 277: 院長は欲求サーベイの資料とデータを見る（ON の間だけ公開設定の説明文が変わる）
  const [directorView] = useNeedsDirectorView();
  const [surveyVisibility, setSurveyVisibility] =
    useState<SurveyVisibility>("private");
  // 182: 履歴と「選択肢が増えた」案内（本人のみ・/api/profile/survey）
  const [surveyHistory, setSurveyHistory] = useState<SurveyHistoryEntry[]>([]);
  const [showSurveyNotice, setShowSurveyNotice] = useState(false);
  const [surveyHistoryBusy, setSurveyHistoryBusy] = useState(false);
  // AI読み取り由来で確定済みか（指示書61。trueの間はスライダー非表示・修正は削除→再読み取り）
  const [surveyAiParsed, setSurveyAiParsed] = useState(false);
  const [surveyParsing, setSurveyParsing] = useState(false);
  const [showSurveyDetails, setShowSurveyDetails] = useState(false);
  // 第9便: 入力・編集欄の開閉（null＝未操作→状態で決める）と「保存しました」の表示
  const [surveyEditOpenRaw, setSurveyEditOpen] = useState<boolean | null>(null);
  const [surveySavedAt, setSurveySavedAt] = useState<number | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);
  const surveyInputRef = useRef<HTMLInputElement>(null);
  const surveyPdfInputRef = useRef<HTMLInputElement>(null);

  const flash = (msg: string) => {
    setMessage(msg);
    setError("");
    setTimeout(() => setMessage(""), 3000);
  };
  const fail = (msg: string) => {
    setError(msg);
    setMessage("");
  };

  // 第9便: ホームなどから /profile#needs-survey で来たら、読み込み後にサーベイ欄へ移動する
  const profileLoaded = !!profile;
  useEffect(() => {
    if (!profileLoaded || typeof window === "undefined") return;
    const hash = window.location.hash;
    if (hash !== "#needs-survey" && hash !== "#needs-survey-policy") return;
    // 第30便: 共有方法の確認（#needs-survey-policy）は、確認の枠そのものへ。もう済んでいればサーベイ欄へ
    const t = setTimeout(() => {
      const el = (hash === "#needs-survey-policy" && document.getElementById("needs-survey-policy")) || document.getElementById("needs-survey");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => clearTimeout(t);
  }, [profileLoaded]);

  // ログイン確認 → プロフィール取得
  useEffect(() => {
    const init = async () => {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login?next=/profile");
        return;
      }
      // カスタム項目の定義を読み込む（失敗しても既定セットにフォールバック）
      loadProfileFieldConfig()
        .then((defs) => setFieldDefs(visibleProfileFields(defs)))
        .catch(() => {});
      // 役職の選択肢（指示書51。失敗しても既定セット）
      loadProfileRoleConfig()
        .then(setRoleDefs)
        .catch(() => {});
      // 価値観の語の一覧（指示書172。失敗しても既定52語）
      const vkConfigPromise = loadValueKeywordsConfig().catch(
        () => DEFAULT_VALUE_KEYWORDS_CONFIG
      );
      const res = await fetch("/api/profile");
      if (res.status === 401) {
        router.replace("/login?next=/profile");
        return;
      }
      if (!res.ok) {
        setProfile(emptyProfile(user.id));
        fail("プロフィールの読み込みに失敗しました");
        return;
      }
      const json = (await res.json()) as {
        profile: StaffProfile;
        email: string;
      };
      setProfile(json.profile);
      setEmail(json.email);
      setCaptions(
        Object.fromEntries(
          json.profile.photos.map((p) => [p.url, p.caption ?? ""])
        )
      );
      // 価値観キーワードの編集stateを初期化（指示書68→172）。
      // 保存済みの選択は一覧に無い語（外された語）でも残す（keep に保存済みを渡す）
      const cfg = await vkConfigPromise;
      setVkConfig(cfg);
      const saved = Array.isArray(json.profile.valueKeywords)
        ? json.profile.valueKeywords.filter((v): v is string => typeof v === "string")
        : [];
      setSavedValueKeywords(saved);
      setValueKeywords(normalizeValueKeywords(saved, cfg, saved));
      // サーベイの編集stateを初期化（指示書58）
      setSurveyValues(json.profile.needsSurvey?.values ?? {});
      setSurveyDetails(json.profile.needsSurvey?.details ?? {});
      // 第5便: まだサーベイが無い人（新規）は院内方針の公開範囲を既定に（保存した時に確定＝本人の確認を経る）。
      // 保存済みの人は保存値のまま表示し、方針カードの確認→💾保存で統一する（無告知で変えない）
      setSurveyVisibility(json.profile.needsSurvey ? (json.profile.needsSurvey.visibility ?? "private") : "public_details");
      setSurveyAiParsed(json.profile.needsSurvey?.aiParsed === true);
      // 182: 履歴と案内
      void loadSurveyHistory();
      // 今月自分宛のありがとうカード（宛先名とプロフィール名の一致で紐付け。46R-B）
      loadPortalFeatures()
        .then(async (f) => {
          if (!f.thanksShowcase) return;
          const me = normalizeName(json.profile.name);
          if (!me) return;
          const all = await loadPortalItems<ThankyouItem>(
            PORTAL_KEYS.thankyou,
            []
          );
          const now = new Date();
          setMyThanks(
            all
              .filter((t) => {
                if (t.deleted) return false; // 論理削除済みは非表示（指示書105）
                const d = new Date(t.createdAt);
                // 宛先が複数（配列）の場合は自分の名前が含まれていれば「自分宛」
                return (
                  thankyouToNames(t).some(
                    (name) => normalizeName(name) === me
                  ) &&
                  d.getFullYear() === now.getFullYear() &&
                  d.getMonth() === now.getMonth()
                );
              })
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          );
        })
        .catch(() => {});
    };
    init().catch(() => fail("読み込みに失敗しました"));
  }, [router]);

  const set = <K extends keyof StaffProfile>(key: K, value: StaffProfile[K]) =>
    setProfile((p) => (p ? { ...p, [key]: value } : p));

  // 第30便: 共有方法の「✅ 確認しました」は、押すだけで保存まで（状態が変わってから保存する）
  const policyConfirmRef = useRef(false);
  useEffect(() => {
    if (!policyConfirmRef.current || surveyVisibility !== "public_details") return;
    policyConfirmRef.current = false;
    void handleSave();
    // handleSave は毎回作り直されるので、ここでは共有方法が変わったときだけ動かす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surveyVisibility]);

  const handleSave = async () => {
    if (!profile) return;
    if (!profile.name.trim()) {
      fail("名前は必須です");
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: profile.userId,
        name: profile.name,
        kana: profile.kana,
        role: profile.role,
        bio: profile.bio,
        hobbies: profile.hobbies,
        message: profile.message,
        photoCaptions: captions,
        customFields: profile.customFields,
        customFieldsPrivacy: profile.customFieldsPrivacy ?? {},
        valueKeywords,
        needsSurvey: {
          values: surveyValues,
          details: surveyDetails,
          visibility: surveyVisibility,
          aiParsed: surveyAiParsed,
        },
        showEmail: profile.showEmail === true,
        // 146-E: 記念日（任意・本人のホームにだけ出る）
        joinedOn: profile.joinedOn ?? "",
        birthday: profile.birthday ?? "",
        birthdayShare: profile.birthdayShare === true,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      fail(j?.error ?? "保存に失敗しました");
      return;
    }
    // 172: 保存後は今の選択が「保存済み」になる（一覧から外れた語の保持判定に使う）
    setSavedValueKeywords(valueKeywords);
    // 第9便: 保存した内容を「現在の結果」に反映（状態表示を保存済みの値で出すため）
    setProfile((p) =>
      p
        ? {
            ...p,
            needsSurvey:
              p.needsSurvey ||
              Object.keys(surveyValues).length > 0 ||
              Object.keys(surveyDetails).length > 0
                ? {
                    ...(p.needsSurvey ?? {}),
                    values: surveyValues,
                    details: surveyDetails,
                    visibility: surveyVisibility,
                    aiParsed: surveyAiParsed,
                    updatedAt: new Date().toISOString(),
                  }
                : p.needsSurvey,
          }
        : p
    );
    setSurveySavedAt(Date.now());
    setTimeout(() => setSurveySavedAt(null), 6000);
    flash("💾 保存しました");
  };

  // ─── パスワード変更 ───
  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      fail("新しいパスワードは8文字以上にしてください");
      return;
    }
    if (newPassword !== newPassword2) {
      fail("確認用のパスワードが一致しません");
      return;
    }
    setChangingPassword(true);
    setError("");
    const supabase = getSupabaseBrowserClient();
    const { error: pwError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setChangingPassword(false);
    if (pwError) {
      fail(
        /same|different/i.test(pwError.message)
          ? "現在と同じパスワードには変更できません"
          : `パスワードの変更に失敗しました: ${pwError.message}`
      );
      return;
    }
    setNewPassword("");
    setNewPassword2("");
    flash("🔒 パスワードを変更しました。次回から新しいパスワードでログインしてください");
  };

  // ─── 写真アップロード ───
  const upload = useCallback(
    async (kind: "avatar" | "photo" | "survey", file: File) => {
      // PDF（サーベイのみ）はリサイズせずそのまま送る（指示書60）
      const isPdf = kind === "survey" && file.type === "application/pdf";
      const blob = isPdf
        ? file
        : await resizeImageToJpeg(
            file,
            kind === "avatar" ? AVATAR_MAX_EDGE : PHOTO_MAX_EDGE
          );
      const form = new FormData();
      form.set("kind", kind);
      form.set("file", blob, isPdf ? "survey.pdf" : "image.jpg");
      const res = await fetch("/api/profile/photos", {
        method: "POST",
        body: form,
      });
      const j = (await res.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;
      if (!res.ok || !j?.url) {
        throw new Error(j?.error ?? "アップロードに失敗しました");
      }
      return j.url;
    },
    []
  );

  const handleAvatarFiles = async (files: FileList | File[]) => {
    const file = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (!file) return;
    setUploading(true);
    try {
      const url = await upload("avatar", file);
      set("avatarUrl", url);
      flash("📷 アバターを更新しました");
    } catch (e) {
      fail(e instanceof Error ? e.message : "アップロードに失敗しました");
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoFiles = async (files: FileList | File[]) => {
    if (!profile) return;
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    setUploading(true);
    try {
      for (const file of images) {
        const url = await upload("photo", file);
        const uploadedAt = new Date().toISOString();
        setProfile((p) =>
          p ? { ...p, photos: [...p.photos, { url, uploadedAt }] } : p
        );
        setCaptions((c) => ({ ...c, [url]: "" }));
      }
      flash("📷 写真を追加しました");
    } catch (e) {
      fail(e instanceof Error ? e.message : "アップロードに失敗しました");
    } finally {
      setUploading(false);
    }
  };

  // ─── 🧭 サーベイ履歴（指示書182 B）───
  const loadSurveyHistory = async () => {
    try {
      const res = await fetch("/api/profile/survey", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) return;
      const j = (await res.json()) as { entries?: SurveyHistoryEntry[]; showOptionsNotice?: boolean };
      setSurveyHistory(Array.isArray(j.entries) ? j.entries : []);
      setShowSurveyNotice(j.showOptionsNotice === true);
    } catch {
      /* 履歴は補助情報 */
    }
  };

  const dismissSurveyNotice = async () => {
    setShowSurveyNotice(false);
    await fetch("/api/profile/survey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "notice-seen" }),
    }).catch(() => {});
  };

  /** 現在の結果を履歴に移して、新しい結果の入力を始める */
  const handleArchiveSurvey = async () => {
    if (
      !confirm(
        "サーベイを受け直したときに使います。\n今の結果は「過去の結果」に残し、新しい結果の入力を始めます。\n（入力ミスの修正なら、このボタンではなく「入力・編集」でそのまま直せます）\n\nよろしいですか？"
      )
    )
      return;
    setSurveyHistoryBusy(true);
    try {
      const res = await fetch("/api/profile/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string; entries?: SurveyHistoryEntry[] };
      if (!res.ok) {
        fail(j.error ?? "履歴への移動に失敗しました");
        return;
      }
      setSurveyHistory(j.entries ?? []);
      setProfile((p) =>
        p
          ? {
              ...p,
              needsSurvey: {
                visibility: surveyVisibility,
                aiParsed: false,
                updatedAt: new Date().toISOString(),
              },
            }
          : p
      );
      setSurveyValues({});
      setSurveyDetails({});
      setSurveyAiParsed(false);
      setSurveyEditOpen(true);
      flash("📚 前の結果を「過去の結果」に残しました。再受検の結果をアップロードしてください");
    } finally {
      setSurveyHistoryBusy(false);
    }
  };

  const handleDeleteSurveyHistory = async (entry: SurveyHistoryEntry) => {
    if (
      !confirm(
        `${entry.recordedAt.slice(0, 10).replaceAll("-", "/")} の結果を履歴から削除します（画像も削除されます）。\n\n削除すると元に戻せません。よろしいですか？`
      )
    )
      return;
    setSurveyHistoryBusy(true);
    try {
      const res = await fetch("/api/profile/survey", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: entry.id }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string; entries?: SurveyHistoryEntry[] };
      if (!res.ok) {
        fail(j.error ?? "削除に失敗しました");
        return;
      }
      setSurveyHistory(j.entries ?? []);
      flash("🗑️ 履歴から削除しました");
    } finally {
      setSurveyHistoryBusy(false);
    }
  };

  // ─── 🧭 サーベイ画像・AI抽出（指示書58。PDF対応は60） ───
  const handleSurveyFiles = async (files: FileList | File[]) => {
    const file = Array.from(files).find(
      (f) => f.type.startsWith("image/") || f.type === "application/pdf"
    );
    if (!file) return;
    setUploading(true);
    try {
      const url = await upload("survey", file);
      const isPdf = file.type === "application/pdf";
      // 第9便: 差し替えは同じ記録の修正（履歴に移さない・入力済みの数値は残す）
      // 第10便: PDF と画像は別々に持つ（サーバーと同じ振り分け。旧データの imageUrl の PDF は pdfUrl へ）
      setProfile((p) => {
        if (!p) return p;
        const cur = p.needsSurvey;
        const legacyPdf = cur?.imageUrl && isPdfAsset(cur.imageUrl) ? cur.imageUrl : undefined;
        const pdfUrl = isPdf ? url : (cur?.pdfUrl ?? legacyPdf);
        const imageUrl = isPdf ? (legacyPdf ? undefined : cur?.imageUrl) : url;
        return {
          ...p,
          needsSurvey: {
            ...(cur ?? {}),
            visibility: surveyVisibility,
            imageUrl,
            pdfUrl,
            aiParsed: false,
            updatedAt: new Date().toISOString(),
          },
        };
      });
      setSurveyAiParsed(false);
      flash(
        isPdf
          ? "📄 結果PDFを登録しました。点数がまだなら「🤖 AIで数値を読み取る」→ 確認 →「💾 保存」"
          : "🖼 結果画像を登録しました。「🤖 AIで数値を読み取る」→ 確認 →「💾 保存」"
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "アップロードに失敗しました");
    } finally {
      setUploading(false);
    }
  };

  // 第10便: 削除は「そのファイルだけ」（PDFを消しても画像と数値は残す）。数値の直しは「✏️ 数値を手で直す」で。
  const handleDeleteSurveyImage = async (url: string, what: string) => {
    if (!url) return;
    if (!confirm(`${what}を削除しますか？\n（入力済みの点数・詳細15項目はそのまま残ります）`)) return;
    const res = await fetch("/api/profile/photos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      fail(j?.error ?? "削除に失敗しました");
      return;
    }
    setProfile((p) => {
      if (!p?.needsSurvey) return p;
      const { imageUrl, pdfUrl, ...rest } = p.needsSurvey;
      return {
        ...p,
        needsSurvey: {
          ...rest,
          ...(imageUrl && imageUrl !== url ? { imageUrl } : {}),
          ...(pdfUrl && pdfUrl !== url ? { pdfUrl } : {}),
          aiParsed: false,
          updatedAt: new Date().toISOString(),
        },
      };
    });
    setSurveyAiParsed(false);
    flash(`🗑️ ${what}を削除しました（点数・詳細15項目は残っています）`);
  };

  // アップロード済みファイルURL→base64（AI抽出用。Storageはpublic・CORS許可あり。
  // PDFもそのままbase64化してGeminiのinlineDataで渡す・指示書60）
  const surveyImageToBase64 = async (
    url: string
  ): Promise<{ base64: string; mediaType: string }> => {
    const res = await fetch(url);
    if (!res.ok) throw new Error("ファイルの取得に失敗しました");
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result ?? ""));
      r.onerror = () => reject(new Error("ファイルの読み込みに失敗しました"));
      r.readAsDataURL(blob);
    });
    const base64 = dataUrl.split(",")[1] ?? "";
    const mediaType =
      blob.type || (isPdfAsset(url) ? "application/pdf" : "image/jpeg");
    return { base64, mediaType };
  };

  // AIで数値を読み取る（下書き→レビュー表に反映。保存は本人が「💾 保存」で確定）
  const handleSurveyParse = async () => {
    // 第10便: PDF があれば PDF から読む（無ければ画像）
    const url = surveyPdfUrl(profile?.needsSurvey) || profile?.needsSurvey?.imageUrl;
    if (!url) {
      fail("先にサーベイ結果（画像またはPDF）をアップロードしてください");
      return;
    }
    setSurveyParsing(true);
    setError("");
    try {
      const { base64, mediaType } = await surveyImageToBase64(url);
      const res = await fetch("/api/profile/survey-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base64, mediaType }),
      });
      const j = (await res.json().catch(() => null)) as {
        values?: Partial<Record<NeedKey, number>>;
        details?: Record<string, NeedDetailValues>;
        error?: string;
      } | null;
      if (!res.ok) {
        fail(
          j?.error
            ? `AI読み取りに失敗しました: ${j.error}`
            : "AI読み取りに失敗しました。手入力してください"
        );
        return;
      }
      const values = j?.values ?? {};
      const details = j?.details ?? {};
      if (
        Object.keys(values).length === 0 &&
        Object.keys(details).length === 0
      ) {
        fail("数値を読み取れませんでした。手入力してください");
        return;
      }
      setSurveyValues(values);
      setSurveyDetails(details);
      // AI読み取り由来として確定（指示書61）。スライダーは非表示になり、
      // 修正したい場合は削除→再アップロード／再読み取りで対応する
      setSurveyAiParsed(true);
      if (Object.keys(details).length > 0) setShowSurveyDetails(true);
      flash(
        "🤖 AIが読み取りました。レーダーチャートを確認して「💾 保存」で確定してください"
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "AI読み取りに失敗しました");
    } finally {
      setSurveyParsing(false);
    }
  };

  const setSurveyValue = (k: NeedKey, raw: string) => {
    const v = clampNeedValue(raw);
    setSurveyValues((prev) => {
      const next = { ...prev };
      if (v === undefined) delete next[k];
      else next[k] = v;
      return next;
    });
  };

  const setSurveyDetail = (
    itemKey: string,
    field: keyof NeedDetailValues,
    raw: string
  ) => {
    const v = clampNeedValue(raw);
    setSurveyDetails((prev) => {
      const row = { ...(prev[itemKey] ?? {}) };
      if (v === undefined) delete row[field];
      else row[field] = v;
      const next = { ...prev };
      if (Object.keys(row).length === 0) delete next[itemKey];
      else next[itemKey] = row;
      return next;
    });
  };

  const handleDeletePhoto = async (url: string) => {
    if (!confirm("この写真を削除しますか？")) return;
    const res = await fetch("/api/profile/photos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      fail(j?.error ?? "削除に失敗しました");
      return;
    }
    setProfile((p) =>
      p ? { ...p, photos: p.photos.filter((x) => x.url !== url) } : p
    );
    setCaptions((c) => {
      const next = { ...c };
      delete next[url];
      return next;
    });
    flash("🗑️ 写真を削除しました");
  };

  if (!profile) {
    return (
      <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
        <PageHeader title="👤 マイプロフィール" description="読み込み中..." />
      </div>
    );
  }

  // 第9便: サーベイの入力状態（保存済みの値で判定・スタッフ管理と同じ表記）
  const surveyDone = surveyCompletion(profile.needsSurvey ?? null);
  const surveyEditOpen = surveyEditOpenRaw ?? surveyDone.state !== "done";

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="👤 マイプロフィール"
        description="メンバー紹介ページに表示される自分のプロフィールを編集します"
      />

      {/* 第9便: 上部の入口 → 下のサーベイ欄へ直接移動 */}
      <a
        href="#needs-survey"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("needs-survey")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/50 px-3 py-2.5 hover:bg-teal-50 min-h-[48px]"
        data-survey-top-entry
      >
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-900">
          🧭 5つの基本的欲求サーベイ
          <SurveyStateChip state={surveyDone.state} />
        </span>
        <span className="shrink-0 text-xs text-teal-800 underline underline-offset-2">
          {SURVEY_ACTION_LABEL[surveyDone.state]} ↓
        </span>
      </a>

      {/* 162: 登録直後の案内。朝礼など限られた時間でも足止めされないよう、
          入力は必須にせず、ホームへ進む導線をここで明示する。 */}
      {welcome && (
        <div className="rounded-lg border border-teal/30 bg-teal-light/40 p-4 space-y-3">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-teal">
              🎉 ようこそ{profile.name ? `、${profile.name}さん` : ""}
            </h2>
            <p className="text-xs text-foreground/80 leading-relaxed">
              登録が完了し、<strong>ログインした状態</strong>
              です。この先はログインを求められません。
              <br />
              ここはあなたのプロフィール画面です。
              <strong>入力は必須ではありません</strong>
              。あとからいつでも設定できます。
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-teal px-4 text-sm font-medium text-white min-h-[44px] hover:opacity-90 transition-opacity"
            >
              <span>🏠</span>
              <span>ホームへ進む</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-md px-3 text-xs text-muted-foreground min-h-[44px] underline underline-offset-2 hover:text-foreground"
            >
              あとで設定する
            </Link>
          </div>
        </div>
      )}

      {(message || error) && (
        <p
          className={`text-sm rounded-md px-3 py-2 ${
            error
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {error || message}
        </p>
      )}

      {/* 📮 今月あなたに届いたありがとう（0件なら非表示）46R-B */}
      {myThanks.length > 0 && (
        <div className="rounded-lg border border-pink-200 bg-pink-50/50 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-pink-800">
            📮 今月あなたに届いたありがとう（{myThanks.length}件）
          </h2>
          <div className="space-y-2">
            {myThanks.map((t) => (
              <div
                key={t.id}
                className="p-3 bg-white border border-pink-100 rounded-xl"
              >
                <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
                  {t.message}
                </p>
                <p className="text-xs text-gray-500 mt-1.5">
                  {t.fromName} より ·{" "}
                  {new Date(t.createdAt).toLocaleDateString("ja-JP")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* アバター */}
      <FileDropArea testId="avatar" className="p-1">
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <h2 className="text-sm font-semibold">アバター写真</h2>
          <div className="flex items-center gap-4">
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt="アバター"
                className="h-20 w-20 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="h-20 w-20 rounded-full bg-accent flex items-center justify-center text-2xl">
                👤
              </div>
            )}
            <div className="space-y-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => avatarInputRef.current?.click()}
              >
                {uploading ? "アップロード中..." : "画像を選ぶ"}
              </Button>
              <p className="text-xs text-muted-foreground">
                自動で長辺512pxに縮小されます（JPEG）
              </p>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleAvatarFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </FileDropArea>

      {/* 基本情報 */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">基本情報</h2>
        <p className="text-xs text-muted-foreground">
          ログイン中: {email}（プロフィールは本人のみ編集できます）
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="p-name">名前 *</Label>
            <Input
              id="p-name"
              value={profile.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="例：山田 花子"
            />
            {profile.name.includes("@") && (
              <p className="text-xs text-amber-700">
                ⚠️
                表示名がメールアドレスになっています。お名前（例: 楠葉
                展大）を設定しましょう。
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-kana">ふりがな</Label>
            <Input
              id="p-kana"
              value={profile.kana}
              onChange={(e) => set("kana", e.target.value)}
              placeholder="例：やまだ はなこ"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-role">役割（職種）</Label>
            <select
              id="p-role"
              value={profile.role}
              onChange={(e) => set("role", e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="">未設定</option>
              {visibleProfileRoles(roleDefs).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
              {/* 現在の役職が非表示化・削除済みの場合も値が消えないよう選択肢として残す */}
              {profile.role &&
                !visibleProfileRoles(roleDefs).some(
                  (r) => r.id === profile.role
                ) && (
                  <option value={profile.role}>
                    {resolveRole(roleDefs, profile.role).label}
                  </option>
                )}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-message">ひとこと</Label>
            <Input
              id="p-message"
              value={profile.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="例：よろしくお願いします！"
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="p-bio">自己紹介</Label>
          <Textarea
            id="p-bio"
            rows={4}
            value={profile.bio}
            onChange={(e) => set("bio", e.target.value)}
            placeholder="経歴や得意分野、メンバーに知ってほしいことなど"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="p-hobbies">趣味・特技</Label>
          <Textarea
            id="p-hobbies"
            rows={3}
            value={profile.hobbies}
            onChange={(e) => set("hobbies", e.target.value)}
            placeholder="例：カフェ巡り、写真、韓国ドラマ"
          />
        </div>

        {/* メールアドレスの表示希望（既定OFF・詳細ダイアログのみに表示される） */}
        <div className="space-y-1 pt-1">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={profile.showEmail === true}
              onChange={(e) => set("showEmail", e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>
              ✉ メールアドレスをメンバー紹介に表示する
              <span className="block text-xs text-muted-foreground mt-0.5">
                ONにすると、メンバー紹介であなたの詳細を開いた人にメールアドレスが表示されます（一覧カードには表示されません）。
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* 146-E: 記念日（任意・本人のホームにだけ表示。他の人には見えません） */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">
          🎂 記念日
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            任意
          </span>
        </h2>
        <p className="text-xs text-muted-foreground">
          設定すると当日、<strong>あなたのホームにだけ</strong>お祝いが出ます。
          メンバー紹介など他の人の画面には表示されません。空欄にすれば解除できます。
        </p>

        <div>
          <label className="text-xs text-muted-foreground mb-1 block">
            入職日
          </label>
          <input
            type="date"
            value={profile.joinedOn ?? ""}
            onChange={(e) => set("joinedOn", e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            毎年この日に「入職◯周年」のお祝いが出ます。
          </p>
        </div>

        <div>
          <label className="text-xs text-muted-foreground mb-1 block">
            誕生日
          </label>
          <input
            type="date"
            value={
              profile.birthday
                ? `2000-${profile.birthday}`
                : ""
            }
            onChange={(e) =>
              set("birthday", e.target.value ? e.target.value.slice(5) : "")
            }
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            月日だけを保存します（年齢が分かる情報は保存しません）。年の欄は無視されます。
          </p>
          {/* 第90便: 誕生月のお祝い（花束・当日のチワワのひとこと）に名前を出すか。既定OFF */}
          <label className="mt-2 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={profile.birthdayShare === true} onChange={(e) => set("birthdayShare", e.target.checked)} />
            誕生月に、みんなにお祝いしてもらう（チワワの部屋の花束と、当日のお祝いのひとことに名前が出ます。日付や年齢は出ません）
          </label>
        </div>
      </div>

      {/* もっと自己紹介（カスタム項目・すべて任意） */}
      {fieldDefs.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <h2 className="text-sm font-semibold">
            ✨ もっと自己紹介
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              書きたい項目だけでOK
            </span>
          </h2>
          {fieldDefs.map((f) => {
            const value = profile.customFields[f.id] ?? "";
            const isPrivate =
              profile.customFieldsPrivacy?.[f.id] === "private";
            const togglePrivacy = () =>
              set("customFieldsPrivacy", {
                ...(profile.customFieldsPrivacy ?? {}),
                [f.id]: isPrivate ? "public" : "private",
              });
            return (
            <div key={f.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`cf-${f.id}`}>{f.label}</Label>
                {/* 開示トグル（指示書52。既定=公開。空値はグレーアウトで操作不要） */}
                <button
                  type="button"
                  onClick={togglePrivacy}
                  disabled={!value.trim()}
                  title={
                    isPrivate
                      ? "自分にだけ見えます（クリックで公開に）"
                      : "メンバー紹介に表示されます（クリックで自分のみに）"
                  }
                  className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${
                    !value.trim()
                      ? "border-gray-200 text-gray-300 cursor-default"
                      : isPrivate
                        ? "border-amber-300 bg-amber-50 text-amber-700"
                        : "border-teal-200 bg-teal-50 text-teal-700"
                  }`}
                >
                  {isPrivate ? "🔒 自分のみ" : "🌐 公開"}
                </button>
              </div>
              {f.type === "textarea" ? (
                <Textarea
                  id={`cf-${f.id}`}
                  rows={3}
                  value={profile.customFields[f.id] ?? ""}
                  onChange={(e) =>
                    set("customFields", {
                      ...profile.customFields,
                      [f.id]: e.target.value,
                    })
                  }
                  placeholder={f.placeholder}
                />
              ) : (
                <Input
                  id={`cf-${f.id}`}
                  value={profile.customFields[f.id] ?? ""}
                  onChange={(e) =>
                    set("customFields", {
                      ...profile.customFields,
                      [f.id]: e.target.value,
                    })
                  }
                  placeholder={f.placeholder}
                />
              )}
            </div>
            );
          })}
          <p className="text-xs text-muted-foreground">
            入力内容は「💾 保存」ボタンで保存されます。🔒にした項目は自分にだけ見え、メンバー紹介には表示されません。
          </p>
        </div>
      )}

      {/* 共有写真 */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">
          共有写真{" "}
          <span className="text-xs font-normal text-muted-foreground">
            {profile.photos.length} / {MAX_SHARED_PHOTOS} 枚
          </span>
        </h2>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handlePhotoFiles(e.dataTransfer.files);
          }}
          onClick={() => photosInputRef.current?.click()}
          className={`rounded-lg border-2 border-dashed p-6 text-center text-sm cursor-pointer transition-colors ${
            dragOver
              ? "border-teal bg-teal-light/40"
              : "border-border text-muted-foreground hover:bg-accent"
          }`}
        >
          {uploading
            ? "アップロード中..."
            : "ここに画像をドラッグ&ドロップ、またはクリックして選択（複数可・長辺1600pxに自動縮小）"}
          <input
            ref={photosInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handlePhotoFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {profile.photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {profile.photos.map((p) => (
              <div
                key={p.url}
                className="rounded-lg border border-border overflow-hidden bg-background"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.url}
                  alt={p.caption || "共有写真"}
                  className="w-full aspect-square object-cover"
                />
                <div className="p-2 space-y-1.5">
                  <Input
                    value={captions[p.url] ?? ""}
                    onChange={(e) =>
                      setCaptions((c) => ({ ...c, [p.url]: e.target.value }))
                    }
                    placeholder="キャプション（任意）"
                    className="h-8 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(p.url)}
                    className="text-xs text-foreground/60 hover:text-red-600"
                  >
                    🗑️ 削除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          キャプションは「保存」ボタンで反映されます。
        </p>
      </div>

      {/* 💎 大切にしている価値観（指示書68→172。常に公開・🌐/🔒トグルなし。語・個数は管理画面の設定に追従） */}
      {(() => {
        const vkMax = vkConfig.max;
        const vkMin = vkConfig.min;
        const full = valueKeywords.length >= vkMax;
        // 一覧から外れた語で、この人がまだ選択している分（解除はできるが新たには選べない）
        const retiredSelected = valueKeywords.filter(
          (id) => !vkConfig.words.some((w) => w.id === id)
        );
        return (
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-semibold">
              💎 大切にしている価値観（{vkMin}〜{vkMax}個）
            </h2>
            <p className="text-xs text-muted-foreground">
              {vkConfig.words.length}語の中から、あなたが大切にしている価値観を{vkMin}〜{vkMax}個選んでください。メンバー紹介に表示されます。相互理解のための共有です（評価・優劣付けには使いません）。
            </p>
            <p className="text-xs">
              {full ? (
                <span className="text-amber-700">
                  {valueKeywords.length}個選択中（上限です。変更するには選択中のものを解除してください）
                </span>
              ) : valueKeywords.length > 0 ? (
                <span className="text-teal-700">
                  {valueKeywords.length}個選択中（あと
                  {vkMax - valueKeywords.length}個まで選べます）
                </span>
              ) : (
                <span className="text-muted-foreground">未選択です</span>
              )}
              {valueKeywords.length > 0 && valueKeywords.length < vkMin && (
                <span className="text-muted-foreground">
                  {" "}
                  — あと{vkMin - valueKeywords.length}
                  個選ぶと、より伝わりやすくなります
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {vkConfig.words.map((word) => {
                const selected = valueKeywords.includes(word.id);
                return (
                  <button
                    key={word.id}
                    type="button"
                    disabled={!selected && full}
                    onClick={() =>
                      setValueKeywords((prev) =>
                        prev.includes(word.id)
                          ? prev.filter((w) => w !== word.id)
                          : normalizeValueKeywords(
                              [...prev, word.id],
                              vkConfig,
                              savedValueKeywords
                            )
                      )
                    }
                    className={
                      selected
                        ? "rounded-full border border-teal-600 bg-teal-600 px-3 py-1 text-sm text-white"
                        : full
                          ? "rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm text-slate-300 cursor-not-allowed"
                          : "rounded-full border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                    }
                  >
                    {word.label}
                  </button>
                );
              })}
            </div>
            {retiredSelected.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">
                  現在の一覧にはない語（選択は残っています。解除すると再び選べません）
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {retiredSelected.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setValueKeywords((prev) => prev.filter((w) => w !== id))
                      }
                      className="rounded-full border border-teal-600 bg-teal-600/80 px-3 py-1 text-sm text-white"
                      title="解除する"
                    >
                      {valueKeywordLabel(vkConfig, id)} ×
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              選択は「💾 保存」ボタンで確定します。
            </p>
          </div>
        );
      })()}

      {/* 🧭 5つの基本的欲求サーベイ（指示書58 → 第9便: 「現在の結果」を先頭に・状態でボタン名が変わる） */}
      <div
        id="needs-survey"
        className="scroll-mt-20 rounded-lg border border-border bg-card p-4 space-y-4"
        data-survey-section
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">🧭 5つの基本的欲求サーベイ</h2>
          <SurveyStateChip state={surveyDone.state} />
        </div>
        {/* 277: 院長が「院長は欲求サーベイの資料とデータを見る」を ON にしている間だけ、上に短い文とお知らせを出す */}
        {directorView?.on && directorView.texts && (
          <p className="rounded-md border border-indigo-200 bg-indigo-50/60 p-2 text-xs leading-relaxed text-indigo-950" data-survey-director-banner>
            {directorView.texts.banner}
          </p>
        )}
        <NeedsDirectorNoticeInline />
        {/* 182 A-5: 「公開」のままで新しい選択肢を見ていない人にだけ1回出す（見たらサーバーに印を残す） */}
        {showSurveyNotice && (
          <div
            className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2"
            role="status"
            data-survey-notice
          >
            <p className="leading-relaxed">{SURVEY_OPTIONS_NOTICE}</p>
            <button
              type="button"
              onClick={() => void dismissSurveyNotice()}
              className="text-xs px-3 py-1.5 rounded-full border border-amber-400 bg-white text-amber-900 min-h-[36px]"
            >
              わかりました
            </button>
          </div>
        )}

        {/* 第5便（院長決定）: 院内方針にまだそろっていない人だけ、確認のボタン（無告知では変えない）
            第30便: いちばん上に出し、「確認しました」を押すだけで保存まで済む（「💾 保存」を探さなくてよい） */}
        {surveyVisibility !== "public_details" && (
          <div id="needs-survey-policy" className="scroll-mt-20 rounded-lg border-2 border-amber-300 bg-amber-50 p-3 space-y-2" data-survey-policy="pending">
            <p className="text-sm font-bold text-amber-950">🌱 サーベイの共有方法が、みんな同じになりました</p>
            <p className="text-xs text-amber-900 leading-relaxed">
              以前は3つから選んでいただいていましたが、お互いの違いを知って関わり方を工夫できるよう、全員同じ共有方法にしました。
              メンバー紹介で、仲間にもグラフ・結果・詳細15項目の「欲求」が見えるようになります（「注力」「現況」は本人だけのままです）。
              これまでの回答の中身は変わりません。
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                policyConfirmRef.current = true;
                setSurveyVisibility("public_details");
              }}
              className="w-full rounded-md bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700 min-h-[44px] disabled:opacity-50"
              data-survey-policy-agree
            >
              {saving ? "保存中…" : "✅ 確認しました"}
            </button>
          </div>
        )}

        {/* ── 現在の結果（第9便: 先頭） ── */}
        <section className="rounded-lg border border-teal-200 bg-teal-50/30 p-3 space-y-3" data-survey-current>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-bold text-gray-900">📊 現在の結果</p>
            {surveyDone.state !== "none" && profile.needsSurvey?.updatedAt && (
              <p className="text-[11px] text-muted-foreground">
                最終更新 {profile.needsSurvey.updatedAt.slice(0, 10).replaceAll("-", "/")}
              </p>
            )}
          </div>
          {surveyDone.state === "none" ? (
            <p className="text-xs text-gray-700 leading-relaxed">
              まだ登録されていません。お手元のサーベイ結果（PDF）を登録すると、AIが数値を読み取ります。
            </p>
          ) : (
            // 第10便: メンバー紹介と同じ並び ①5項目の数値入りグラフ ②サーベイPDFを開く ③詳細15項目を見る
            <div className="space-y-2">
              <div className="flex justify-center">
                <NeedsRadarChart values={radarValuesOf(profile.needsSurvey ?? null)} size={220} />
              </div>
              {surveyPdfUrl(profile.needsSurvey) ? (
                <a
                  href={surveyPdfUrl(profile.needsSurvey)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-md border border-teal-300 bg-white px-3 text-sm text-teal-800 hover:bg-teal-50 min-h-[44px]"
                  data-survey-open-pdf
                >
                  📄 サーベイPDFを開く
                </a>
              ) : (
                <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-survey-pdf-missing>
                  ⚠️ {surveyDone.hasPicture ? SURVEY_MISSING.pdfImageOnly : SURVEY_MISSING.pdf}
                </p>
              )}
              <details className="rounded-md border border-border bg-white px-3 py-2">
                <summary className="cursor-pointer text-xs text-teal-700 underline underline-offset-2">
                  詳細15項目を見る（{surveyDone.detailsFilled}/15）
                </summary>
                <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  {NEED_DETAIL_ITEMS.map((item) => (
                    <li key={item.key} className="flex justify-between gap-2 border-b border-border/40 py-0.5">
                      <span>{item.label}</span>
                      <span className="tabular-nums">{profile.needsSurvey?.details?.[item.key]?.desire ?? "—"}</span>
                    </li>
                  ))}
                </ul>
              </details>
              {surveyPictureUrl(profile.needsSurvey) && (
                <a
                  href={surveyPictureUrl(profile.needsSurvey)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-[11px] text-muted-foreground underline underline-offset-2"
                >
                  🖼 登録済みの結果画像を開く
                </a>
              )}
            </div>
          )}
          {/* 次にすること（スタッフ管理の「お願い」と同じ文） */}
          {surveyDone.state !== "done" ? (
            <div className="rounded-md bg-white border border-amber-200 p-2.5" data-survey-todo>
              <p className="text-xs font-bold text-amber-900">次にすること</p>
              <ul className="mt-1 space-y-0.5 text-xs text-amber-900">
                {surveyDone.todo.map((t) => (
                  <li key={t}>・{t}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-teal-800" data-survey-complete>
              ✅ そろっています（結果PDF・5つの欲求の点数・詳細15項目・共有方法の確認）
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setSurveyEditOpen(true);
              if (surveyDone.detailsFilled < 15 && surveyDone.state !== "none") setShowSurveyDetails(true);
              setTimeout(
                () => document.getElementById("needs-survey-edit")?.scrollIntoView({ behavior: "smooth", block: "start" }),
                50
              );
            }}
            className="w-full rounded-md bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700 min-h-[44px]"
            data-survey-main-action
          >
            {surveyDone.state === "done" ? "✏️ " : "✍️ "}
            {SURVEY_ACTION_LABEL[surveyDone.state]}
          </button>
        </section>

        {/* ── 共有範囲（院内方針・短く） ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs" data-survey-visibility data-survey-policy={surveyVisibility === "public_details" ? "done" : "pending"}>
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 leading-relaxed text-emerald-950">
            <p className="font-bold">👥 スタッフ・管理者に共有されるもの</p>
            <p className="mt-0.5">レーダーチャート／結果PDF・結果画像／詳細15項目の「欲求」の値</p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 leading-relaxed text-slate-800">
            <p className="font-bold">🔒 本人だけが見られるもの</p>
            <p className="mt-0.5">
              「注力」「現況」の入力値
              {directorView?.on && <span className="block text-[11px] text-slate-600">{PROFILE_FOCUS_NOTE_ON}</span>}
            </p>
          </div>
        </div>
        {/* ── 入力・編集（同じ記録を更新する） ── */}
        {surveyEditOpen && (
          <section id="needs-survey-edit" className="scroll-mt-20 rounded-lg border border-border p-3 space-y-4" data-survey-edit>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-gray-900">✍️ 入力・編集</p>
              <button
                type="button"
                onClick={() => setSurveyEditOpen(false)}
                className="text-xs text-muted-foreground underline underline-offset-2"
              >
                閉じる
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              ここでの修正（入力ミス・画像の撮り直し）は<strong>現在の結果をそのまま更新</strong>します。
              受け直した新しい結果は、下の「📚 過去の結果」にある「🆕 再受検した結果を追加する」から入れてください。
            </p>

            {/* ① 結果画像・PDF */}
            <div className="flex flex-wrap gap-4 items-start">
              <div className="space-y-2 w-full sm:w-56">
                <p className="text-xs font-medium text-gray-800">① 結果PDF（必須）・結果画像（任意）</p>
                {/* 結果PDF */}
                <div className="rounded-lg border border-border bg-white p-2.5 space-y-1.5" data-survey-pdf-slot>
                  {surveyPdfUrl(profile.needsSurvey) ? (
                    <>
                      <a
                        href={surveyPdfUrl(profile.needsSurvey)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-xs text-teal-700 underline underline-offset-2"
                      >
                        📄 サーベイPDFを開く
                      </a>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => surveyPdfInputRef.current?.click()}
                          className="text-xs text-teal-700 underline underline-offset-2 min-h-[32px]"
                        >
                          🔄 PDFを差し替える
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSurveyImage(surveyPdfUrl(profile.needsSurvey), "結果PDF")}
                          className="text-xs text-foreground/60 hover:text-red-600 underline underline-offset-2 min-h-[32px]"
                        >
                          🗑️ 削除
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => surveyPdfInputRef.current?.click()}
                      disabled={uploading}
                      className="w-full rounded-md border-2 border-dashed border-teal-300 bg-teal-50/40 px-3 py-4 text-xs text-teal-800 hover:bg-teal-50 disabled:opacity-50"
                      data-survey-add-pdf
                    >
                      {uploading ? "アップロード中..." : "📄 結果PDFを追加する"}
                    </button>
                  )}
                </div>
                {/* 結果画像（任意・PDFが無いときの代わり。PDFを足しても消えない） */}
                <div className="rounded-lg border border-border bg-white p-2.5 space-y-1.5">
                  {surveyPictureUrl(profile.needsSurvey) ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={surveyPictureUrl(profile.needsSurvey)}
                        alt="サーベイ結果画像"
                        className="w-full rounded border border-border object-contain max-h-48 bg-white"
                      />
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => surveyInputRef.current?.click()}
                          className="text-xs text-teal-700 underline underline-offset-2 min-h-[32px]"
                        >
                          🔄 画像を差し替える
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSurveyImage(surveyPictureUrl(profile.needsSurvey), "結果画像")}
                          className="text-xs text-foreground/60 hover:text-red-600 underline underline-offset-2 min-h-[32px]"
                        >
                          🗑️ 削除
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => surveyInputRef.current?.click()}
                      disabled={uploading}
                      className="w-full text-xs text-muted-foreground underline underline-offset-2 min-h-[36px]"
                    >
                      📷 結果画像を追加する（任意）
                    </button>
                  )}
                </div>
                <input
                  ref={surveyPdfInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleSurveyFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={surveyInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleSurveyFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSurveyParse}
                  disabled={
                    surveyParsing ||
                    uploading ||
                    !(surveyPdfUrl(profile.needsSurvey) || profile.needsSurvey?.imageUrl)
                  }
                  className="w-full min-h-[40px]"
                >
                  {surveyParsing ? "読み取り中..." : "🤖 AIで数値を読み取る"}
                </Button>
                <p className="text-[11px] text-muted-foreground">
                  AIの読み取りは目安（下書き）です。お手元の結果と見比べてから保存してください。
                </p>
              </div>

              {/* レーダーチャート即時プレビュー（入力中の値） */}
              <div className="flex-1 min-w-[220px] flex flex-col items-center">
                <p className="text-[11px] text-muted-foreground">入力中の値のプレビュー</p>
                <NeedsRadarChart values={surveyValues} size={220} />
              </div>
            </div>

            {/* ② 5つの欲求の点数 */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-800">② 5つの欲求の点数</p>
              {surveyAiParsed ? (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    AIの読み取り結果が入っています（プレビューのラベルで確認できます）。
                  </p>
                  <button
                    type="button"
                    onClick={() => setSurveyAiParsed(false)}
                    className="text-xs px-3 py-1.5 rounded-full border border-teal-300 text-teal-800 hover:bg-teal-50 min-h-[36px]"
                    data-survey-manual-fix
                  >
                    ✏️ 数値を手で直す
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {NEED_KEYS.map((k) => (
                    <div key={k} className="flex items-center gap-2">
                      <span className="text-xs text-foreground/70 w-16 shrink-0">{NEED_LABELS[k]}</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={surveyValues[k] ?? 0}
                        onChange={(e) => setSurveyValue(k, e.target.value)}
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={100}
                        value={surveyValues[k] ?? ""}
                        onChange={(e) => setSurveyValue(k, e.target.value)}
                        className="h-9 w-20 text-sm"
                        placeholder="—"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ③ 詳細15項目（欲求） */}
            <div>
              <button
                type="button"
                onClick={() => setShowSurveyDetails((s) => !s)}
                className="text-xs font-medium text-teal-700 underline underline-offset-2 min-h-[32px]"
              >
                {showSurveyDetails ? "▼ ③ 詳細15項目を閉じる" : "▶ ③ 詳細15項目（欲求）を見る・入力する"}
              </button>
              {showSurveyDetails && (
                <div className="overflow-x-auto mt-2">
                  {/* 表示は「項目／欲求」の2列のみ（指示書61）。5グループごとに見出し行＋色＋区切り線（指示書62） */}
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-muted-foreground border-b border-border">
                        <th className="text-left py-1.5 pr-2 font-medium">項目</th>
                        <th className="text-center py-1.5 px-1 font-medium">欲求</th>
                      </tr>
                    </thead>
                    <tbody>
                      {NEEDS_GROUPS.map((group) => {
                        const s = NEED_GROUP_STYLE[group.key];
                        return (
                          <Fragment key={group.key}>
                            <tr className={`${s.headerBg} border-t-2 border-border`}>
                              <td colSpan={2} className="py-1.5 px-2">
                                <span className={`inline-block h-2 w-2 rounded-full mr-1.5 align-middle ${s.dot}`} />
                                <span className={`font-semibold ${s.text}`}>{group.label}</span>
                              </td>
                            </tr>
                            {group.items.map((item) => (
                              <tr key={item.key} className={`border-b border-border/50 border-l-4 ${s.rowBorder}`}>
                                <td className="py-1 pl-2 pr-2 whitespace-nowrap">{item.label}</td>
                                <td className="py-1 px-1 text-center">
                                  {surveyAiParsed ? (
                                    <span className="tabular-nums">{surveyDetails[item.key]?.desire ?? "—"}</span>
                                  ) : (
                                    <Input
                                      type="number"
                                      inputMode="numeric"
                                      min={0}
                                      max={100}
                                      value={surveyDetails[item.key]?.desire ?? ""}
                                      onChange={(e) => setSurveyDetail(item.key, "desire", e.target.value)}
                                      className="h-8 w-16 text-xs mx-auto"
                                      placeholder="—"
                                    />
                                  )}
                                </td>
                              </tr>
                            ))}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ④ 保存 */}
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
              <Button onClick={handleSave} disabled={saving || uploading} className="min-h-[44px]" data-survey-save>
                {saving ? "保存中..." : "💾 保存"}
              </Button>
              {surveySavedAt && (
                <span className="text-sm font-medium text-teal-700" role="status" data-survey-saved>
                  ✅ 保存しました
                </span>
              )}
            </div>
          </section>
        )}

        {/* ── 過去の結果（下部・開いて見る） ── */}
        <details className="rounded-md border border-border p-2" data-survey-history>
          <summary className="cursor-pointer select-none text-xs font-medium text-gray-800 min-h-[32px] flex items-center">
            📚 過去の結果（{surveyHistory.length}件）・再受検した結果の追加
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-[11px] text-muted-foreground leading-relaxed" data-survey-history-note>
              {SURVEY_HISTORY_NOTE}
            </p>
            <button
              type="button"
              onClick={() => void handleArchiveSurvey()}
              disabled={
                surveyHistoryBusy ||
                !(profile.needsSurvey?.imageUrl || profile.needsSurvey?.pdfUrl || Object.keys(surveyValues).length > 0 || Object.keys(surveyDetails).length > 0)
              }
              className="text-xs px-3 py-1.5 rounded-full border border-teal-300 text-teal-800 hover:bg-teal-50 disabled:opacity-40 min-h-[40px]"
              title="サーベイを受け直したときだけ使います。今の結果は過去の結果に残ります"
              data-survey-retake
            >
              🆕 再受検した結果を追加する
            </button>
            <p className="text-[11px] text-muted-foreground">
              ※ 受け直したときだけ使います。入力ミスの修正は上の「入力・編集」でそのまま直せます。
            </p>
            {surveyHistory.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">まだ過去の結果はありません。</p>
            ) : (
              <ul className="space-y-1.5">
                {surveyHistory
                  .slice()
                  .reverse()
                  .map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-white p-2">
                      {h.pdfUrl && (
                        <a href={h.pdfUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-700 underline">
                          📄 PDF
                        </a>
                      )}
                      {h.imageUrl ? (
                        isPdfAsset(h.imageUrl) ? (
                          <a href={h.imageUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-700 underline">
                            📄 PDF
                          </a>
                        ) : (
                          <a href={h.imageUrl} target="_blank" rel="noopener noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={h.imageUrl} alt="過去のサーベイ結果" className="w-12 h-12 rounded object-cover border border-border" />
                          </a>
                        )
                      ) : h.pdfUrl ? null : (
                        <span className="w-12 h-12 rounded border border-dashed border-border text-[10px] text-muted-foreground flex items-center justify-center">
                          画像なし
                        </span>
                      )}
                      <span className="min-w-0 flex-1 text-[11px] text-gray-800">
                        <span className="block">{h.recordedAt.slice(0, 10).replaceAll("-", "/")}</span>
                        <span className="block text-muted-foreground">
                          {NEED_KEYS.filter((k) => typeof h.values[k] === "number")
                            .map((k) => `${NEED_LABELS[k]} ${h.values[k]}`)
                            .join(" / ") || "点数なし"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSurveyHistory(h)}
                        disabled={surveyHistoryBusy}
                        className="text-[11px] px-2.5 py-1.5 rounded-full border border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-40 min-h-[36px]"
                      >
                        🗑 削除
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </details>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          数値は相互理解のためのもので、評価や優劣付けには使いません。
          {directorView?.on ? PROFILE_ADMIN_NOTE_ON : PROFILE_ADMIN_NOTE_OFF}
        </p>
      </div>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving || uploading}>
          {saving ? "保存中..." : "💾 保存"}
        </Button>
      </div>

      {/* 192 B: 院内端末用の番号（番号ログインがON、または検証用アカウントのときだけ出る） */}
      <TerminalPinSection />

      {/* パスワード変更 */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">🔒 パスワード変更</h2>
        <p className="text-xs text-muted-foreground">
          仮パスワードでログインした方は、ここで自分のパスワードに変更してください（8文字以上）。
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="p-new-password">新しいパスワード</Label>
            <Input
              id="p-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8文字以上"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-new-password2">新しいパスワード（確認）</Label>
            <Input
              id="p-new-password2"
              type="password"
              autoComplete="new-password"
              value={newPassword2}
              onChange={(e) => setNewPassword2(e.target.value)}
              placeholder="もう一度入力"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={handleChangePassword}
            disabled={changingPassword || !newPassword || !newPassword2}
          >
            {changingPassword ? "変更中..." : "パスワードを変更"}
          </Button>
        </div>
      </div>
    </div>
  );
}
