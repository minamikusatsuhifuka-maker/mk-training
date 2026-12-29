"use client";
import type React from "react";

// 第34便: みんなのホーム（全員共通）のいちばん上
// - 大きな日付と曜日・あいさつ
// - 今月の当番マスコット：画面の中を歩く・跳ねる／お昼休み（12〜14時）と夜は寝る／たまにトイレでいなくなる／
//   だれもお世話しないとすねる。おやつ（1人1日1回）となでるで、おなか・きげんが上がる（全員共通）
// - マスコットが今日の予定と締切を話して案内する。押すと跳ねて次のひとこと
// - 今日の予定（院内カレンダー）と今週の締切（みんなのタスク）
// - 「わたしの画面へ」でポートフォリオへ
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DogFace, PortalDog } from "@/components/portal-dog/PortalDog";
import { PaperPlanes } from "@/components/home/PaperPlanes";
import { PLANES_PER_FLOWER } from "@/lib/paper-planes";
import { isClinicHoliday } from "@/lib/dog-rhythm";
import { ALREADY_LINES, FEED_LINES, PET_LINES, dogMessageOf, pickReaction } from "@/lib/dog-messages";
import { WALL_SPOTS } from "@/components/home/QualityWorldWall";
import type { WallConfig } from "@/lib/quality-world";
import type { BirthdayView } from "@/lib/flowers";
import { dogDayOf } from "@/lib/portal-dog-days";
import { DOG_AWAKE_W, SLEEP_POS, SceneStage, stagePos, usePortalScene, type SceneView } from "@/components/home/PortalScene";
import { SCENE_MAX_LEVEL, gardenOf, mascotMoodOf, type MascotCare, type MascotMood } from "@/lib/mascot-care";
import { jstTodayYmd } from "@/lib/library";
import { loadTasks, type StaffTask } from "@/lib/staff-tasks";

type CareView = MascotCare & { feedersToday?: number; pettersToday?: number };
type Ev = { title: string; start: string; allDay: boolean };


function daysLeft(today: string, due: string): number {
  return Math.round((new Date(`${due}T00:00:00+09:00`).getTime() - new Date(`${today}T00:00:00+09:00`).getTime()) / 86400000);
}

const MOOD_LINE: Record<MascotMood, string> = {
  sleep: "お昼寝中……すやすや",
  sulky: "さみしいな……なでてくれたら元気が出るかも",
  hungry: "おやつの時間かな？もらえるとうれしいな",
  happy: "みんなのおかげで、今日もごきげん！",
  normal: "今日もよろしくね！",
};

