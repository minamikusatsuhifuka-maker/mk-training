// 第59便: 名簿・スタッフの氏名・住所などを、入れ方（全角/半角・スペースの数・ハイフンの種類）にかかわらず同じ形にそろえる
// - 日本語の氏名：スペースを入れない（スタッフ名簿の決まり formatPersonName と同じ）。英字の氏名は半角スペース1つ
// - 英数字・記号は半角、カタカナは全角（NFKC）
// - 会社名・部署：スペースは1つにまとめる（日本語に接していれば全角、英数字どうしは半角）。住所のスペースは全角1つ
// - 住所：数字のあいだのハイフン・長音・「の」以外のつなぎ記号は「-」に
// - 電話：半角数字と「-」だけ（かっこは「-」に・携帯11けたは 090-1234-5678）。郵便番号：123-4567
// - メール：半角・小文字・スペースなし
import { formatPersonName } from "@/lib/staff-sheet";

const DASHES = /[‐‑‒–—―−－ｰ─━ー]/g;
const SPACES = /[\s\u3000]+/g;

const isWide = (ch: string) => /[^\x00-\x7F]/.test(ch);

/** スペースを1つにまとめる（日本語に接していれば全角、英数字どうしなら半角） */
function oneSpace(t: string): string {
  return t.replace(/(\S)[\s\u3000]+(?=(\S))/g, (_m, a: string, b: string) => `${a}${isWide(a) || isWide(b) ? "\u3000" : " "}`);
}

export function normName(v: string): string {
  return formatPersonName(v ?? "");
}

/** ふりがな：全角カタカナ・ひらがなのまま、スペースは入れない（英字は半角スペース1つ） */
export function normKana(v: string): string {
  return formatPersonName(v ?? "");
}

export function normText(v: string): string {
  const t = (v ?? "").normalize("NFKC").replace(SPACES, " ").trim();
  return oneSpace(t);
}

export function normAddress(v: string): string {
  // 住所のスペースは、すべて全角1つ（番地と建物名の区切りをそろえる）
  let t = (v ?? "").normalize("NFKC").replace(SPACES, " ").trim().replace(/ /g, "\u3000");
  // 数字のあいだのつなぎ記号 → 「-」（例：1−2ー3 → 1-2-3）
  t = t.replace(/(\d)\s*[‐‑‒–—―−－ｰ─━ー-]\s*(?=\d)/g, "$1-");
  return t;
}

export function normTel(v: string): string {
  let t = (v ?? "").normalize("NFKC").replace(DASHES, "-").replace(SPACES, "");
  t = t.replace(/^\((\d+)\)/, "$1-").replace(/\((\d+)\)/g, "-$1-").replace(/[()]/g, "");
  t = t.replace(/-{2,}/g, "-").replace(/^-|-$/g, "");
  // 携帯（090/080/070）の11けたは 090-1234-5678 の形に
  if (/^0[789]0\d{8}$/.test(t)) t = `${t.slice(0, 3)}-${t.slice(3, 7)}-${t.slice(7)}`;
  return t;
}

export function normZip(v: string): string {
  const d = (v ?? "").normalize("NFKC").replace(/[^\d]/g, "");
  return d.length === 7 ? `${d.slice(0, 3)}-${d.slice(3)}` : (v ?? "").normalize("NFKC").replace(SPACES, "").replace(DASHES, "-");
}

export function normEmail(v: string): string {
  return (v ?? "").normalize("NFKC").replace(SPACES, "").toLowerCase();
}

/** 第67便: さがすときのそろえ方（全角/半角・ひらがな/カタカナ・スペース・ハイフンのちがいを気にしない） */
export function foldForSearch(v: string): string {
  return (v ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
    .replace(/[\s\u3000\-‐‑–—―−ー]/g, "");
}

/** 第107便: 似ているか（新しく作る前に「同じものがありますよ」と案内するため）。2文字ずつの重なりで比べる */
export function similarity(a: string, b: string): number {
  const f = (s: string) => foldForSearch(s).replace(/\s/g, "");
  const x = f(a);
  const y = f(b);
  if (!x || !y) return 0;
  if (x.includes(y) || y.includes(x)) return 1;
  const grams = (s: string) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
  const gx = grams(x);
  const gy = grams(y);
  if (gx.size === 0 || gy.size === 0) return 0;
  let n = 0;
  for (const g of gx) if (gy.has(g)) n++;
  return n / (gx.size + gy.size - n);
}
export function similarItems<T>(q: string, list: T[], key: (t: T) => string, min = 0.3): T[] {
  if (foldForSearch(q).replace(/\s/g, "").length < 2) return [];
  return list
    .map((t) => ({ t, s: similarity(q, key(t)) }))
    .filter((r) => r.s >= min)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map((r) => r.t);
}
