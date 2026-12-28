"use client";

// スタッフ連絡先の本体（指示書169）
// 画面に到達できている時点でサーバー側の認可は通っている（ここでの出し分けは体裁のみ）。
//
// 一覧は氏名と主要な連絡先だけ、詳細は全項目（169-3-3）。
// 登録・修正は管理者と「編集も任せる人」（第5便 canEdit。API側でも判定をやり直している）。
// 削除と家族構成の表示・編集は管理者のみ（169-1-2・179 D）。
// 退職者（無効化されたアカウント）は既定で隠し、切り替えで見られる（169-3-4）。
// 第6便: ?q=氏名 で来たとき検索欄を埋め、1人に決まればその人を開く。連絡先が
// まだ無ければ（編集できる人には）氏名入りの登録フォームを開く＝スタッフ管理からの一本道。

import { maternityPlan } from "@/lib/maternity";
import { StaffAdminTabs } from "@/components/admin/StaffAdminTabs";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EMERGENCY_MAX,
  FAMILY_MAX,
  createStaffContact,
  deleteStaffContact,
  emptyStaffContact,
  fetchStaffContacts,
  matchStaffContact,
  patchStaffContact,
  sortStaffContacts,
  type EmergencyContact,
  type FamilyMember,
  type StaffContact,
  type StaffContactInput,
  EMPLOYMENT_OPTIONS,
  employmentLabel,
} from "@/lib/staff-contacts";
import type { EmploymentStatus } from "@/lib/staff-contacts";
import { FAMILY_NOTICE } from "@/lib/staff-growth";
import { foldForSearch } from "@/lib/text-normalize";
import { normalizePersonName } from "@/lib/staff-sheet";
import { loadProfilesIndex } from "@/lib/staff-profiles";
import type { StaffProfileIndexEntry } from "@/lib/staff-profiles";