export function MascotStage({ side, below, todayWord }: { side?: React.ReactNode; below?: React.ReactNode; todayWord?: { text: string; author?: string } } = {}) {
  const [now, setNow] = useState(() => new Date());
  const today = jstTodayYmd();
  // 第42便→第50便: 今月の当番をやめ、院長の愛犬がモデルのブラックタンチワワ（PortalDog）をいつも出す
  const [care, setCare] = useState<CareView | null>(null);
  const [fedToday, setFedToday] = useState(false);
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [lineIdx, setLineIdx] = useState(0);
  const [reaction, setReaction] = useState("");
  const [, setJump] = useState(0);
  const [x, setX] = useState(30); // 立ち位置（%）
  const [faceLeft, setFaceLeft] = useState(false);
  // 第50便: 歩いているあいだ（足を動かす）・なでた直後（跳ねて喜ぶ）
  const [walking, setWalking] = useState(false);
  // 第53便: 止まったら、ときどき地面のにおいをかぐ（犬らしい動き）
  const [sniffing, setSniffing] = useState(false);
  const [glad, setGlad] = useState(0);
  const [gladOn, setGladOn] = useState(false);
  const [gladKind, setGladKind] = useState<"feed" | "pet">("pet");
  const [away, setAway] = useState(false); // トイレ中
  // 第80便: 上質世界の壁（管理画面で変えた中身）と、押した額
  const [wall, setWall] = useState<WallConfig | null>(null);
  const [frameOpen, setFrameOpen] = useState<string | null>(null);
  // 第90便: 誕生月の花束・当日のお祝い（お祝いを選んだスタッフだけ）
  const [bday, setBday] = useState<BirthdayView | null>(null);
  // 第111便: 感謝の花（今月のみんなの紙飛行機3通ごとに1鉢・窓辺に飾る）
  const [thanksFlowers, setThanksFlowers] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch("/api/paper-planes", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { total?: number } | null) => alive && setThanksFlowers(Math.floor((j?.total ?? 0) / PLANES_PER_FLOWER)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    fetch("/api/birthday-month", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: BirthdayView | null) => alive && j && setBday(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    fetch("/api/quality-world", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { wall?: WallConfig } | null) => alive && j?.wall && setWall(j.wall))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const reduced = useRef(false);

  // 時計（1分ごと）
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  // 当番・お世話の状態・予定・締切
  useEffect(() => {
    let alive = true;
    reduced.current = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    fetch("/api/mascot-care", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { care?: CareView; fedToday?: boolean } | null) => {
        if (!alive || !j?.care) return;
        setCare(j.care);
        setFedToday(!!j.fedToday);
      })
      .catch(() => {});
    fetch(`/api/calendar?from=${today}&to=${today}&home=1`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { events?: (Ev & { end: string })[] } | null) => {
        if (!alive) return;
        // 今日にかかる予定だけ（終日の end は翌日＝含まない）
        const list = (j?.events ?? []).filter((e) => {
          const s0 = e.start.slice(0, 10);
          const e0 = (e.end || e.start).slice(0, 10);
          return e.allDay ? s0 <= today && today < (e0 > s0 ? e0 : `${s0}~`) : s0 <= today && today <= e0;
        });
        setEvents(list.slice(0, 5));
      })
      .catch(() => alive && setEvents([]));
    loadTasks()
      .then((t) => alive && setTasks(t))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [today]);

  const mood: MascotMood = care ? mascotMoodOf(care, now) : "normal";
  const garden = gardenOf(care ?? { feedTotal: 0, petTotal: 0 });
  const sleeping = mood === "sleep";
  const sceneLevel = Math.min(garden.level, SCENE_MAX_LEVEL);
  // 第74便: 時間帯・実際の天気・気温で、過ごす場所を変える（夜・雨・雪・寒い日・お昼寝は室内）
  // 第77便: 表紙と同じ決め方（PortalScene）
  // 第139便: 基本は室内。庭へは見る人が切り替える（この端末に覚える）
  const [view, setView] = useState<SceneView>("indoor");
  useEffect(() => {
    try {
      if (localStorage.getItem("portal_scene_view") === "garden") setView("garden");
    } catch {
      /* 覚えられない端末は室内のまま */
    }
  }, []);
  const switchView = (v: SceneView) => {
    setView(v);
    try {
      localStorage.setItem("portal_scene_view", v);
    } catch {
      /* 覚えられない端末でも切り替えはできる */
    }
  };
  const scene = usePortalScene(now, sleeping, view);
  // 第75便: 眠るときは暖炉の前のラグで
  const onBed = scene.indoor && sleeping;
  // 表紙（ログイン前）でも同じ庭の育ち具合を出せるよう、この端末に覚えておく
  useEffect(() => {
    if (!care) return;
    try {
      localStorage.setItem("portal_garden_level", String(sceneLevel));
    } catch {
      /* 保存できない端末では、表紙は既定の庭 */
    }
  }, [care, sceneLevel]);

  // 歩く（寝ている・トイレ中・動きを減らす設定のときは歩かない）
  useEffect(() => {
    if (sleeping || away) return;
    const t = setInterval(() => {
      if (reduced.current) return;
      setX((prev) => {
        const next = Math.max(4, Math.min(70, prev + (Math.random() * 40 - 20)));
        setFaceLeft(next < prev);
        return next;
      });
      setWalking(true);
      setSniffing(false);
      setTimeout(() => {
        setWalking(false);
        if (Math.random() < 0.4) {
          setSniffing(true);
          setTimeout(() => setSniffing(false), 1800);
        }
      }, 2400);
    }, isClinicHoliday(new Date()) ? 3200 : 4500);
    return () => clearInterval(t);
  }, [sleeping, away]);

  // ときどきトイレへ（起きているときだけ・数分に1回くらい・20秒で戻る）
  useEffect(() => {
    if (sleeping) return;
    let back: ReturnType<typeof setTimeout> | undefined;
    const t = setInterval(() => {
      if (Math.random() < 0.25) {
        setAway(true);
        back = setTimeout(() => setAway(false), 20000);
      }
    }, 180000);
    return () => {
      clearInterval(t);
      if (back) clearTimeout(back);
    };
  }, [sleeping]);

  // 今週の締切（みんなのタスク・7日以内・未完了）
  const deadlines = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== "done" && t.due)
        .map((t) => {
          const due = new Date(t.due as string).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
          return { title: t.title, due, left: daysLeft(today, due) };
        })
        .filter((t) => t.left <= 7)
        .sort((a, b) => a.left - b.left)
        .slice(0, 3),
    [tasks, today]
  );

  // マスコットが話すこと（予定 → 締切 → 様子）
  const day = dogDayOf(today);
  const lines = useMemo(() => {
    const out: string[] = [];
    // 第55便: 特別な日（クリスマス・お正月など）は、まずそのあいさつ
    const special = dogDayOf(today);
    if (special) out.push(special.line);
    // 第90便: 今日お誕生日のスタッフ（お祝いを選んだ人だけ）・今月の花束
    // 第142便: 名前は出さない（大切な仲間）
    if (bday?.todayCount) out.push(bday.message.replace(/\{names\}(さん)?/g, "大切な仲間"));
    else if (bday?.bouquet) out.push("今月は大切な仲間のお誕生月。みんなでお花を飾ったよ💐");
    // 第74便: 本日のメッセージ（今日の一言）は、チワワが伝える（ホームで1か所だけ）
    const word = todayWord?.text ? `今日の一言：${todayWord.text}${todayWord.author ? `（${todayWord.author}）` : ""}` : "";
    if (word) out.push(word);
    // 第76便: 21時からは「おやすみなさい」
    // 第86便: 生活リズムのひとこと（お昼寝・夜・朝・お出迎え・午後・くつろぎ。休診日は休日らしく）
    const talk = (turn: number) =>
      dogMessageOf(now, { sky: scene.sky, season: scene.season, cold: scene.cold, feeders: care?.feedersToday, petters: care?.pettersToday, turn });
    if (sleeping) return [...out, talk(0)];
    if (events && events.length > 0) {
      const timed = events.filter((e) => !e.allDay);
      out.push(
        timed.length > 0
          ? `今日は${timed.map((e) => `${e.start.slice(11, 16)} ${e.title}`).slice(0, 2).join("、")}があるよ`
          : `今日は「${events[0].title}」の日だよ`
      );
    }
    const overdue = deadlines.filter((d) => d.left < 0).length;
    if (overdue > 0) out.push(`期限が過ぎたタスクが${overdue}件あるよ。みんなで確かめよう`);
    const soon = deadlines.find((d) => d.left >= 0);
    if (soon) out.push(soon.left === 0 ? `「${soon.title}」は今日までだよ！` : `「${soon.title}」は、あと${soon.left}日だよ`);
    // 第92便: 時間帯・季節・天気・お世話の様子のひとことを2つ（押すたびに言い方が変わる）
    out.push(mood === "normal" || mood === "happy" ? talk(0) : MOOD_LINE[mood]);
    out.push(talk(1));
    if (mood === "happy") out.push(MOOD_LINE.happy);
    return out;
  }, [events, deadlines, mood, sleeping, today, todayWord?.text, todayWord?.author, bday, now, scene.sky, scene.season, scene.cold, care?.feedersToday, care?.pettersToday]);

  // 第139便: お庭にいるときは、おうちの中（暖炉・おうち）のひとことは出さない
  const shown = scene.indoor ? lines : lines.filter((l) => !/暖炉|おうち/.test(l));
  const said = reaction || shown[lineIdx % Math.max(shown.length, 1)] || (scene.indoor ? "" : "お庭、気持ちいいね") || MOOD_LINE.normal;

  const act = useCallback(
    async (action: "feed" | "pet") => {
      if (busy) return;
      setBusy(true);
      try {
        const r = await fetch("/api/mascot-care", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ action }),
        });
        const j = (await r.json().catch(() => null)) as { care?: CareView; fedToday?: boolean; result?: string } | null;
        if (j?.care) setCare(j.care);
        if (j?.fedToday !== undefined) setFedToday(j.fedToday);
        const res = j?.result;
        setReaction(
          res === "fed"
            ? pickReaction(FEED_LINES)
            : res === "already"
              ? pickReaction(ALREADY_LINES)
              : res === "sleeping"
                ? "むにゃむにゃ……（寝ているみたい）"
                : pickReaction(PET_LINES)
        );
        setGladKind(action);
        if (res !== "sleeping") {
          setJump((n) => n + 1);
          setGlad((n) => n + 1);
          setGladOn(true);
          setTimeout(() => setGladOn(false), 2400);
        }
        setTimeout(() => setReaction(""), 5000);
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  return (
    <section className="px-4 pt-4" data-mascot-stage aria-label="今日のようす">
      {/* 第72便: 日付・時間・あいさつはホームの見出しに一本化（ここでは出さない）。
          PCでは「チワワと庭」と「今日の予定・今週の締切」を横に並べ、業務の情報が下に隠れないようにする */}
      {/* 第78便: PCは「チワワの暮らし」と「予定・今日やること・締切」の2列。カードは中身に合わせた高さ */}
      {/* 第80便: 部屋は全体が収まる縦横比のまま、業務の情報を圧迫しない幅（PCは左の4割ほど） */}
      {/* 第123便: PC・タブレット横は「左＝チワワの部屋」「右＝今日やること・予定・締切 → 探す → 9つのカテゴリー」。
          右の空白をなくし、カテゴリーまでスクロールせずに見えるように。スマホ・タブレット縦は 今日やること → カテゴリー → 部屋 の順 */}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1fr)]">
      <div className="order-3 mx-auto w-full min-w-0 max-w-[600px] lg:order-1 lg:row-span-2 lg:max-w-none">
      {/* マスコットの舞台 */}
      {/* 第77便: ひとことは景色の上の帯に出す（チワワ・家具・街への入口に重ならない） */}
      <div className="overflow-hidden rounded-2xl border border-[#CCD8CA] bg-white">
      <div className="flex h-[3.4rem] items-center gap-2 border-b border-[#E3DED6] px-3">
        <button
          type="button"
          onClick={() => {
            setReaction("");
            setLineIdx((i) => i + 1);
            if (!sleeping) setJump((n) => n + 1);
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm leading-snug text-[#2F3A34]"
          aria-live="polite"
          title="押すと次のひとこと"
        >
          <span className="shrink-0">
            <DogFace size={26} mood={sleeping ? "sleepy" : gladOn ? "happy" : "idle"} />
          </span>
          {/* 第92便: 長さで部屋の大きさが変わらないよう、2行まで（全文は title で読める） */}
          <span className="line-clamp-2 min-w-0" title={away ? undefined : said}>
            {away ? "ちょっとトイレにいってくるね……すぐ戻るよ！" : said}
          </span>
        </button>
        {/* 第72便: 街への入口（街の専用画面は準備中） */}
        {/* 第139便: 室内／庭をいつでも切り替え（基本は室内） */}
        <div role="group" aria-label="過ごす場所" className="flex shrink-0 rounded-full border border-[#D9E2D6] bg-[#F7F5F0] p-0.5 text-[12px]">
          {([["indoor", "🏠 室内"], ["garden", "🌳 お庭"]] as const).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => switchView(v)}
              className={`min-h-[32px] rounded-full px-2.5 pointer-coarse:min-h-[40px] ${view === v ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative overflow-hidden bg-[#EFF3EE]" style={{ aspectRatio: "400 / 260", width: "100%" }}>
        {/* 第35便: みんなで育てる庭／室内は暖炉の部屋。第78便: 景色とチワワは同じ舞台の割合で置く（画面の大きさでずれない） */}
        <SceneStage scene={scene} level={sceneLevel} wall={{ wishes: wall?.wishes ?? [], hidden: (wall?.items ?? []).filter((i) => i.hidden).map((i) => i.id), bouquet: bday?.bouquet === true, bouquetCount: bday?.count ?? 1, thanksFlowers }}>
        {/* 第79便→第80便: 上質世界の壁の額を押すと、題名・ひとことと関係する画面への入口（室内のときだけ） */}
        {scene.indoor &&
          WALL_SPOTS.filter((w) => !wall?.items.find((i) => i.id === w.id)?.hidden).map((w) => {
            const item = wall?.items.find((i) => i.id === w.id);
            const label = item?.title ?? w.label;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setFrameOpen(w.id)}
                title={label}
                aria-label={label}
                className="absolute rounded-sm outline-none ring-[#789480] hover:ring-2 focus-visible:ring-2"
                style={{ left: `${(w.x / 400) * 100}%`, top: `${((w.y + 70) / 260) * 100}%`, width: `${(w.w / 400) * 100}%`, height: `${(w.h / 260) * 100}%` }}
              />
            );
          })}
        {/* マスコット本体（歩く・跳ねる・寝る） */}
        {!away && (
          <button
            type="button"
            onClick={() => act("pet")}
            aria-label="チワワをなでる"
            className="focus:outline-none"
            style={onBed ? SLEEP_POS : { ...stagePos(60 + x * 4, 8, DOG_AWAKE_W), transition: "left 2.4s ease-in-out" }}
          >
            {/* 第92便: お世話されたら、ハート（なでる）やクッキーのかけら（おやつ）がふわっと出て、ぴょんと跳ねる */}
            {gladOn && (
              <span aria-hidden className="pointer-events-none absolute inset-x-0 -top-2 flex justify-center gap-1 text-[clamp(10px,2.2cqw,16px)]">
                {(gladKind === "feed" ? ["🍪", "♡", "🍪"] : ["♡", "♡", "♡"]).map((c, i) => (
                  <span key={i} className="motion-safe:animate-[dogHeart_1.6s_ease-out_forwards] text-[#C27C7B]" style={{ animationDelay: `${i * 0.18}s` }}>
                    {c}
                  </span>
                ))}
              </span>
            )}
            <div
              className={gladOn ? "motion-safe:animate-[dogHop_0.5s_ease-out_2]" : undefined}
              style={{ transform: faceLeft ? "scaleX(-1)" : undefined, filter: mood === "sulky" ? "grayscale(0.3)" : undefined }}
            >
              <PortalDog
                key={glad}
                fill
                pose={sleeping ? "lie" : gladOn ? "sit" : walking ? "walk" : sniffing ? "sniff" : "sit"}
                mood={sleeping ? "sleepy" : gladOn ? "happy" : mood === "sulky" || mood === "hungry" ? "sulky" : "idle"}
                label="チワワをなでる"
                hat={day?.hat ?? null}
              />
            </div>
          </button>
        )}
        </SceneStage>
        {frameOpen && (() => {
          const w = WALL_SPOTS.find((x) => x.id === frameOpen)!;
          const item = wall?.items.find((i) => i.id === frameOpen);
          return (
            <div className="absolute inset-x-2 bottom-2 z-10 rounded-xl border border-[#E3DED6] bg-white/95 p-3 shadow-sm" role="dialog" aria-label={item?.title ?? w.label}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#38443E]">🖼 {item?.title ?? w.label}</p>
                  {item?.note && <p className="mt-0.5 text-xs leading-relaxed text-[#4A5650]">{item.note}</p>}
                </div>
                <button type="button" onClick={() => setFrameOpen(null)} className="shrink-0 rounded-md px-2 text-sm text-[#5F6B64] hover:bg-[#F3F1EC]" aria-label="閉じる">
                  ×
                </button>
              </div>
              <Link href={item?.href ?? w.href} className="mt-2 inline-block rounded-lg bg-[#56705A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4E6650]">
                関係する画面を開く →
              </Link>
            </div>
          );
        })()}
        {away && (
          <span className="absolute bottom-6 right-6 rounded-md border border-[#CCD8CA] bg-white px-2 py-1 text-xs text-gray-600">
            トイレ中
          </span>
        )}
      </div>
      </div>

      {/* お世話（第92便: 2つのボタンを同じ形に。おやつ＝丸いクッキー、ごきげん＝ハート。みんなの街は月をまたいで育つ） */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || fedToday || sleeping || away}
          onClick={() => act("feed")}
          className="min-h-[44px] rounded-full border border-[#CCD8CA] bg-white px-4 text-sm font-medium text-[#3C4F3D] hover:bg-[#EFF3EE] disabled:opacity-50"
        >
          <span className="inline-flex items-center gap-1.5">
            <Cookie filled /> {fedToday ? "おやつはあげたよ" : "おやつをあげる"}
          </span>
        </button>
        <button
          type="button"
          disabled={busy || away}
          onClick={() => act("pet")}
          className="min-h-[44px] rounded-full border border-[#CCD8CA] bg-white px-4 text-sm font-medium text-[#3C4F3D] hover:bg-[#EFF3EE] disabled:opacity-50"
        >
          <span className="inline-flex items-center gap-1.5">
            <Heart filled /> なでる
          </span>
        </button>
        {/* 第105便: 紙飛行機（スタッフどうしのありがとう） */}
        <PaperPlanes />
        {care && (
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#3C4F3D]">
            <CareMeter label="おやつ" value={care.fullness} kind="cookie" />
            <CareMeter label="ごきげん" value={care.mood} kind="heart" />
          </span>
        )}
        {care && (
          <span
            className="text-xs text-[#3C4F3D]"
            title={`みんなの街 レベル${garden.level}${garden.next !== null ? `（次のレベルまで あと${garden.next}）` : ""}。みんなのおやつ・なでるで、お庭・お花・木・建物が少しずつ増えていきます`}
          >
            🏘 みんなの街 Lv.{garden.level}
          </span>
        )}
      </div>

      </div>
      {/* 今日の予定・今週の締切 */}
      <div className="order-1 grid min-w-0 grid-cols-2 content-start gap-2 lg:order-2 lg:col-start-2">
        {/* 第74便: 今日やること（ホームから受け取る） */}
        {side && <div className="col-span-2 min-w-0">{side}</div>}
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-sm font-semibold text-gray-900">今日の予定</p>
          {events === null ? (
            <p className="mt-1 text-xs text-gray-500">読み込み中…</p>
          ) : events.length === 0 ? (
            <p className="mt-1 text-xs text-gray-500">院内カレンダーに、今日の予定はありません</p>
          ) : (
            <ul className="mt-1 space-y-0.5 text-sm text-gray-800">
              {events.map((e, i) => (
                <li key={i}>
                  <span className="mr-2 text-xs text-gray-500">{e.allDay ? "終日" : e.start.slice(11, 16)}</span>
                  {e.title}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link href="/tasks" className="block rounded-xl border border-gray-200 bg-white p-3 hover:bg-gray-50">
          <p className="text-sm font-semibold text-gray-900">今週の締切</p>
          {deadlines.length === 0 ? (
            <p className="mt-1 text-xs text-gray-500">7日以内の締切はありません</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {deadlines.map((t, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate text-gray-800">{t.title}</span>
                  <span className={`shrink-0 text-xs font-medium ${t.left <= 0 ? "text-rose-700" : t.left <= 2 ? "text-amber-700" : "text-gray-600"}`}>
                    {t.left < 0 ? "期限切れ" : t.left === 0 ? "今日まで" : `あと${t.left}日`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Link>
      </div>
      {/* 第123便: 探す・9つのカテゴリー（ホームから受け取る） */}
      {below && <div className="order-2 min-w-0 lg:order-3 lg:col-start-2">{below}</div>}
      </div>
    </section>
  );
}

// 第92便: おやつ＝丸いクッキー・ごきげん＝ハート。満たされた分は色つき、まだの分は薄い輪郭だけ（色だけに頼らない）
function Cookie({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="7.6" fill={filled ? "#D8B48A" : "none"} stroke={filled ? "#A9805C" : "#D5C7B6"} strokeWidth="1.5" />
      {filled && [[7, 7.5], [12.5, 7], [8.5, 12.5], [13, 12]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.15" fill="#7A5A43" />)}
    </svg>
  );
}
function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 17 C3 12 1.5 9 1.5 6.5 A4 4 0 0 1 10 5 A4 4 0 0 1 18.5 6.5 C18.5 9 17 12 10 17 Z" fill={filled ? "#C27C7B" : "none"} stroke={filled ? "#9E5F5E" : "#DDC3C2"} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
function CareMeter({ label, value, kind }: { label: string; value: number; kind: "cookie" | "heart" }) {
  const k = Math.max(0, Math.min(5, Math.round(value / 20)));
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${label} 5つのうち${k}つ`}>
      <span className="mr-0.5">{label}</span>
      {Array.from({ length: 5 }, (_, i) => (kind === "cookie" ? <Cookie key={i} filled={i < k} /> : <Heart key={i} filled={i < k} />))}
    </span>
  );
}
