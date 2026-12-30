"use client";

// 第167便: ホームの「今日やること」に、役割の希望の締切と、自分の役割のやることを出す。無ければ何も出さない
import { useEffect, useState } from "react";
import Link from "next/link";

type T = { kind: string; text: string; href: string };

export function YakuwariHomeEntry() {
  const [todos, setTodos] = useState<T[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/yakuwari?summary=1", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { todos: [] }))
      .then((j) => alive && setTodos(Array.isArray(j.todos) ? j.todos : []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (todos.length === 0) return null;
  return (
    <Link href={todos[0].href} className="mt-2 flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-3 transition-colors hover:bg-gray-50 active:bg-gray-100" data-yakuwari-home>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-gray-900">{todos[0].text}</p>
        {todos.length > 1 && <p className="text-xs text-gray-600">ほかに {todos.length - 1}件</p>}
      </div>
      <span className="text-gray-400">›</span>
    </Link>
  );
}
