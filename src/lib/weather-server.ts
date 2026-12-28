// 第71便: 草津市の天気・気温・警報・注意報・地震（気象庁の公開データ。無料・登録不要）
// - 取れなかったものは「取得できていません」として返す（正常とは扱わない）
// - 警報・注意報は 2026-05-29 からの新しい体系（bosai/warning/data/r8/）。旧 data/warning/ は 5/28 で止まっているので使わない
// - 草津市＝市町村コード 2520200（滋賀県 250000・南部 250010）。気温は大津（アメダス 60216）
// - 公開情報だけを扱う（スタッフの情報・院内の情報は入れない）
const OFFICE = "250000";
const AREA = "250010"; // 南部
const CITY = "2520200"; // 草津市
const AMEDAS = "60216"; // 大津
const UA = { "User-Agent": "mk-training STAFF PORTAL (weather)" };

/** r8 の種類コード → 名前・重さ（4=特別警報 3=危険警報 2=警報 1=注意報） */
const KINDS: Record<string, { name: string; level: 1 | 2 | 3 | 4 }> = {
  "10": { name: "レベル2大雨注意報", level: 1 },
  "03": { name: "レベル3大雨警報", level: 2 },
  "43": { name: "レベル4大雨危険警報", level: 3 },
  "33": { name: "レベル5大雨特別警報", level: 4 },
  "29": { name: "レベル2土砂災害注意報", level: 1 },
  "09": { name: "レベル3土砂災害警報", level: 2 },
  "49": { name: "レベル4土砂災害危険警報", level: 3 },
  "39": { name: "レベル5土砂災害特別警報", level: 4 },
  "19": { name: "レベル2高潮注意報", level: 1 },
  "08": { name: "レベル3高潮警報", level: 2 },
  "48": { name: "レベル4高潮危険警報", level: 3 },
  "38": { name: "レベル5高潮特別警報", level: 4 },
  "15": { name: "強風注意報", level: 1 },
  "05": { name: "暴風警報", level: 2 },
  "35": { name: "暴風特別警報", level: 4 },
  "13": { name: "風雪注意報", level: 1 },
  "02": { name: "暴風雪警報", level: 2 },
  "32": { name: "暴風雪特別警報", level: 4 },
  "12": { name: "大雪注意報", level: 1 },
  "06": { name: "大雪警報", level: 2 },
  "36": { name: "大雪特別警報", level: 4 },
  "16": { name: "波浪注意報", level: 1 },
  "07": { name: "波浪警報", level: 2 },
  "37": { name: "波浪特別警報", level: 4 },
  "14": { name: "雷注意報", level: 1 },
  "17": { name: "融雪注意報", level: 1 },
  "20": { name: "濃霧注意報", level: 1 },
  "21": { name: "乾燥注意報", level: 1 },
  "22": { name: "なだれ注意報", level: 1 },
  "23": { name: "低温注意報", level: 1 },
  "24": { name: "霜注意報", level: 1 },
  "25": { name: "着氷注意報", level: 1 },
  "26": { name: "着雪注意報", level: 1 },
};
/** 報の種類ごとに、どの種類コードを受け持つか（「発表警報・注意報はなし」のときに消す範囲） */
const DATA_TYPE_CODES: Record<string, string[]> = {
  VPWW55: ["10", "03", "43", "33"],
  VPWW56: ["29", "09", "49", "39"],
  VPWW57: ["19", "08", "48", "38"],
  VPWW58: ["15", "05", "35", "13", "02", "32"],
  VPWW59: ["16", "07", "37"],
  VPWW60: ["12", "06", "36"],
  VPWW61: ["14", "17", "20", "21", "22", "23", "24", "25", "26"],
};

export type WeatherDay = { date: string; text: string; code: string; pop: string; high: string; low: string };
export type WeatherWarning = { code: string; name: string; level: 1 | 2 | 3 | 4; since: string };
export type WeatherQuake = { at: string; place: string; maxShiga: string; magnitude: string };
export type WeatherInfo = {
  fetchedAt: string;
  forecast: { ok: boolean; text: string; code: string; high: string; low: string; pop: string; reportedAt: string; point?: string };
  now: { ok: boolean; temp: string; at: string };
  warnings: { ok: boolean; list: WeatherWarning[]; reportedAt: string };
  quake: { ok: boolean; recent: WeatherQuake | null };
  /** 第121便: 今日・明日・あさっての3日分（台風などの見通しを立てやすく） */
  days?: WeatherDay[];
  /** 第123便: 管理画面の基本設定（表示のスイッチだけ） */
  settings?: import("./weather-settings").WeatherSettings;
  /** 第121便: 発生中の台風（気象庁の台風情報。0件なら空） */
  typhoon?: { ok: boolean; list: string[] };
  links: { jma: string; city: string; typhoon?: string; week?: string };
  source: string;
};

