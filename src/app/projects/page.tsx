"use client";

// 第127便: 🤝 プロジェクト（スタッフ用の入口）。外部メンバーは /partner から同じ中身を見る
import { ProjectsBoard } from "@/components/projects/ProjectsBoard";

export default function ProjectsPage() {
  return <ProjectsBoard mode="staff" />;
}
