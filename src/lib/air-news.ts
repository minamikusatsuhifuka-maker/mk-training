// 第89便: 📰 A.I.R.通信（毎朝8時）— 型・既定の情報源・分野・配信対象（クライアントとサーバーで共通）
// - 無料で公開されている情報源から候補を集め、1日1回だけAIで厳選・要約・当院との関連を作り、全員に同じものを配る
// - 医療情報は一次情報（公的機関・論文）を優先。事実（要点）とAIの考察（当院との関連）を分けて表示
// - 重要な医療情報は院長・医師の確認が済むまで「確認待ち」と表示
// - 情報源の利用条件を守る：再配布を禁じている情報源は使わない（既定で外す）。本文は載せず、短い要点と元記事へのリンクだけ
export const AIR_SETTINGS_KEY = "air_news_settings";
export const airDigestKey = (ymd: string) => `air_news_${ymd}`;

export const AIR_CATEGORIES = ["医療・皮膚科", "美容医療・美容", "医薬品・医療安全", "医療制度", "予防・未病", "経営・組織づくり", "人材育成", "AI・DX", "マーケティング", "社会・地域の動向"] as const;
export const AIR_AUDIENCES = ["全スタッフ", "院長", "医師", "管理者"] as const;
export type AirAudience = (typeof AIR_AUDIENCES)[number];

export type AirSource = {
  id: string;
  name: string;
  kind: "rss" | "pubmed";
  /** rss＝フィードのURL／pubmed＝検索の式 */
  target: string;
  category: string;
  enabled: boolean;
  /** 利用条件のメモ（再配布の可否など） */
  terms: string;
};
export type AirSettings = { sources: AirSource[]; maxItems: number; updatedAt?: string; updatedBy?: string };

export const DEFAULT_SOURCES: AirSource[] = [
  { id: "pubmed-derm", name: "PubMed（皮膚科・新着論文）", kind: "pubmed", target: "(dermatology[MeSH Terms] OR atopic dermatitis OR psoriasis OR urticaria) AND (review[pt] OR clinical trial[pt] OR guideline[pt])", category: "医療・皮膚科", enabled: true, terms: "米国国立医学図書館の公開データ（E-utilities）。題名・要旨の要点のみ使い、元論文へリンク" },
  { id: "pubmed-aesthetic", name: "PubMed（美容皮膚科・新着論文）", kind: "pubmed", target: "(cosmetic dermatology OR laser therapy[MeSH Terms] OR botulinum toxins OR dermal fillers OR skin aging)", category: "美容医療・美容", enabled: true, terms: "同上" },
  { id: "pmda-en", name: "PMDA（新着・英語）", kind: "rss", target: "https://www.pmda.go.jp/rss_008.xml", category: "医薬品・医療安全", enabled: false, terms: "利用条件の確認待ち（確認できたら有効に）" },
  { id: "mhlw-news", name: "厚生労働省 新着情報", kind: "rss", target: "https://www.mhlw.go.jp/stf/news.rdf", category: "医療制度", enabled: false, terms: "厚労省はRSSの情報の再配布やメールマガジン等の作成を断っているため使わない（元のページへのリンクで確認）" },
  { id: "xtech-it", name: "日経クロステック IT", kind: "rss", target: "https://tech.nikkeibp.co.jp/rss/xtech-it.rdf", category: "AI・DX", enabled: false, terms: "利用条件の確認待ち（無料公開の見出しのみ・確認できたら有効に）" },
];

export function normalizeAirSettings(raw: unknown): AirSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AirSettings>;
  const sources = (Array.isArray(r.sources) ? r.sources : DEFAULT_SOURCES)
    .filter((s) => s && typeof s.name === "string" && typeof s.target === "string")
    .map((s, i) => ({
      id: String(s.id || `s${i}`).slice(0, 40),
      name: s.name.trim().slice(0, 60),
      kind: s.kind === "pubmed" ? "pubmed" : "rss",
      target: s.target.trim().slice(0, 400),
      category: (AIR_CATEGORIES as readonly string[]).includes(s.category) ? s.category : AIR_CATEGORIES[0],
      enabled: s.enabled === true,
      terms: String(s.terms ?? "").slice(0, 200),
    }) as AirSource)
    .filter((s) => s.name && s.target && (s.kind === "pubmed" || /^https:\/\//.test(s.target)))
    .slice(0, 30);
  const maxItems = typeof r.maxItems === "number" ? Math.min(10, Math.max(3, Math.round(r.maxItems))) : 6;
  return { sources, maxItems, updatedAt: r.updatedAt, updatedBy: r.updatedBy };
}

export type AirItem = {
  id: string;
  title: string; // 記事の見出し（日本語）
  points: string[]; // 要点（事実。元記事に書かれていること）
  relevance: string; // 当院との関連（AIの考察）
  category: string;
  audiences: AirAudience[];
  source: string; // 情報源の名前
  publishedAt: string; // 発表日（YYYY-MM-DD）
  url: string; // 元記事
  medical: boolean; // 医療情報（院長・医師の確認が要る）
  reviewedBy?: string; // 確認した人
  reviewedAt?: string;
};
export type AirDigest = { date: string; createdAt: string; items: AirItem[]; candidates: number; errors: string[] };
