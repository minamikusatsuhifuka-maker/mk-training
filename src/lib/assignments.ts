// 第105便: 「任せる」の一覧表（画面とサーバーで共通）。任せられることを1か所で定義し、
// 一覧・追加・外す・説明（何ができるようになるか）をすべてここから作る。保存場所は menu_access に1つ
// （担当業務は「みんなの担当・役割」、その他の任せごとは assignment_notes）。
import { MENU_MEMBER_NOTES, MENU_STAFF_CONTACTS, MENU_STAFF_CONTACTS_EDIT, MENU_STAFF_DEPUTY } from "./menu-access";

export type GrantKind = "duty" | "note" | "item" | "karte" | "access";

/** 見られる記録（指名制の機能）。menuKey に指名リストを持つ */
export const ACCESS_GRANTS = [
  { id: "contacts-view", icon: "📇", label: "スタッフ連絡先を見る", can: "緊急時の連絡先を見られる", menuKey: MENU_STAFF_CONTACTS, keepActor: true },
  { id: "contacts-edit", icon: "✏️", label: "スタッフ連絡先を直す", can: "連絡先を登録・修正できる", menuKey: MENU_STAFF_CONTACTS_EDIT, keepActor: false },
  { id: "member-notes", icon: "🔒", label: "面談メモを見る・書く", can: "管理者だけのメモ（強み・メモ）を見て書ける", menuKey: MENU_MEMBER_NOTES, keepActor: true },
  // 書類進捗ボードは準備中（第107便）。再開したらここに戻す：{ id: "doc-tasks", icon: "📋", label: "書類進捗ボード", can: "書類の進み具合を見られる", menuKey: MENU_DOC_TASKS, keepActor: false },
  { id: "deputy", icon: "🗂", label: "管理者代行", can: "入職時面談のメモ・面談資料を書ける", menuKey: MENU_STAFF_DEPUTY, keepActor: false },
] as const;
export type AccessGrantId = (typeof ACCESS_GRANTS)[number]["id"];

export const KIND_LABEL: Record<GrantKind, { title: string; desc: string; cls: string }> = {
  duty: { title: "担当業務", desc: "受け持つ仕事（主担当・副担当）", cls: "bg-[#E4ECE2] text-[#3F5442]" },
  note: { title: "その他の任せごと", desc: "そのつど任せたこと（期限つき）", cls: "bg-[#F3E6E1] text-[#7A4A3E]" },
  item: { title: "任せた管理画面", desc: "管理画面のその画面を開いて直せる", cls: "bg-amber-50 text-amber-900" },
  karte: { title: "育成の担当", desc: "決めたスタッフのポートフォリオを見られる", cls: "bg-[#E6E9F2] text-[#3E4A5E]" },
  access: { title: "見られる記録", desc: "指名した人だけが開ける記録", cls: "bg-violet-50 text-violet-900" },
};
export const KIND_ORDER: GrantKind[] = ["duty", "note", "item", "karte", "access"];

/** その他の任せごと（保存先 content_store assignment_notes・管理者だけ） */
export const ASSIGNMENT_NOTES_KEY = "assignment_notes";
export type AssignmentNote = { id: string; userId: string; text: string; due: string; at: string; by: string; done?: boolean };

export type Grant = { kind: GrantKind; ref: string; icon: string; label: string; detail?: string; href: string };
export type PersonGrants = { userId: string; name: string; isAdmin: boolean; grants: Grant[] };
