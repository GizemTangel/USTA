/**
 * NCBI E-utilities (PubMed) istemcisi.
 * - esearch: sorgu için PMID listesi ve toplam kayıt sayısı
 * - efetch (XML): başlık, yazarlar, dergi, yıl, cilt, sayı, sayfa, DOI ve özet
 * Harici bağımlılık kullanmaz; XML basit ve öngörülebilir olduğu için düzenli ifadelerle ayrıştırılır.
 * Belgeler: https://www.ncbi.nlm.nih.gov/books/NBK25499/
 */

export interface PubMedArticle {
  pmid: string;
  title: string;
  authors: string[]; // Vancouver biçiminde: "Soyad AB"
  journal?: string; // tam dergi adı
  journal_abbrev?: string; // ISO kısaltması (Vancouver için)
  year?: number;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  abstract?: string;
  /** PubMed yayın türleri (ör. "Randomized Controlled Trial", "Meta-Analysis", "Review") */
  publication_types?: string[];
  url: string;
}

export interface PubMedSearchResult {
  query: string;
  total_count: number;
  articles: PubMedArticle[];
}

export interface PubMedClientOptions {
  apiKey?: string;
  maxResults?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  /** Geçici hatalarda (429, 5xx, bağlantı/zaman aşımı) en fazla kaç kez yeniden denensin (varsayılan 3) */
  retries?: number;
  /** İlk bekleme süresi (ms); her denemede iki katına çıkar (varsayılan 1000) */
  retryDelayMs?: number;
}

/** NCBI sınırı: API anahtarı yoksa saniyede 3, varsa 10 istek. İstekler arasında en az bu kadar beklenir. */
let lastRequestAt = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isTransient(err: PubMedError): boolean {
  if (err.status === undefined) return true; // bağlantı hatası veya zaman aşımı
  return err.status === 429 || err.status >= 500;
}

const DEFAULT_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const TOOL_NAME = "usta-research-platform";

export class PubMedError extends Error {
  /** Sunucunun Retry-After başlığıyla bildirdiği bekleme süresi */
  retryAfterMs?: number;
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "PubMedError";
  }
}

export function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** İç etiketleri (<i>, <sup> vb.) temizleyip boşlukları sadeleştirir */
function cleanText(raw?: string | null): string {
  if (!raw) return "";
  return decodeXmlEntities(raw.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

function firstMatch(xml: string, regex: RegExp): string | undefined {
  const m = xml.match(regex);
  return m ? m[1] : undefined;
}

export function parsePubMedXml(xml: string): PubMedArticle[] {
  const articles: PubMedArticle[] = [];
  const blocks = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) || [];

  for (const rawBlock of blocks) {
    // Atıf yapılan kaynakların listesi ve başka dildeki özetler bu makaleye ait değildir
    const block = rawBlock
      .replace(/<ReferenceList>[\s\S]*?<\/ReferenceList>/g, "")
      .replace(/<OtherAbstract[\s\S]*?<\/OtherAbstract>/g, "");
    const pmid = firstMatch(block, /<PMID[^>]*>(\d+)<\/PMID>/);
    if (!pmid) continue;

    const title = cleanText(firstMatch(block, /<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/)).replace(/\.$/, "");

    const authors: string[] = [];
    const authorList = firstMatch(block, /<AuthorList[^>]*>([\s\S]*?)<\/AuthorList>/) || "";
    for (const author of authorList.match(/<Author[\s>][\s\S]*?<\/Author>/g) || []) {
      const last = cleanText(firstMatch(author, /<LastName>([\s\S]*?)<\/LastName>/));
      const initials = cleanText(firstMatch(author, /<Initials>([\s\S]*?)<\/Initials>/));
      const collective = cleanText(firstMatch(author, /<CollectiveName>([\s\S]*?)<\/CollectiveName>/));
      if (last) authors.push(initials ? `${last} ${initials}` : last);
      else if (collective) authors.push(collective);
    }

    const journalBlock = firstMatch(block, /<Journal>([\s\S]*?)<\/Journal>/) || "";
    const journal = cleanText(firstMatch(journalBlock, /<Title>([\s\S]*?)<\/Title>/)) || undefined;
    const journal_abbrev = cleanText(firstMatch(journalBlock, /<ISOAbbreviation>([\s\S]*?)<\/ISOAbbreviation>/)) || undefined;
    const volume = cleanText(firstMatch(journalBlock, /<Volume>([\s\S]*?)<\/Volume>/)) || undefined;
    const issue = cleanText(firstMatch(journalBlock, /<Issue>([\s\S]*?)<\/Issue>/)) || undefined;

    const pubDate = firstMatch(journalBlock, /<PubDate>([\s\S]*?)<\/PubDate>/) || "";
    const yearStr =
      firstMatch(pubDate, /<Year>(\d{4})<\/Year>/) ||
      firstMatch(pubDate, /<MedlineDate>(\d{4})/) ||
      firstMatch(block, /<ArticleDate[^>]*>[\s\S]*?<Year>(\d{4})<\/Year>/);
    const year = yearStr ? Number(yearStr) : undefined;

    const pages = cleanText(firstMatch(block, /<MedlinePgn>([\s\S]*?)<\/MedlinePgn>/)) || undefined;

    const doi =
      cleanText(firstMatch(block, /<ELocationID EIdType="doi"[^>]*>([\s\S]*?)<\/ELocationID>/)) ||
      cleanText(firstMatch(block, /<ArticleId IdType="doi">([\s\S]*?)<\/ArticleId>/)) ||
      undefined;

    const abstractParts: string[] = [];
    for (const m of block.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)) {
      const label = firstMatch(m[1], /Label="([^"]+)"/);
      const text = cleanText(m[2]);
      if (text) abstractParts.push(label ? `${decodeXmlEntities(label)}: ${text}` : text);
    }

    const publication_types = Array.from(block.matchAll(/<PublicationType[^>]*>([\s\S]*?)<\/PublicationType>/g)).map((m) =>
      cleanText(m[1])
    );

    articles.push({
      pmid,
      publication_types: publication_types.length ? publication_types : undefined,
      title,
      authors,
      journal,
      journal_abbrev,
      year,
      volume,
      issue,
      pages,
      doi,
      abstract: abstractParts.join(" ") || undefined,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    });
  }

  return articles;
}