async function getJson(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: UA, next: { revalidate: 600 }, signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
async function getText(url: string): Promise<string> {
  const r = await fetch(url, { headers: UA, next: { revalidate: 300 }, signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.text();
}
type Obj = Record<string, unknown>;
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
const s = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const jstYmd = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

async function loadForecast(office = OFFICE, area = AREA, amedas = AMEDAS): Promise<WeatherInfo["forecast"]> {
  const empty = { ok: false, text: "", code: "", high: "", low: "", pop: "", reportedAt: "" };
  try {
    const data = arr(await getJson(`https://www.jma.go.jp/bosai/forecast/data/forecast/${office}.json`));
    const first = data[0];
    if (!first) return empty;
    const series = arr(first.timeSeries);
    let text = "";
    let code = "";
    let pop = "";
    let high = "";
    let low = "";
    let point = "";
    for (const ts of series) {
      const defs = (Array.isArray(ts.timeDefines) ? ts.timeDefines : []) as string[];
      const areas = arr(ts.areas);
      const mine = areas.find((a) => s((a.area as Obj)?.code) === area || s((a.area as Obj)?.code) === amedas) ?? areas[0];
      if (!mine) continue;
      if (Array.isArray(mine.weathers) && !text) {
        text = s((mine.weathers as unknown[])[0]).replace(/\u3000/g, " ");
        code = s((Array.isArray(mine.weatherCodes) ? mine.weatherCodes : [])[0]);
      }
      if (Array.isArray(mine.pops) && !pop) {
        // 今日の残りの時間帯の、いちばん高い降水確率
        const today = jstYmd();
        const vals = (mine.pops as unknown[]).map(s).filter((_, i) => (defs[i] ?? "").startsWith(today) && s((mine.pops as unknown[])[i]) !== "");
        pop = vals.length ? String(Math.max(...vals.map(Number))) : "";
      }
      if (Array.isArray(mine.temps) && !point) point = s((mine.area as Obj)?.name);
      if (Array.isArray(mine.temps) && !high) {
        // temps は [今日の最低, 今日の最高, ...] か、朝の発表では [今日の最高, 今日の最高] の形
        const t = (mine.temps as unknown[]).map(s);
        const today = jstYmd();
        const idx = defs.map((d, i) => (d.startsWith(today) ? i : -1)).filter((i) => i >= 0);
        if (idx.length >= 2) {
          const vals = idx.map((i) => t[i]).filter(Boolean).map(Number);
          if (vals.length) {
            high = String(Math.max(...vals));
            const lo = Math.min(...vals);
            low = lo !== Math.max(...vals) ? String(lo) : "";
          }
        }
      }
    }
    return { ok: !!text, text, code, high, low, pop, reportedAt: s(first.reportDatetime), point };
  } catch {
    return empty;
  }
}

/** 第121便: 3日分。天気は府県予報（今日〜あさって）、降水確率・気温は府県予報→週間予報の順で埋める */
async function loadDays(office = OFFICE, area = AREA, amedas = AMEDAS): Promise<WeatherDay[]> {
  try {
    const data = arr(await getJson(`https://www.jma.go.jp/bosai/forecast/data/forecast/${office}.json`));
    const pick = (areas: Obj[], codes: string[]) => areas.find((a) => codes.includes(s((a.area as Obj)?.code))) ?? areas[0];
    const days = new Map<string, WeatherDay>();
    const day = (ymd: string) => {
      if (!days.has(ymd)) days.set(ymd, { date: ymd, text: "", code: "", pop: "", high: "", low: "" });
      return days.get(ymd)!;
    };
    // 府県予報
    const short = arr(data[0]?.timeSeries);
    for (const ts of short) {
      const defs = (Array.isArray(ts.timeDefines) ? ts.timeDefines : []) as string[];
      const mine = pick(arr(ts.areas), [area, amedas]);
      if (!mine) continue;
      if (Array.isArray(mine.weathers)) {
        defs.forEach((d, i) => {
          const x = day(d.slice(0, 10));
          if (!x.text) {
            x.text = s((mine.weathers as unknown[])[i]).replace(/\u3000/g, " ");
            x.code = s((Array.isArray(mine.weatherCodes) ? mine.weatherCodes : [])[i]);
          }
        });
      }
      if (Array.isArray(mine.pops)) {
        const byDay = new Map<string, number[]>();
        defs.forEach((d, i) => {
          const v = s((mine.pops as unknown[])[i]);
          if (v === "") return;
          const k = d.slice(0, 10);
          byDay.set(k, [...(byDay.get(k) ?? []), Number(v)]);
        });
        for (const [k, v] of byDay) if (!day(k).pop) day(k).pop = String(Math.max(...v));
      }
      if (Array.isArray(mine.temps)) {
        const byDay = new Map<string, number[]>();
        defs.forEach((d, i) => {
          const v = s((mine.temps as unknown[])[i]);
          if (v === "") return;
          const k = d.slice(0, 10);
          byDay.set(k, [...(byDay.get(k) ?? []), Number(v)]);
        });
        for (const [k, v] of byDay) {
          const x = day(k);
          if (!x.high) x.high = String(Math.max(...v));
          if (!x.low && Math.min(...v) !== Math.max(...v)) x.low = String(Math.min(...v));
        }
      }
    }
    // 週間予報（あさっての降水確率・気温など、府県予報に無いところを埋める）
    const week = arr(data[1]?.timeSeries);
    for (const ts of week) {
      const defs = (Array.isArray(ts.timeDefines) ? ts.timeDefines : []) as string[];
      const mine = pick(arr(ts.areas), [area, amedas]);
      if (!mine) continue;
      defs.forEach((d, i) => {
        const k = d.slice(0, 10);
        if (!days.has(k)) return; // 3日より先は使わない
        const x = day(k);
        const at = (key: string) => (Array.isArray(mine[key]) ? s((mine[key] as unknown[])[i]) : "");
        if (!x.code && at("weatherCodes")) x.code = at("weatherCodes");
        if (!x.pop && at("pops")) x.pop = at("pops");
        if (!x.high && at("tempsMax")) x.high = at("tempsMax");
        if (!x.low && at("tempsMin")) x.low = at("tempsMin");
      });
    }
    const today = jstYmd();
    return [...days.values()].filter((d) => d.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 3);
  } catch {
    return [];
  }
}

/** 第121便: 発生中の台風（気象庁の台風情報）。形が変わっても落ちないように、読めたものだけ出す */
async function loadTyphoon(): Promise<NonNullable<WeatherInfo["typhoon"]>> {
  try {
    const list = arr(await getJson("https://www.jma.go.jp/bosai/typhoon/data/targetTc.json"));
    const names = list.map((t) => {
      const num = s(t.typhoonNumber) || s(t.tropicalCyclone).replace(/\D/g, "");
      const n = num.length >= 2 ? Number(num.slice(-2)) : NaN;
      return Number.isFinite(n) && n > 0 ? `台風第${n}号` : "熱帯低気圧・台風";
    });
    return { ok: true, list: names };
  } catch {
    return { ok: false, list: [] };
  }
}

async function loadNow(): Promise<WeatherInfo["now"]> {
  try {
    const latest = (await getText("https://www.jma.go.jp/bosai/amedas/data/latest_time.txt")).trim();
    const d = new Date(latest);
    if (Number.isNaN(d.getTime())) return { ok: false, temp: "", at: "" };
    const p = (n: number) => String(n).padStart(2, "0");
    const j = new Date(d.getTime() + 9 * 3600e3);
    const key = `${j.getUTCFullYear()}${p(j.getUTCMonth() + 1)}${p(j.getUTCDate())}${p(j.getUTCHours())}${p(j.getUTCMinutes())}00`;
    const map = (await getJson(`https://www.jma.go.jp/bosai/amedas/data/map/${key}.json`)) as Obj;
    const st = map[AMEDAS] as Obj | undefined;
    const temp = Array.isArray(st?.temp) ? s((st!.temp as unknown[])[0]) : "";
    return { ok: temp !== "", temp, at: latest };
  } catch {
    return { ok: false, temp: "", at: "" };
  }
}

async function loadWarnings(office = OFFICE, city = CITY): Promise<WeatherInfo["warnings"]> {
  try {
    const reports = arr(await getJson(`https://www.jma.go.jp/bosai/warning/data/r8/${office}.json`));
    if (reports.length === 0) return { ok: false, list: [], reportedAt: "" };
    const state = new Map<string, { status: string; at: string }>();
    let reportedAt = "";
    const sorted = [...reports].sort((a, b) => s(a.reportDatetime).localeCompare(s(b.reportDatetime)));
    for (const r of sorted) {
      const at = s(r.reportDatetime);
      if (at > reportedAt) reportedAt = at;
      const items = arr((r.warning as Obj | undefined)?.class20Items);
      const mine = items.find((i) => s(i.areaCode) === city);
      if (!mine) continue;
      for (const k of arr(mine.kinds)) {
        const code = s(k.code);
        const status = s(k.status);
        if (!code) {
          // 「発表警報・注意報はなし」：この報が受け持つ種類を消す
          for (const c of DATA_TYPE_CODES[s(r.dataTypeCode)] ?? []) state.delete(c);
          continue;
        }
        state.set(code, { status, at });
      }
    }
    const list: WeatherWarning[] = [];
    for (const [code, v] of state) {
      if (v.status !== "発表" && v.status !== "継続") continue;
      const k = KINDS[code] ?? { name: `警報・注意報（種類 ${code}）`, level: 1 as const };
      list.push({ code, name: k.name, level: k.level, since: v.at });
    }
    list.sort((a, b) => b.level - a.level || a.code.localeCompare(b.code));
    return { ok: true, list, reportedAt };
  } catch {
    return { ok: false, list: [], reportedAt: "" };
  }
}

async function loadQuake(): Promise<WeatherInfo["quake"]> {
  try {
    const list = arr(await getJson("https://www.jma.go.jp/bosai/quake/data/list.json"));
    const since = Date.now() - 24 * 3600e3;
    for (const q of list.slice(0, 40)) {
      const at = s(q.at);
      if (!at || new Date(at).getTime() < since) continue;
      const shiga = arr(q.int).find((p) => s(p.code) === "25");
      const maxi = s(shiga?.maxi);
      // 滋賀県で震度3以上のときだけ出す
      if (maxi && (maxi >= "3" || maxi.startsWith("5") || maxi.startsWith("6") || maxi === "7")) {
        return { ok: true, recent: { at, place: s(q.anm), maxShiga: maxi.replace("-", "弱").replace("+", "強"), magnitude: s(q.mag) } };
      }
    }
    return { ok: true, recent: null };
  } catch {
    return { ok: false, recent: null };
  }
}

export async function loadWeather(): Promise<WeatherInfo> {
  const [forecast, now, warnings, quake, days, typhoon] = await Promise.all([loadForecast(), loadNow(), loadWarnings(), loadQuake(), loadDays(), loadTyphoon()]);
  return {
    fetchedAt: new Date().toISOString(),
    forecast,
    now,
    warnings,
    quake,
    days,
    typhoon,
    links: {
      typhoon: "https://www.jma.go.jp/bosai/map.html#contents=typhoon",
      week: `https://www.jma.go.jp/bosai/forecast/#area_type=offices&area_code=${OFFICE}`,
      jma: `https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=${CITY}&lang=ja`,
      city: "https://www.city.kusatsu.shiga.jp/",
    },
    source: "気象庁",
  };
}

// ─── 第85便: 個人で登録する地域（全国の市区町村・最大3つ）────────────────────────
// 市区町村の一覧は気象庁の area.json（class20s＝警報・注意報の区域）。親をたどって一次細分区域（class10）と府県予報区（office）を求める
type AreaJson = { offices: Record<string, { name: string }>; class10s: Record<string, { name: string; parent: string }>; class15s: Record<string, { name: string; parent: string }>; class20s: Record<string, { name: string; parent: string }> };
async function loadAreaJson(): Promise<AreaJson> {
  const r = await fetch("https://www.jma.go.jp/bosai/common/const/area.json", { headers: UA, next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as AreaJson;
}
export type RegionRef = { code: string; name: string; pref: string };
function resolveRegion(a: AreaJson, code: string): (RegionRef & { office: string; class10: string }) | null {
  const c20 = a.class20s[code];
  if (!c20) return null;
  const c15 = a.class15s[c20.parent];
  const class10 = c15?.parent ?? "";
  const office = a.class10s[class10]?.parent ?? "";
  if (!office) return null;
  return { code, name: c20.name, pref: a.offices[office]?.name ?? "", office, class10 };
}
/** 市区町村を名前で探す（最大20件） */
export async function searchRegions(q: string): Promise<RegionRef[]> {
  const term = q.trim();
  if (!term) return [];
  const a = await loadAreaJson();
  const out: RegionRef[] = [];
  for (const code of Object.keys(a.class20s)) {
    const r = resolveRegion(a, code);
    if (!r) continue;
    if (`${r.pref}${r.name}`.includes(term)) out.push({ code: r.code, name: r.name, pref: r.pref });
    if (out.length >= 20) break;
  }
  return out;
}
export type RegionWeather = RegionRef & { forecast: WeatherInfo["forecast"]; warnings: WeatherInfo["warnings"]; jma: string; days?: WeatherDay[] };
/** 登録した地域の天気・警報（公開情報だけ。だれが登録したかはここでは扱わない） */
export async function loadRegionWeather(codes: string[]): Promise<RegionWeather[]> {
  const a = await loadAreaJson();
  const refs = codes.slice(0, 3).map((c) => resolveRegion(a, c)).filter((r): r is NonNullable<typeof r> => !!r);
  return Promise.all(
    refs.map(async (r) => {
      // 第123便: 登録した地域も3日分
      const [forecast, warnings, days] = await Promise.all([loadForecast(r.office, r.class10, ""), loadWarnings(r.office, r.code), loadDays(r.office, r.class10, "")]);
      return { code: r.code, name: r.name, pref: r.pref, forecast, warnings, days, jma: `https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=${r.code}&lang=ja` };
    })
  );
}
