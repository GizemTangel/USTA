/**
 * Kaynak biçimlendirme yardımcıları (Vancouver / ICMJE stili).
 * Discover ve Publish paketleri aynı biçimlendiriciyi kullanır.
 */

export interface CitableWork {
  title: string;
  authors?: string[];
  year?: number;
  journal?: string;
  journal_abbrev?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  pmid?: string;
  source?: "pubmed" | "mock" | string;
  verified?: boolean;
}

/** Yalnızca gerçek ve doğrulanmış kayıtlar kaynakçaya girebilir */
export function isVerifiedWork(work: CitableWork | null | undefined): boolean {
  if (!work || !work.title) return false;
  if (work.source === "mock" || work.verified === false) return false;
  return work.verified === true || work.source === "pubmed" || Boolean(work.pmid);
}

/** "Smith J." / "Smith, J" / "Smith J" → "Smith J" */
function normalizeAuthor(author: string): string {
  return author.replace(/,/g, "").replace(/\./g, "").replace(/\s+/g, " ").trim();
}

/** Vancouver kuralı: 6 yazara kadar hepsi, fazlası için ilk 6 + "et al." */
export function formatVancouverAuthors(authors?: string[]): string {
  const list = (authors || []).map(normalizeAuthor).filter(Boolean);
  if (list.length === 0) return "";
  return list.length > 6 ? `${list.slice(0, 6).join(", ")}, et al.` : `${list.join(", ")}.`;
}

export function formatVancouver(work: CitableWork): string {
  const parts: string[] = [];
  const authors = formatVancouverAuthors(work.authors);
  if (authors) parts.push(authors);

  const title = work.title.trim().replace(/[.\s]+$/, "");
  parts.push(`${title}.`);

  const journal = (work.journal_abbrev || work.journal || "").trim().replace(/\.$/, "");
  let pub = "";
  if (journal) pub += `${journal}.`;
  if (work.year) pub += ` ${work.year}`;
  if (work.volume) pub += `;${work.volume}`;
  if (work.issue) pub += `(${work.issue})`;
  if (work.pages) pub += `:${work.pages}`;
  if (pub.trim()) parts.push(`${pub.trim().replace(/\.$/, "")}.`);

  if (work.doi) parts.push(`doi:${work.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")}.`);
  if (work.pmid) parts.push(`PMID: ${work.pmid}.`);

  return parts.join(" ").replace(/\s+/g, " ").trim();
}
