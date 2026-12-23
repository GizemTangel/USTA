import { formatVancouver, isVerifiedWork, CitableWork } from "@nokta/orchestrator";

/**
 * Atıf yöneticisi (Vancouver / ICMJE):
 * - Modele yalnızca doğrulanmış (PubMed) kaynaklar numaralı liste olarak verilir.
 * - Model yalnızca [n] biçiminde atıf yapabilir.
 * - Üretim sonrası atıflar metindeki ilk geçiş sırasına göre yeniden numaralandırılır,
 *   aralık dışı numaralar ve yazar-yıl atıfları temizlenir, kaynakça yalnızca atıf yapılan kaynaklardan üretilir.
 */

export interface ReferenceCandidate {
  no: number;
  citation: string;
  title: string;
  year?: number;
  abstract?: string;
}

export interface CitationFinalizeResult {
  text: string;
  references: CitableWork[];
  referencesSection: string;
  issues: string[];
}

/** [1], [1, 3], [2-4], [1–3, 5] */
export const NUMERIC_CITATION_REGEX = /\[(\d{1,3}(?:\s*[-–,]\s*\d{1,3})*)\]/g;

/** [Smith, 2020], [Smith et al., 2020], [Martineau ve ark. 2017] gibi yazar-yıl atıfları */
export const AUTHOR_YEAR_CITATION_REGEX =
  /\s?\[(?!Bilgi|Öneri|Varsayım|Etik|Yazılım|Güç|CONSORT|STROBE|Ürün|Kappa|Tamamlama|VERİ|künye|!)[A-ZÇĞİÖŞÜ][^\[\]\d]{0,80}?,?\s*(?:19|20)\d{2}[a-z]?(?:\s*;\s*[^\[\]]{0,80}?(?:19|20)\d{2}[a-z]?)*\]/g;

/** Kaldırılan atıfın yerini işaretleyen geçici karakter */
const REMOVED = "\u0000";

export function getVerifiedPapers<T extends CitableWork>(papers?: T[] | null): T[] {
  return (papers || []).filter(isVerifiedWork);
}

function truncate(text: string | undefined, max: number): string | undefined {
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

/** Modele verilecek numaralı kaynak listesi */
export function buildReferenceCandidates(papers?: CitableWork[] | null, abstractChars = 500): ReferenceCandidate[] {
  return getVerifiedPapers(papers).map((p: any, i) => ({
    no: i + 1,
    citation: formatVancouver(p),
    title: p.title,
    year: p.year,
    abstract: truncate(p.abstract, abstractChars),
  }));
}

export function buildCitationRules(candidateCount: number): string {
  if (candidateCount === 0) {
    return `ATIF KURALLARI:
- Doğrulanmış kaynak listesi BOŞTUR. Metinde HİÇBİR atıf ([n], [Yazar, Yıl], "X ve ark.") kullanma ve hiçbir yazar/çalışma adı uydurma.
- Literatüre genel ve temkinli ifadelerle değin ("literatürde ... bildirilmektedir" yerine "... olduğu düşünülmektedir").`;
  }
  return `ATIF KURALLARI (Vancouver):
- Atıf YALNIZCA "references" listesindeki numaralarla ve köşeli parantez içinde yapılır: [1], [2, 4], [1-3].
- references listesinde olmayan HİÇBİR yazar, yıl, çalışma veya dergi adı yazma. [Yazar, Yıl] biçimi YASAKTIR.
- Bir kaynağa yalnızca kendi özetinde (abstract) gerçekten yazan bir bilgi için atıf yap; özette olmayan bulguyu kaynağa yükleme.
- Kaynak numarası 1 ile ${candidateCount} arasında olmalıdır.
- Kaynakça bölümü YAZMA; sistem otomatik ekleyecektir.`;
}

function expandGroup(group: string): number[] {
  const nums: number[] = [];
  for (const part of group.split(",")) {
    const range = part.split(/[-–]/).map((x) => parseInt(x.trim(), 10));
    if (range.length === 2 && !isNaN(range[0]) && !isNaN(range[1]) && range[1] >= range[0] && range[1] - range[0] < 50) {
      for (let n = range[0]; n <= range[1]; n++) nums.push(n);
    } else if (!isNaN(range[0])) {
      nums.push(range[0]);
    }
  }
  return nums;
}

/** [1, 2, 3, 5] → "1-3, 5" */
export function compressNumbers(nums: number[]): string {
  const sorted = Array.from(new Set(nums)).sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    if (j - i >= 2) parts.push(`${sorted[i]}-${sorted[j]}`);
    else for (let k = i; k <= j; k++) parts.push(String(sorted[k]));
    i = j + 1;
  }
  return parts.join(", ");
}

export function formatReferenceList(refs: CitableWork[]): string {
  if (refs.length === 0) {
    return `## Kaynaklar\n\n*Doğrulanmış kaynak bulunamadı. Metindeki literatür ifadeleri için PubMed taraması ile kaynak eklenmelidir.*\n`;
  }
  return `## Kaynaklar\n\n${refs.map((r, i) => `${i + 1}. ${formatVancouver(r)}`).join("\n")}\n`;
}

/**
 * Üretilen metindeki atıfları doğrular, yeniden numaralandırır ve kaynakçayı üretir.
 * @param papers Modele numaralı olarak verilen kaynaklar (sıra = numara - 1)
 */
export function finalizeCitations(text: string, papers?: CitableWork[] | null): CitationFinalizeResult {
  const verified = getVerifiedPapers(papers);
  const issues: string[] = [];

  // 1. Yazar-yıl atıflarını kaldır (kaynak listesiyle eşlenemez, uydurma olabilir)
  let working = text.replace(AUTHOR_YEAR_CITATION_REGEX, (match) => {
    issues.push(`Doğrulanamayan yazar-yıl atıfı kaldırıldı: ${match.trim()}`);
    return REMOVED;
  });

  // 2. Numaralı atıfları ilk geçiş sırasına göre yeniden numaralandır
  const oldToNew = new Map<number, number>();
  const order: number[] = [];
  working = working.replace(NUMERIC_CITATION_REGEX, (match, group: string) => {
    const nums = expandGroup(group);
    const kept: number[] = [];
    for (const n of nums) {
      if (n < 1 || n > verified.length) {
        issues.push(`Kaynak listesinde olmayan atıf numarası kaldırıldı: [${n}]`);
        continue;
      }
      if (!oldToNew.has(n)) {
        order.push(n);
        oldToNew.set(n, order.length);
      }
      kept.push(oldToNew.get(n)!);
    }
    return kept.length > 0 ? `[${compressNumbers(kept)}]` : REMOVED;
  });

  // 3. Kaldırılan atıfların bıraktığı boşlukları temizle
  //    (yalnızca kaldırılan atıfların yerinde; metnin geri kalanına dokunulmaz)
  working = working.replace(/[ \t]*\u0000/g, "");

  const references = order.map((n) => verified[n - 1]);
  const uncited = verified.length - references.length;
  if (uncited > 0) {
    issues.push(`${uncited} doğrulanmış kaynağa metinde atıf yapılmadı; kaynakçaya eklenmedi.`);
  }

  return { text: working, references, referencesSection: formatReferenceList(references), issues };
}