export class PubMedClient {
  private readonly apiKey?: string;
  private readonly maxResults: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly baseUrl: string;
  private readonly retries: number;
  private readonly retryDelayMs: number;

  constructor(options: PubMedClientOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.NCBI_API_KEY ?? undefined;
    this.maxResults = options.maxResults ?? 8;
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE;
    this.retries = options.retries ?? 3;
    this.retryDelayMs = options.retryDelayMs ?? 1000;
  }

  private buildUrl(endpoint: string, params: Record<string, string>): string {
    const search = new URLSearchParams({ ...params, tool: TOOL_NAME });
    if (this.apiKey) search.set("api_key", this.apiKey);
    return `${this.baseUrl}/${endpoint}?${search.toString()}`;
  }

  /** Geçici hatalarda artan beklemeyle yeniden dener; kalıcı hatalarda (400, 404) hemen vazgeçer */
  private async get(url: string): Promise<string> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.getOnce(url);
      } catch (err: any) {
        if (!(err instanceof PubMedError) || !isTransient(err) || attempt >= this.retries) throw err;
        const wait = (err.retryAfterMs ?? this.retryDelayMs * 2 ** attempt);
        console.warn(`⚠️  ${err.message}; ${Math.round(wait / 100) / 10} sn sonra yeniden denenecek (${attempt + 1}/${this.retries}).`);
        await sleep(wait);
      }
    }
  }

  private async getOnce(url: string): Promise<string> {
    const gap = this.apiKey ? 110 : 350;
    const since = Date.now() - lastRequestAt;
    if (this.retryDelayMs > 0 && since < gap) await sleep(gap - since);
    lastRequestAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(url, { signal: controller.signal });
      if (!res.ok) {
        const e = new PubMedError(`PubMed HTTP ${res.status}`, res.status);
        const ra = Number(res.headers?.get?.("retry-after"));
        if (ra > 0) e.retryAfterMs = Math.min(ra * 1000, 10000);
        throw e;
      }
      return await res.text();
    } catch (err: any) {
      if (err instanceof PubMedError) throw err;
      throw new PubMedError(err?.name === "AbortError" ? "PubMed zaman aşımı" : `PubMed bağlantı hatası: ${err?.message ?? err}`);
    } finally {
      clearTimeout(timer);
    }
  }

  async search(query: string): Promise<PubMedSearchResult> {
    const trimmed = query.trim();
    if (!trimmed) throw new PubMedError("Boş PubMed sorgusu");

    const searchText = await this.get(
      this.buildUrl("esearch.fcgi", {
        db: "pubmed",
        term: trimmed,
        retmax: String(this.maxResults),
        sort: "relevance",
        retmode: "json",
      })
    );

    let parsed: any;
    try {
      parsed = JSON.parse(searchText);
    } catch {
      throw new PubMedError("PubMed esearch yanıtı çözümlenemedi");
    }
    const ids: string[] = parsed?.esearchresult?.idlist ?? [];
    const total = Number(parsed?.esearchresult?.count ?? ids.length) || 0;

    if (ids.length === 0) return { query: trimmed, total_count: total, articles: [] };

    const fetchXml = await this.get(
      this.buildUrl("efetch.fcgi", { db: "pubmed", id: ids.join(","), retmode: "xml" })
    );
    const articles = parsePubMedXml(fetchXml);
    // esearch sıralamasını (alaka düzeyi) koru
    const order = new Map(ids.map((id, i) => [id, i]));
    articles.sort((a, b) => (order.get(a.pmid) ?? 0) - (order.get(b.pmid) ?? 0));

    return { query: trimmed, total_count: total, articles };
  }
}
