// 第89便: A.I.R.通信を作る（サーバー専用）— 候補を集める → 1回だけAIで厳選・要約 → 保存
import { callAI } from "@/lib/ai-provider";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { AIR_AUDIENCES, AIR_CATEGORIES, AIR_SETTINGS_KEY, airDigestKey, normalizeAirSettings, type AirDigest, type AirItem, type AirSettings, type AirSource } from "@/lib/air-news";

type Candidate = { title: string; url: string; date: string; snippet: string; source: string; category: string };
const UA = { "User-Agent": "mk-training STAFF PORTAL (A.I.R. news; internal use)" };
const jstYmd = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

export async function loadAirSettings(): Promise<AirSettings> {
  return normalizeAirSettings((await serverGetContentRow(AIR_SETTINGS_KEY).catch(() => null))?.data);
}
export async function loadDigest(ymd: string): Promise<AirDigest | null> {
  const d = (await serverGetContentRow(airDigestKey(ymd)).catch(() => null))?.data as AirDigest | undefined;
  return d && Array.isArray(d.items) ? d : null;
}
/** いちばん新しい配信（今日が無ければ7日前までさかのぼる） */
export async function loadLatestDigest(): Promise<AirDigest | null> {
  for (let i = 0; i < 7; i++) {
    const d = await loadDigest(jstYmd(new Date(Date.now() - i * 86400000)));
    if (d) return d;
  }
  return null;
}

const strip = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const tag = (block: string, name: string) => {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? strip(m[1]) : "";
};

async function fromRss(s: AirSource): Promise<Candidate[]> {
  const r = await fetch(s.target, { headers: UA, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${s.name}: ${r.status}`);
  const xml = await r.text();
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) ?? [];
  const since = Date.now() - 3 * 86400000;
  return blocks
    .map((b) => {
      const link = tag(b, "link") || (b.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
      const date = tag(b, "dc:date") || tag(b, "pubDate") || tag(b, "updated") || tag(b, "published");
      return { title: tag(b, "title"), url: link, date: date ? jstYmd(new Date(date)) : "", snippet: (tag(b, "description") || tag(b, "summary")).slice(0, 300), source: s.name, category: s.category };
    })
    .filter((c) => c.title && /^https?:\/\//.test(c.url) && (!c.date || Date.parse(c.date) >= since))
    .slice(0, 15);
}

async function fromPubmed(s: AirSource): Promise<Candidate[]> {
  const base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
  const q = encodeURIComponent(`(${s.target}) AND ("last 3 days"[edat])`);
  const ids = (((await (await fetch(`${base}/esearch.fcgi?db=pubmed&retmode=json&retmax=12&sort=pub+date&term=${q}`, { headers: UA, signal: AbortSignal.timeout(8000) })).json()) as { esearchresult?: { idlist?: string[] } }).esearchresult?.idlist ?? []);
  if (ids.length === 0) return [];
  const sum = (await (await fetch(`${base}/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`, { headers: UA, signal: AbortSignal.timeout(8000) })).json()) as { result?: Record<string, { title?: string; fulljournalname?: string; sortpubdate?: string }> };
  return ids
    .map((id) => {
      const x = sum.result?.[id];
      return { title: x?.title ?? "", url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`, date: (x?.sortpubdate ?? "").slice(0, 10).replace(/\//g, "-"), snippet: x?.fulljournalname ?? "", source: s.name, category: s.category };
    })
    .filter((c) => c.title);
}

/** その日のA.I.R.通信を作って保存する（AIは1回だけ） */
export async function buildDigest(): Promise<AirDigest> {
  const settings = await loadAirSettings();
  const errors: string[] = [];
  const all: Candidate[] = [];
  for (const s of settings.sources.filter((x) => x.enabled)) {
    try {
      all.push(...(s.kind === "pubmed" ? await fromPubmed(s) : await fromRss(s)));
    } catch (e) {
      errors.push(`${s.name}：取得できませんでした（${e instanceof Error ? e.message.slice(0, 60) : "不明"}）`);
    }
  }
  const seen = new Set<string>();
  const candidates = all.filter((c) => (seen.has(c.url) ? false : (seen.add(c.url), true))).slice(0, 40);
  const date = jstYmd();
  let items: AirItem[] = [];
  if (candidates.length > 0) {
    const list = candidates.map((c, i) => `[${i}] ${c.title}｜${c.source}｜${c.date}｜${c.category}｜${c.snippet}`).join("\n");
    const r = await callAI({
      feature: "air-news",
      json: true,
      maxTokens: 4000,
      system: `あなたは南草津皮フ科クリニック（滋賀県草津市・皮膚科と美容皮膚科・スタッフ約12名）の朝の情報便「A.I.R.通信」の編集者です。
候補の中から、スタッフが短時間で理解でき、学びや業務改善につながるものを最大${settings.maxItems}件だけ厳選し、日本語でまとめます。
【守ること】
- 「points」は候補に書かれている事実だけ（推測を混ぜない・本文を写さず短く言い換える・各40字以内・2〜3個）
- 「relevance」は当院との関連（AIの考察であることが分かる言い方で・60字以内）
- 医療・医薬品・安全に関わる情報は medical を true に（院長・医師の確認が要る）
- 分野は次から1つ：${AIR_CATEGORIES.join("／")}
- 配信対象は次から（複数可）：${AIR_AUDIENCES.join("／")}
出力は JSON：{"items":[{"index":候補の番号,"title":"日本語の見出し","points":["…"],"relevance":"…","category":"…","audiences":["…"],"medical":true/false}]}`,
      messages: [{ role: "user", content: `今日の候補（${date}）：\n${list}` }],
    });
    if (r.ok) {
      try {
        const t = r.text;
        const o = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) as { items?: { index: number; title: string; points: string[]; relevance: string; category: string; audiences: string[]; medical: boolean }[] };
        items = (o.items ?? [])
          .filter((x) => candidates[x.index])
          .slice(0, settings.maxItems)
          .map((x, i) => {
            const c = candidates[x.index];
            return {
              id: `${date}-${i}`,
              title: String(x.title || c.title).slice(0, 80),
              points: (Array.isArray(x.points) ? x.points : []).map((p) => String(p).slice(0, 60)).slice(0, 3),
              relevance: String(x.relevance ?? "").slice(0, 120),
              category: (AIR_CATEGORIES as readonly string[]).includes(x.category) ? x.category : c.category,
              audiences: (Array.isArray(x.audiences) ? x.audiences : ["全スタッフ"]).filter((a): a is (typeof AIR_AUDIENCES)[number] => (AIR_AUDIENCES as readonly string[]).includes(a)),
              source: c.source,
              publishedAt: c.date,
              url: c.url,
              medical: x.medical === true,
            };
          });
      } catch {
        errors.push("AIの結果を読み取れませんでした");
      }
    } else errors.push("AIが要約できませんでした");
  }
  const digest: AirDigest = { date, createdAt: new Date().toISOString(), items, candidates: candidates.length, errors };
  await serverPutContentRow(airDigestKey(date), "admin", digest);
  return digest;
}
