"use client";

// 第155便: ホームの「今日やること」に、休診日のやること（希望の締切・記録・確定待ち・立ち会い）を出す。無ければ何も出さない
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Todo } from "@/lib/kyushin";

export function KyushinHomeEntry() {
  const [todos, setTodos] = useState<Todo[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/kyushin?summary=1", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { todos: [] }))
      .then((j) => alive && setTodos(Array.isArray(j.todos) ? j.todos : []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (todos.length === 0) return null;
  return (
    <Link href={todos[0].kind === "decide" || todos[0].kind === "change" ? `/admin/kyushin#day-${todos[0].dayId}` : `/kyushin#day-${todos[0].dayId}`} className="mt-2 flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-3 transition-colors hover:bg-gray-50 active:bg-gray-100" data-kyushin-home>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-gray-900">🗓️ 休診日：{todos[0].text}</p>
        {todos.length > 1 && <p className="text-xs text-gray-600">ほかに {todos.length - 1}件</p>}
      </div>
      <span className="text-gray-400">›</span>
    </Link>
  );
}