export function StaffContactsBoard({
  isAdmin,
  canEdit = isAdmin,
  initialKeyword = "",
}: {
  isAdmin: boolean;
  /** 登録・修正ができる人（管理者＋「編集も任せる人」）。削除・家族構成は isAdmin のみ */
  canEdit?: boolean;
  /** ?q=氏名（スタッフ管理の行の「📇 連絡先」から） */
  initialKeyword?: string;
}) {
  const [contacts, setContacts] = useState<StaffContact[]>([]);
  const [retired, setRetired] = useState<Set<string>>(new Set());
  const [testIds, setTestIds] = useState<Set<string>>(new Set());
  const [members, setMembers] = useState<StaffProfileIndexEntry[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [keyword, setKeyword] = useState(initialKeyword);
  /** ?q= から来た1回だけの自動オープンを済ませたか */
  const [autoOpened, setAutoOpened] = useState(false);
  const [showRetired, setShowRetired] = useState(false);
  const [expanded, setExpanded] = useState("");
  // 第67便: 保存した人のカードへ移動して、少しのあいだ色をつける
  const [flashId, setFlashId] = useState("");
  useEffect(() => {
    if (!flashId) return;
    const t1 = setTimeout(() => document.querySelector(`[data-staff-contact-id="${flashId}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    const t2 = setTimeout(() => setFlashId(""), 3000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [flashId]);
  /** "" = 閉じている / "new" = 新規登録 / それ以外 = そのidを編集中 */
  const [editing, setEditing] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [json, idx] = await Promise.all([
        fetchStaffContacts(),
        // 名簿は「アカウントの紐付け」を選ぶ登録フォームでしか使わないので、
        // 編集できない人のためには取りに行かない（第5便: 編集を任された人も使う）
        canEdit
          ? loadProfilesIndex().catch(() => [] as StaffProfileIndexEntry[])
          : Promise.resolve([] as StaffProfileIndexEntry[]),
      ]);
      setContacts(json.contacts);
      setRetired(new Set(json.retiredUserIds));
      setTestIds(new Set(Array.isArray(json.testUserIds) ? (json.testUserIds as string[]) : []));
      setTableMissing(json.tableMissing);
      setMembers(idx);
    } catch (e) {
      setError(e instanceof Error ? e.message : "読み込みに失敗しました");
    } finally {
      setLoaded(true);
    }
  }, [canEdit]);

  useEffect(() => {
    void load();
  }, [load]);

  const isRetired = useCallback(
    (c: StaffContact) => !!c.userId && retired.has(c.userId),
    [retired]
  );

  // 氏名は空白の有無で揺れるため、正規化名の一致も「同じ人」とみなす（統合はしない・開くだけ）
  // 第67便: 職種（スタッフの自己紹介の役割）もさがせる・表に出す
  const roleOf = useMemo(() => new Map(members.map((m) => [m.userId, m.role ?? ""])), [members]);
  const hitsName = useCallback(
    (c: StaffContact, q: string) => {
      if (!q.trim()) return true;
      if (matchStaffContact(c, q) || normalizePersonName(c.name) === normalizePersonName(q)) return true;
      // 第67便: 関係先の名簿と同じさがし方（全角/半角・ひらがな/カタカナ・スペース・ハイフンを気にしない）
      const qf = foldForSearch(q);
      return foldForSearch([c.name, c.kana, c.address, c.phoneMobile, c.phoneHome, c.privateEmail, c.memo, roleOf.get(c.userId) ?? ""].join(" ")).includes(qf);
    },
    [roleOf]
  );

  const visible = useMemo(() => {
    const list = contacts.filter(
      (c) =>
        (showRetired || !isRetired(c)) && hitsName(c, keyword)
    );
    return sortStaffContacts(list);
  }, [contacts, showRetired, keyword, isRetired, hitsName]);

  const retiredCount = useMemo(
    () => contacts.filter(isRetired).length,
    [contacts, isRetired]
  );

  // 第6便: ?q=氏名 で来たとき（スタッフ管理の「📇 連絡先」）、読み込み後に1回だけ
  // その人を自動で開く。1人に決まらなければ検索欄に入れるだけ（推測で開かない）。
  // まだ連絡先が無い人なら、編集できる人には氏名入りの登録フォームを開く。
  useEffect(() => {
    if (autoOpened || !loaded || !initialKeyword) return;
    setAutoOpened(true);
    const hits = contacts.filter((c) => hitsName(c, initialKeyword));
    if (hits.length === 1) {
      setExpanded(hits[0].id);
      if (isRetired(hits[0])) setShowRetired(true);
      return;
    }
    if (hits.length === 0 && canEdit) setEditing("new");
  }, [autoOpened, loaded, initialKeyword, contacts, canEdit, isRetired, hitsName]);

  /** 新規登録フォームの初期値（?q= の氏名がまだ無ければ入れておく） */
  const newInitial = useMemo(() => {
    const e = emptyStaffContact();
    if (initialKeyword && !contacts.some((c) => hitsName(c, initialKeyword))) {
      e.name = initialKeyword;
    }
    return e;
  }, [initialKeyword, contacts, hitsName]);

  const flash = (text: string) => {
    setMsg(text);
    setError("");
  };

  const submit = async (id: string, input: StaffContactInput) => {
    setBusy(true);
    setError("");
    try {
      if (id === "new") {
        const created = await createStaffContact(input);
        setContacts((prev) => [...prev, created]);
        flash("💾 連絡先を登録しました");
        setKeyword("");
        setFlashId(created.id);
      } else {
        const saved = await patchStaffContact(id, input);
        setContacts((prev) => prev.map((c) => (c.id === id ? saved : c)));
        flash("💾 連絡先を更新しました");
        setFlashId(id);
      }
      setEditing("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: StaffContact) => {
    if (
      !confirm(
        `${c.name} さんの連絡先を削除します。\n\n削除すると元に戻せません（緊急連絡先も一緒に消えます）。よろしいですか？`
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await deleteStaffContact(c.id);
      setContacts((prev) => prev.filter((x) => x.id !== c.id));
      setEditing("");
      setExpanded("");
      flash("🗑 連絡先を削除しました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  if (tableMissing) {
    return (
      <div className="max-w-2xl mx-auto p-4">
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <p className="text-sm font-medium text-gray-900">
            📇 スタッフ連絡先の準備がまだ終わっていません
          </p>
          <p className="text-xs text-gray-700 mt-2 leading-relaxed">
            データの保存先（テーブル）がまだ作られていません。
            <code className="mx-1">
              ~/Downloads/169_スタッフ連絡先_テーブル作成.sql
            </code>
            を Supabase の SQL Editor で実行してください。
            実行後にこのページを再読み込みすると使えるようになります。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-3 sm:p-4 space-y-3">
      <StaffAdminTabs />
      <header>
        <h1 className="text-lg font-bold text-gray-900">📇 スタッフ連絡先</h1>
        <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">
          緊急時に連絡を取るための記録です。
          <strong>画面の撮影・転記・院外への持ち出しはしないでください。</strong>
          {isAdmin ? (
            <>
              <br />
              登録・修正は管理者と「編集も任せる人」（⚙ 設定で指名）、削除と家族構成は管理者だけが行えます。
            </>
          ) : canEdit ? (
            <>
              <br />
              あなたは<strong>登録・修正ができます</strong>（削除と、ご家族・保証人の情報の表示は管理者のみです）。
            </>
          ) : (
            <>
              <br />
              内容の修正が必要なときは<strong>院長にお伝えください</strong>
              （この画面からは変更できません）。
            </>
          )}
        </p>
      </header>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
          {error}
        </p>
      )}
      {msg && (
        <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-2">
          {msg}
        </p>
      )}

      {/* 検索・絞り込み（169-3-3） */}
      <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-2">
        <input
          type="search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="🔎 さがす（氏名・ふりがな・職種・電話・住所など）"
          aria-label="スタッフ連絡先をさがす"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-base min-h-[44px]"
        />
        {keyword.trim() && (
          <p className="text-xs text-gray-600">
            「{keyword.trim()}」で {visible.length}人
            <button type="button" onClick={() => setKeyword("")} className="ml-2 underline underline-offset-2">
              消す
            </button>
          </p>
        )}
        <label className="flex items-center gap-2 text-[11px] text-gray-700 min-h-[36px]">
          <input
            type="checkbox"
            checked={showRetired}
            onChange={(e) => setShowRetired(e.target.checked)}
          />
          退職者（無効化したアカウント）も表示する
          {retiredCount > 0 && (
            <span className="text-gray-500">（{retiredCount}件）</span>
          )}
        </label>
        <p className="text-[10px] text-gray-500 leading-relaxed">
          退職した方の記録は自動では消えません（一定期間は連絡が必要になる場合があるため）。
          削除は管理者が明示的に行います。
        </p>
      </div>

      {canEdit && (
        <div>
          {editing === "new" ? (
            <StaffContactForm
              key="new"
              initial={newInitial}
              allowFamily={isAdmin}
              members={members}
              busy={busy}
              onCancel={() => setEditing("")}
              onSubmit={(input) => submit("new", input)}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditing("new");
                setMsg("");
              }}
              className="px-4 py-2 bg-teal-600 text-white rounded-full text-sm hover:bg-teal-700 min-h-[44px]"
            >
              ＋ 連絡先を登録
            </button>
          )}
        </div>
      )}

      {!loaded ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : visible.length === 0 ? (
        <p className="text-xs text-gray-600">
          {contacts.length === 0
            ? "まだ登録がありません。"
            : "条件に合う人がいません。"}
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((c) => (
            <li
              key={c.id}
              data-staff-contact-id={c.id}
              className={`rounded-xl border border-gray-200 bg-white overflow-hidden transition-shadow ${flashId === c.id ? "ring-4 ring-teal-300" : ""}`}
            >
              {editing === c.id ? (
                <div className="p-3">
                  <StaffContactForm
                    key={c.id}
                    initial={c}
                    allowFamily={isAdmin}
                    members={members}
                    busy={busy}
                    onCancel={() => setEditing("")}
                    onSubmit={(input) => submit(c.id, input)}
                  />
                </div>
              ) : (
                <>
                  {/* 第67便: 関係先の名簿と同じ並び（札／氏名・ふりがな／電話・メール／住所／くわしく） */}
                  <div className="px-3 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {roleOf.get(c.userId) && (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">{roleOf.get(c.userId)}</span>
                      )}
                      {testIds.has(c.userId) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-900" data-test-seed-badge>
                          🧪 検証用
                        </span>
                      )}
                      {isRetired(c) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border border-gray-300 bg-gray-50 text-gray-600">退職</span>
                      )}
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {c.name}
                      {c.kana && <span className="ml-2 text-[11px] font-normal text-gray-500">{c.kana}</span>}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-sm">
                      {c.phoneMobile && (
                        <a href={`tel:${c.phoneMobile.replace(/[^\d+]/g, "")}`} className="text-teal-800 underline underline-offset-2">
                          📱 {c.phoneMobile}
                        </a>
                      )}
                      {c.phoneHome && (
                        <a href={`tel:${c.phoneHome.replace(/[^\d+]/g, "")}`} className="text-teal-800 underline underline-offset-2">
                          ☎ {c.phoneHome}
                        </a>
                      )}
                      {c.privateEmail && (
                        <a href={`mailto:${c.privateEmail}`} className="text-teal-800 underline underline-offset-2">
                          ✉ {c.privateEmail}
                        </a>
                      )}
                      {!c.phoneMobile && !c.phoneHome && !c.privateEmail && <span className="text-xs text-gray-500">電話番号の登録なし</span>}
                    </p>
                    <p className="text-xs text-gray-600">
                      {c.zip && `〒${c.zip} `}
                      {c.address || "住所：まだありません"}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setExpanded((v) => (v === c.id ? "" : c.id))}
                        aria-expanded={expanded === c.id}
                        className="px-3 py-2 border border-gray-300 text-gray-700 rounded-full text-xs hover:bg-gray-50 min-h-[40px]"
                      >
                        {expanded === c.id ? "▲ とじる" : "▼ くわしく（緊急連絡先など）"}
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(c.id);
                            setMsg("");
                          }}
                          className="px-3 py-2 border border-teal-300 text-teal-800 rounded-full text-xs hover:bg-teal-50 min-h-[40px]"
                        >
                          ✏️ 直す
                        </button>
                      )}
                      {/* 第68便: その人のポートフォリオ（ポートフォリオ：入職時の資料・サーベイ・面談・人事の記録）へ。院長だけ */}
                      {isAdmin && c.userId && (
                        <Link
                          href={`/staff-growth/${encodeURIComponent(c.userId)}`}
                          className="px-3 py-2 border border-violet-300 text-violet-900 rounded-full text-xs hover:bg-violet-50 min-h-[40px] inline-flex items-center"
                        >
                          📄 ポートフォリオ（資料・面談・人事の記録）
                        </Link>
                      )}
                    </div>
                  </div>

                  {expanded === c.id && (
                    <div className="px-3 pb-3 border-t border-gray-100 pt-2 space-y-2">
                      <ContactDetail contact={c} isAdmin={isAdmin} />

                      {canEdit && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => remove(c)}
                              disabled={busy}
                              className="px-3 py-2 border border-red-300 text-red-700 rounded-full text-xs hover:bg-red-50 disabled:opacity-40 min-h-[40px]"
                            >
                              🗑 削除
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 詳細（全項目）。電話番号はそのまま発信できるようにする */
function ContactDetail({ contact, isAdmin }: { contact: StaffContact; isAdmin: boolean }) {
  return (
    <div className="space-y-2 text-[12px] leading-relaxed">
      <dl className="space-y-1">
        <Row label="ふりがな" value={contact.kana} />
        <Row label="住所" value={contact.address} />
        <Row label="電話（携帯）" value={contact.phoneMobile} tel />
        <Row label="電話（自宅）" value={contact.phoneHome} tel />
        <Row label="メール（私用）" value={contact.privateEmail} />
        <Row label="生年月日" value={contact.birthday} />
        <Row label="入職日" value={contact.joinedOn} />
        <Row label="在籍区分" value={employmentLabel(contact.employment)} />
        <Row label="備考" value={contact.memo} />
      </dl>

      <div>
        <p className="text-[11px] font-medium text-gray-800">
          🚨 緊急連絡先・保証人
        </p>
        {contact.emergency.length === 0 ? (
          <p className="text-[11px] text-gray-500 mt-0.5">登録がありません。</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {contact.emergency.map((e, i) => (
              <li
                key={`${contact.id}-em-${i}`}
                className="rounded-lg border border-gray-200 p-2"
              >
                <p className="text-gray-900">
                  {e.name}
                  {e.relation && (
                    <span className="ml-1.5 text-[11px] text-gray-600">
                      （{e.relation}）
                    </span>
                  )}
                </p>
                {e.phone && (
                  <p>
                    <a
                      href={`tel:${e.phone.replace(/[^\d+]/g, "")}`}
                      className="text-teal-700 underline underline-offset-2"
                    >
                      {e.phone}
                    </a>
                  </p>
                )}
                {e.memo && (
                  <p className="text-[11px] text-gray-600 whitespace-pre-wrap">
                    {e.memo}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-[10px] text-gray-500 mt-1 leading-relaxed">
          ここに載っているご家族・保証人の方は、
          <strong>緊急時の連絡のためだけ</strong>に登録されています。
        </p>
      </div>

      {/* 家族構成（本人申告・179 D）: 管理者のみ。サーバーも管理者以外には返していない */}
      {isAdmin && (
        <div>
          <p className="text-[11px] font-medium text-gray-800">👪 家族構成（本人申告）</p>
          <p className="text-[10px] text-gray-500 mt-0.5 leading-relaxed">{FAMILY_NOTICE}</p>
          {contact.family.length === 0 ? (
            <p className="text-[11px] text-gray-500 mt-0.5">記録がありません。</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {contact.family.map((f, i) => (
                <li key={`${contact.id}-fam-${i}`} className="rounded-lg border border-gray-200 p-2">
                  <p className="text-gray-900">
                    {f.relation || "（続柄未記入）"}
                    {f.count && <span className="ml-1.5 text-[11px] text-gray-600">{f.count}人</span>}
                  </p>
                  {f.memo && (
                    <p className="text-[11px] text-gray-600 whitespace-pre-wrap">{f.memo}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  tel,
}: {
  label: string;
  value: string;
  tel?: boolean;
}) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 w-[6.5em] text-gray-500">{label}</dt>
      <dd className="min-w-0 text-gray-900 whitespace-pre-wrap break-words">
        {tel ? (
          <a
            href={`tel:${value.replace(/[^\d+]/g, "")}`}
            className="text-teal-700 underline underline-offset-2"
          >
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

/**
 * 登録・編集フォーム（管理者と「編集も任せる人」が到達する・第5便）。
 * 項目は指示書169-2-1／2-2のものだけ。2-3のものは型に無いので入力欄も作れない。
 * 家族構成（179 D）は管理者のみ（allowFamily）。API側でも管理者以外の family は受け取らない。
 */
function StaffContactForm({
  initial,
  members,
  busy,
  allowFamily,
  onCancel,
  onSubmit,
}: {
  initial: StaffContact;
  members: StaffProfileIndexEntry[];
  busy: boolean;
  allowFamily: boolean;
  onCancel: () => void;
  onSubmit: (input: StaffContactInput) => void;
}) {
  const [form, setForm] = useState<StaffContactInput>({
    userId: initial.userId,
    name: initial.name,
    kana: initial.kana,
    zip: initial.zip,
    address: initial.address,
    phoneMobile: initial.phoneMobile,
    phoneHome: initial.phoneHome,
    privateEmail: initial.privateEmail,
    birthday: initial.birthday,
    joinedOn: initial.joinedOn,
    employment: initial.employment,
    dueDate: initial.dueDate ?? "",
    birthDate: initial.birthDate ?? "",
    multiple: !!initial.multiple,
    childcareEnd: initial.childcareEnd ?? "",
    leaveStart: initial.leaveStart ?? "",
    legalName: initial.legalName ?? "",
    legalKana: initial.legalKana ?? "",
    memo: initial.memo,
    emergency: initial.emergency.length
      ? initial.emergency
      : [{ name: "", relation: "", phone: "", memo: "" }],
    family: initial.family,
  });

  const set = <K extends keyof StaffContactInput>(
    key: K,
    value: StaffContactInput[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const setFamily = (index: number, patch: Partial<FamilyMember>) =>
    setForm((prev) => ({
      ...prev,
      family: prev.family.map((f, i) => (i === index ? { ...f, ...patch } : f)),
    }));

  const setEmergency = (index: number, patch: Partial<EmergencyContact>) =>
    setForm((prev) => ({
      ...prev,
      emergency: prev.emergency.map((e, i) =>
        i === index ? { ...e, ...patch } : e
      ),
    }));

  // 第68便: 郵便番号から住所／書類の写真から読み取る（関係先の名簿と同じしくみ）
  const autoAddr = useRef("");
  const [zipMsg, setZipMsg] = useState("");
  const lookupZip = async (zip: string) => {
    const d = zip.normalize("NFKC").replace(/[^\d]/g, "");
    if (d.length !== 7) return;
    setZipMsg("住所をさがしています…");
    const r = await fetch(`/api/staff-contacts/zip?code=${d}`, { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { address?: string } | null) : null;
    if (!j?.address) {
      setZipMsg("この郵便番号の住所が見つかりませんでした。住所は手で入れてください");
      return;
    }
    setForm((p) => {
      // 住所が空か、前に自動で入れたままのときだけ入れる（手で直した住所は消さない）
      if (p.address && p.address !== autoAddr.current) return p;
      autoAddr.current = j.address!;
      return { ...p, address: j.address! };
    });
    setZipMsg("住所を入れました。番地・建物名を続けて入れてください");
  };
  const onZip = (v: string) => {
    const d = v.normalize("NFKC").replace(/[^\d]/g, "").slice(0, 7);
    set("zip", d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d);
    if (d.length === 7) void lookupZip(d);
  };
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [scan, setScan] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [scanMsg, setScanMsg] = useState("");
  type ScanKey = "name" | "kana" | "birthday" | "zip" | "address" | "phoneMobile" | "phoneHome" | "privateEmail";
  const SCAN_KEYS: ScanKey[] = ["name", "kana", "birthday", "zip", "address", "phoneMobile", "phoneHome", "privateEmail"];
  const SCAN_LABEL: Record<ScanKey, string> = { name: "氏名", kana: "ふりがな", birthday: "生年月日", zip: "郵便番号", address: "住所", phoneMobile: "携帯", phoneHome: "自宅の電話", privateEmail: "メール" };
  const [diffs, setDiffs] = useState<{ key: ScanKey; now: string; read: string }[]>([]);
  const same = (v: string) => v.normalize("NFKC").replace(/[\s\u3000\-‐‑–—―−ー]/g, "").toLowerCase();
  const readDoc = async (file: File) => {
    setScan("busy");
    setScanMsg("読み取っています…（10秒ほど）");
    setDiffs([]);
    const fd = new FormData();
    fd.set("file", file);
    const r = await fetch("/api/staff-contacts/scan", { method: "POST", body: fd, credentials: "same-origin" }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { fields?: Partial<Record<ScanKey, string>>; error?: string } | null) : null;
    if (!r || !r.ok || !j?.fields) {
      setScan("error");
      setScanMsg(j?.error || "読み取れませんでした。もう一度お試しください");
      return;
    }
    const f = j.fields;
    const found: { key: ScanKey; now: string; read: string }[] = [];
    const next = { ...form };
    for (const k of SCAN_KEYS) {
      const v = f[k]?.trim();
      if (!v) continue;
      if (!form[k]) next[k] = v;
      else if (same(form[k]) !== same(v)) found.push({ key: k, now: form[k], read: v });
    }
    setForm(next);
    setDiffs(found);
    setScan("done");
    setScanMsg("読み取りました。まちがいがないか確かめてから保存してください");
    if (f.zip && !f.address && !form.address) void lookupZip(f.zip);
  };

  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3 space-y-3">
      <p className="text-sm font-medium text-gray-900">
        {initial.id ? "✏️ 連絡先を編集" : "＋ 連絡先を登録"}
      </p>

      {/* 第68便: 履歴書・住民票・免許証・はがきなどの写真から読み取る（写真は保存しない） */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-3 border border-teal-100">
        <input
          ref={camRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void readDoc(f);
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void readDoc(f);
          }}
        />
        <button type="button" disabled={scan === "busy"} onClick={() => camRef.current?.click()} className="min-h-[44px] rounded-full bg-teal-600 px-4 text-sm font-medium text-white active:scale-95 transition-transform disabled:opacity-60">
          {scan === "busy" ? "読み取り中…" : "📷 カメラで撮る"}
        </button>
        <button type="button" disabled={scan === "busy"} onClick={() => fileRef.current?.click()} className="min-h-[44px] rounded-full border border-teal-600 bg-white px-4 text-sm font-medium text-teal-800 active:scale-95 transition-transform disabled:opacity-60">
          🖼 取り込んだ写真から選ぶ
        </button>
        <span className={`text-xs ${scan === "error" ? "text-rose-700" : "text-teal-900"}`} role="status" aria-live="polite">
          {scanMsg || "履歴書・住民票・免許証・はがきなどを写すと、氏名・住所・電話などが入ります（写真は保存しません。免許証などの番号は読みません）"}
        </span>
      </div>
      {diffs.length > 0 && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">写真の内容が、入れてある内容とちがいます。新しくする欄を選んでください</p>
          {diffs.map((d) => (
            <div key={d.key} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-20 shrink-0 text-xs text-gray-600">{SCAN_LABEL[d.key]}</span>
              <span className="text-gray-500 line-through">{d.now}</span>
              <span aria-hidden="true">→</span>
              <span className="font-medium text-gray-900">{d.read}</span>
              <button type="button" onClick={() => { setForm((p) => ({ ...p, [d.key]: d.read })); setDiffs((x) => x.filter((y) => y.key !== d.key)); }} className="min-h-[36px] rounded-full bg-teal-600 px-3 text-xs font-medium text-white">
                新しくする
              </button>
              <button type="button" onClick={() => setDiffs((x) => x.filter((y) => y.key !== d.key))} className="text-xs text-gray-600 underline underline-offset-2">
                今のまま
              </button>
            </div>
          ))}
        </div>
      )}

      <Field label="氏名（必須）">
        <input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          className={inputClass}
          placeholder="南草津 花子"
        />
      </Field>

      <Field label="ふりがな">
        <input
          value={form.kana}
          onChange={(e) => set("kana", e.target.value)}
          className={inputClass}
          placeholder="みなみくさつ はなこ"
        />
      </Field>

      {/* 第107便: 結婚などで改姓し、仕事では旧姓を使う人。書類（人事・労務）にはこちらを使う */}
      <details className="rounded-lg border border-dashed border-gray-300 px-3 py-2" open={!!(form.legalName || form.legalKana)}>
        <summary className="cursor-pointer text-xs text-gray-700">書類上の氏名がちがう（改姓して、仕事では旧姓を使う）</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Field label="書類上の氏名">
            <input value={form.legalName ?? ""} onChange={(e) => set("legalName", e.target.value)} className={inputClass} placeholder="例：草津 花子" />
          </Field>
          <Field label="書類上のふりがな">
            <input value={form.legalKana ?? ""} onChange={(e) => set("legalKana", e.target.value)} className={inputClass} placeholder="例：くさつ はなこ" />
          </Field>
        </div>
        <p className="mt-1 text-[11px] text-gray-500">画面・名簿・タスクの名前は「氏名」（仕事の名前）のまま。人事手続きの書類にはこちらを使います。</p>
      </details>

      <Field label="アカウントの紐付け">
        <select
          value={form.userId}
          onChange={(e) => set("userId", e.target.value)}
          className={inputClass}
        >
          <option value="">紐付けない</option>
          {/* 保存済みのIDが名簿に無いとき（退職者など）に選択が消えないよう残す */}
          {form.userId && !members.some((m) => m.userId === form.userId) && (
            <option value={form.userId}>（名簿に出ていないアカウント）</option>
          )}
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
        <p className="text-[10px] text-gray-500 mt-1">
          紐付けると、そのアカウントを無効化したときに「退職」として扱われます。
        </p>
      </Field>

      <Field label="郵便番号（7けたで住所が自動で入ります）">
        <input
          value={form.zip}
          inputMode="numeric"
          placeholder="525-0000"
          onChange={(e) => onZip(e.target.value)}
          className={inputClass}
        />
        {zipMsg && <p className="text-[11px] text-teal-900 mt-1">{zipMsg}</p>}
      </Field>

      <Field label="住所">
        <input
          value={form.address}
          onChange={(e) => set("address", e.target.value)}
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Field label="電話番号（携帯）">
          <input
            type="tel"
            value={form.phoneMobile}
            onChange={(e) => set("phoneMobile", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="電話番号（自宅）">
          <input
            type="tel"
            value={form.phoneHome}
            onChange={(e) => set("phoneHome", e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="メールアドレス（私用）">
        <input
          type="email"
          value={form.privateEmail}
          onChange={(e) => set("privateEmail", e.target.value)}
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Field label="生年月日">
          <input
            type="date"
            value={form.birthday}
            onChange={(e) => set("birthday", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="入職日">
          <input
            type="date"
            value={form.joinedOn}
            onChange={(e) => set("joinedOn", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="在籍区分">
          {/* 第5便: ログインの可否（アカウントの無効化）とは別の事務情報。産休・育休・休職は在籍のまま区分だけ変える */}
          <select
            value={form.employment}
            onChange={(e) => set("employment", e.target.value as EmploymentStatus)}
            className={inputClass}
          >
            {EMPLOYMENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
      </div>

      {/* 第108便: 出産予定日を入れるだけで、産前・産後休業と育休の期間、在籍区分がすべて自動で決まる（予定日を変えれば全部変わる） */}
      <details className="rounded-lg border border-pink-200 bg-pink-50/40 px-3 py-2" open={!!form.dueDate || form.employment === "maternity"}>
        <summary className="cursor-pointer text-xs font-medium text-pink-900">🤱 産休・育休（出産予定日を入れると自動で計算）</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Field label="出産予定日">
            <input type="date" value={form.dueDate ?? ""} onChange={(e) => set("dueDate", e.target.value)} className={inputClass} />
          </Field>
          <Field label="実際の出産日（生まれたら）">
            <input type="date" value={form.birthDate ?? ""} onChange={(e) => set("birthDate", e.target.value)} className={inputClass} />
          </Field>
          <Field label="休みに入った日（6週間より早く休んだときだけ）">
            <input type="date" value={form.leaveStart ?? ""} onChange={(e) => set("leaveStart", e.target.value)} className={inputClass} />
          </Field>
          <Field label="育休の終わり（延長したときだけ）">
            <input type="date" value={form.childcareEnd ?? ""} onChange={(e) => set("childcareEnd", e.target.value)} className={inputClass} />
          </Field>
          <label className="flex min-h-[40px] items-center gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={!!form.multiple} onChange={(e) => set("multiple", e.target.checked)} />
            双子など（多胎）…産前休業が14週間前からになります
          </label>
        </div>
        {(() => {
          const p = maternityPlan({ dueDate: form.dueDate, birthDate: form.birthDate, multiple: form.multiple, childcareEnd: form.childcareEnd, leaveStart: form.leaveStart });
          if (!p) return <p className="mt-1 text-[11px] text-gray-600">出産予定日を入れると、下に期間が出ます。在籍区分も自動で「産前・産後休業／育休」⇄「在籍」に切り替わります。</p>;
          const onLeave = p.phase === "prenatal" || p.phase === "postnatal" || p.phase === "childcare" || (p.phase === "before" && form.employment === "maternity");
          return (
            <ul className="mt-2 space-y-0.5 rounded-md bg-white p-2 text-xs text-gray-800" data-maternity-plan>
              {/* 第111便: 保存するとスタッフ一覧にどう出るかを、その場で見せる（迷わない） */}
              <li className={`mb-1 rounded px-2 py-1 font-semibold ${onLeave ? "bg-pink-100 text-pink-900" : "bg-[#E4ECE2] text-[#3F5442]"}`}>
                保存すると、スタッフ一覧では：{onLeave ? `🤱 産休・育休中（${p.phase === "before" ? `産前休業中・出産予定日 ${p.birth.slice(5).replace("-", "/")}` : p.label}）` : `在職中（${p.label}）`}
              </li>
              {p.phase === "before" && form.employment !== "maternity" && (
                <li className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      set("leaveStart", form.leaveStart || new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }));
                      set("employment", "maternity");
                    }}
                    className="min-h-[40px] rounded-lg bg-pink-600 px-3 text-xs font-semibold text-white hover:bg-pink-700"
                  >
                    もう休みに入っている（今日から休業中にする）
                  </button>
                  <span className="ml-2 text-[11px] text-gray-500">予定日の6週間前より前に休みに入った人は、これを押してから保存</span>
                </li>
              )}
              <li>今：<strong>{p.label}</strong></li>
              {/* 第112便: 予定日は予定日として残す。出産日を入れると、産後休業・育休は出産日から自動で計算 */}
              <li>出産予定日：{(form.dueDate ?? "").replaceAll("-", "/")}（そのまま残ります）</li>
              <li>{p.birthIsActual ? `出産日：${p.birth.replaceAll("-", "/")} → 産後休業・育休は出産日から自動で計算しています` : "出産日を入れると、産後休業・育休を出産日から計算し直します"}</li>
              <li className="text-[11px] text-gray-500">産前休業の始まりの日になると、自動で「産前・産後休業／育休」に切り替わります（保存し直す必要はありません）</li>
              <li>産前休業：{p.prenatalStart.replaceAll("-", "/")} 〜 {p.birth.replaceAll("-", "/")}{p.birthIsActual ? "（出産日）" : "（予定日）"}</li>
              <li>産後休業：〜 {p.postnatalEnd.replaceAll("-", "/")}</li>
              <li>育児休業：〜 {p.childcareEnd.replaceAll("-", "/")}</li>
              <li className="text-[11px] text-gray-500">産前休業は本人の申し出によります（ここでは予定として出します）</li>
            </ul>
          );
        })()}
      </details>

      <Field label="備考">
        <textarea
          value={form.memo}
          onChange={(e) => set("memo", e.target.value)}
          rows={3}
          className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm bg-white"
        />
      </Field>

      <section className="rounded-lg border border-gray-200 bg-white p-2 space-y-2">
        <p className="text-xs font-medium text-gray-800">
          🚨 緊急連絡先・保証人（最大{EMERGENCY_MAX}件）
        </p>
        <p className="text-[10px] text-gray-600 leading-relaxed">
          ご本人ではない方の情報です。<strong>氏名・続柄・電話番号だけ</strong>を登録します
          （住所・生年月日・勤務先の欄は設けていません）。
          登録の前に、ご本人からご家族へ一言お伝えいただくと行き違いがありません。
        </p>
        {form.emergency.map((e, i) => (
          <div key={`em-${i}`} className="rounded-lg border border-gray-200 p-2 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Field label="氏名">
                <input
                  value={e.name}
                  onChange={(ev) => setEmergency(i, { name: ev.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="続柄">
                <input
                  value={e.relation}
                  onChange={(ev) =>
                    setEmergency(i, { relation: ev.target.value })
                  }
                  className={inputClass}
                  placeholder="母・配偶者 など"
                />
              </Field>
            </div>
            <Field label="電話番号">
              <input
                type="tel"
                value={e.phone}
                onChange={(ev) => setEmergency(i, { phone: ev.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="備考">
              <input
                value={e.memo}
                onChange={(ev) => setEmergency(i, { memo: ev.target.value })}
                className={inputClass}
                placeholder="日中はつながりにくい など"
              />
            </Field>
          </div>
        ))}
        {form.emergency.length < EMERGENCY_MAX && (
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                emergency: [
                  ...prev.emergency,
                  { name: "", relation: "", phone: "", memo: "" },
                ],
              }))
            }
            className="px-3 py-2 border border-gray-300 text-gray-700 rounded-full text-xs hover:bg-gray-50 min-h-[40px]"
          >
            ＋ もう1件ふやす
          </button>
        )}
      </section>

      {/* 家族構成（本人申告・179 D）: 管理者だけが見る・書く（第6便: 編集を任された人には出さない。
          サーバーも管理者以外の family は受け取らず、保存済みの値を守る） */}
      {!allowFamily && (
        <p className="text-[10px] text-gray-500 rounded-md border border-gray-200 bg-gray-50 p-2">
          👪 家族構成（本人申告）の表示・編集は管理者のみです。この保存で消えることはありません。
        </p>
      )}
      {allowFamily && (
      <section className="rounded-lg border border-gray-200 bg-white p-2 space-y-2">
        <p className="text-xs font-medium text-gray-800">👪 家族構成（本人申告・最大{FAMILY_MAX}行）</p>
        <p className="text-[10px] text-gray-700 leading-relaxed bg-amber-50 border border-amber-200 rounded-md p-2">
          {FAMILY_NOTICE}
        </p>
        <p className="text-[10px] text-gray-600 leading-relaxed">
          <strong>続柄・人数・備考だけ</strong>を記録します（家族の住所・勤務先・生年月日の欄は設けていません）。
          この欄は管理者にだけ表示されます。
        </p>
        {form.family.map((f, i) => (
          <div key={`fam-${i}`} className="rounded-lg border border-gray-200 p-2 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_6em] gap-2">
              <Field label="続柄">
                <input
                  value={f.relation}
                  onChange={(ev) => setFamily(i, { relation: ev.target.value })}
                  className={inputClass}
                  placeholder="配偶者・子・親 など"
                />
              </Field>
              <Field label="人数">
                <input
                  type="number"
                  min={0}
                  max={99}
                  inputMode="numeric"
                  value={f.count}
                  onChange={(ev) => setFamily(i, { count: ev.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="備考">
              <input
                value={f.memo}
                onChange={(ev) => setFamily(i, { memo: ev.target.value })}
                className={inputClass}
                placeholder="就学中・介護あり など、本人が申告した範囲で"
              />
            </Field>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, family: prev.family.filter((_, j) => j !== i) }))
              }
              className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-full text-[11px] hover:bg-gray-50 min-h-[36px]"
            >
              この行を消す
            </button>
          </div>
        ))}
        {form.family.length < FAMILY_MAX && (
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                family: [...prev.family, { relation: "", count: "", memo: "" }],
              }))
            }
            className="px-3 py-2 border border-gray-300 text-gray-700 rounded-full text-xs hover:bg-gray-50 min-h-[40px]"
          >
            ＋ 続柄をふやす
          </button>
        )}
      </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSubmit(form)}
          disabled={busy || !form.name.trim()}
          className="px-4 py-2 bg-teal-600 text-white rounded-full text-sm hover:bg-teal-700 disabled:opacity-40 min-h-[44px]"
        >
          {busy ? "保存中…" : "💾 保存"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-full text-sm hover:bg-gray-50 disabled:opacity-40 min-h-[44px]"
        >
          キャンセル
        </button>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-gray-200 px-3 py-2 text-sm min-h-[44px] bg-white";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[11px] text-gray-700">{label}</span>
      <span className="block mt-0.5">{children}</span>
    </label>
  );
}
