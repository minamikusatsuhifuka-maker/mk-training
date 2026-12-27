"use client";

// 第83便: 「私の担当・役割」— 任された仕事を、管理画面に移らずに通常の画面の中で開く
// 中身は管理画面と同じ部品をそのまま使う（機能・データ・保存の決まりは同じ）。
// 見られるか・保存できるかは今までどおりサーバー側（各 /api/admin/* と proxy の委任の判定）が決める。
import dynamic from "next/dynamic";
import type { ComponentType } from "react";

function Loading() {
  return <p className="p-6 text-sm text-[#4A5650]">読み込み中…</p>;
}

export const ROLE_PAGES: Record<string, ComponentType> = {
  "nav": dynamic(() => import("@/app/admin/nav/page"), { loading: Loading }),
  "knowledge-system": dynamic(() => import("@/app/admin/knowledge-system/page"), { loading: Loading }),
  "knowledge": dynamic(() => import("@/app/admin/knowledge/page"), { loading: Loading }),
  "diseases": dynamic(() => import("@/app/admin/diseases/page"), { loading: Loading }),
  "drugs": dynamic(() => import("@/app/admin/drugs/page"), { loading: Loading }),
  "quiz": dynamic(() => import("@/app/admin/quiz/page"), { loading: Loading }),
  "contraindications": dynamic(() => import("@/app/admin/contraindications/page"), { loading: Loading }),
  "counseling": dynamic(() => import("@/app/admin/counseling/page"), { loading: Loading }),
  "cosmetic": dynamic(() => import("@/app/admin/cosmetic/page"), { loading: Loading }),
  "skincare": dynamic(() => import("@/app/admin/skincare/page"), { loading: Loading }),
  "pregnancy": dynamic(() => import("@/app/admin/pregnancy/page"), { loading: Loading }),
  "interactions": dynamic(() => import("@/app/admin/interactions/page"), { loading: Loading }),
  "medical-fees": dynamic(() => import("@/app/admin/medical-fees/page"), { loading: Loading }),
  "operations": dynamic(() => import("@/app/admin/operations/page"), { loading: Loading }),
  "staff-members": dynamic(() => import("@/app/admin/staff-members/page"), { loading: Loading }),
  "gifts": dynamic(() => import("@/app/admin/gifts/page"), { loading: Loading }),
  "task-categories": dynamic(() => import("@/app/admin/task-categories/page"), { loading: Loading }),
  "one-on-one-slots": dynamic(() => import("@/app/admin/one-on-one-slots/page"), { loading: Loading }),
  "presurvey-answers": dynamic(() => import("@/app/admin/presurvey-answers/page"), { loading: Loading }),
  "notice-attendance": dynamic(() => import("@/app/admin/notice-attendance/page"), { loading: Loading }),
  "people-training": dynamic(() => import("@/app/admin/people-training/page"), { loading: Loading }),
  "people-training/guide": dynamic(() => import("@/app/admin/people-training/guide/page"), { loading: Loading }),
  "michishirube": dynamic(() => import("@/app/admin/michishirube/page"), { loading: Loading }),
  "font-default": dynamic(() => import("@/app/admin/font-default/page"), { loading: Loading }),
  "profile-fields": dynamic(() => import("@/app/admin/profile-fields/page"), { loading: Loading }),
  "biologics": dynamic(() => import("@/app/admin/biologics/page"), { loading: Loading }),
  "expert": dynamic(() => import("@/app/admin/expert/page"), { loading: Loading }),
  "deep-research": dynamic(() => import("@/app/admin/deep-research/page"), { loading: Loading }),
  "changelog": dynamic(() => import("@/app/admin/changelog/page"), { loading: Loading }),
};

export function RolePage({ path }: { path: string }) {
  const Page = ROLE_PAGES[path];
  if (!Page) return <p className="p-6 text-sm text-[#4A5650]">この担当の画面は見つかりませんでした。</p>;
  return <Page />;
}
