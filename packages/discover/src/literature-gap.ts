import { ResearchGapAnalyzer } from "./research-gap-analyzer";
import { PubMedClient, PubMedArticle } from "./pubmed-client";
import { rankByRelevance } from "./relevance";
import { buildEnglishQuery } from "@nokta/orchestrator";

export interface SeedPaper {
  title: string;
  doi?: string;
  authors?: string[];
  year?: number;
  citations?: number;
  pmid?: string;
  journal?: string;
  journal_abbrev?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  abstract?: string;
  publication_types?: string[];
  url?: string;
  /** "pubmed": gerçek kayıt; "mock": test/yedek verisi — kaynakçaya ASLA girmez */
  source?: "pubmed" | "mock";
  verified?: boolean;
}

export interface LiteratureEvidence {
  query: string;
  summary: string;
  gap: string;
  limitations: string[];
  suggested_variables: {
    population?: string;
    exposure_or_intervention?: string;
    comparison?: string;
    outcome?: string;
  };
  gap_score?: number;
  seed_papers?: SeedPaper[];
  /** Literatür kaynağı: gerçek PubMed taraması mı, mock/yedek veri mi */
  source?: "pubmed" | "mock";
  total_count?: number;
}

export interface LiteratureGapHook {
  /** true ise formulateResearchQuestion, modelden İngilizce bir PubMed sorgusu üretmesini ister */
  readonly wantsSearchQuery?: boolean;
  findGap(keywords: string[], searchQuery?: string, originalInput?: string): Promise<LiteratureEvidence>;
}

export class AcaVibeHook implements LiteratureGapHook {
  private gapAnalyzer = new ResearchGapAnalyzer();

  async findGap(keywords: string[]): Promise<LiteratureEvidence> {
    const query = keywords.join(", ");
    
    // Simüle edilmiş literatür örtüşmesi: anahtar kelimelerin sayısına göre değişen sahte bir değer
    const overlappingStudies = Math.max(1, 12 - keywords.length);
    const analysis = this.gapAnalyzer.analyze(keywords, overlappingStudies);

    return {
      query,
      summary:
        "Bu aşamada gerçek AcaVibe/PubMed entegrasyonu bağlı değildir. Bu nedenle sistem yalnızca kullanıcı girdisinden çıkarılan kavramsal bağlamı kullanabilir.",
      gap:
        "Gerçek literatür taraması yapılmadan spesifik literatür boşluğu iddiası kurulamaz. Bu nedenle literatür boşluğu temkinli ve doğrulanması gereken bir ön hipotez olarak yazılmalıdır.",
      limitations: [
        "Gerçek zamanlı PubMed/AcaVibe taraması henüz bağlı değil.",
        "Kaynak sayısı, tarih aralığı ve çalışma kalitesi doğrulanmadı.",
        "Spesifik 'literatürde yoktur' iddiası üretilmemeli.",
      ],
      suggested_variables: {},
      gap_score: analysis.gapScore,
      seed_papers: [
        {
          title: `Prior study on ${keywords[0] || "general topic"} and outcomes`,
          doi: "10.1000/xyz123",
          authors: ["Smith J.", "Doe A."],
          year: 2023,
          citations: 15,
          source: "mock",
          verified: false,
        },
        {
          title: `Systematic review of ${keywords[1] || "related factors"} in academic literature`,
          doi: "10.1001/abc456",
          authors: ["Jones B.", "Brown C."],
          year: 2022,
          citations: 42,
          source: "mock",
          verified: false,
        }
      ],
      source: "mock",
    };
  }
}

export function articleToSeedPaper(article: PubMedArticle): SeedPaper {
  return {
    title: article.title,
    authors: article.authors,
    year: article.year,
    doi: article.doi,
    pmid: article.pmid,
    journal: article.journal,
    journal_abbrev: article.journal_abbrev,
    volume: article.volume,
    issue: article.issue,
    pages: article.pages,
    abstract: article.abstract,
    publication_types: article.publication_types,
    url: article.url,
    source: "pubmed",
    verified: true,
  };
}

/** Özetleri prompt bağlamı için kısaltır (token tasarrufu) */
function truncate(text: string | undefined, max: number): string {
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

/**
 * Gerçek PubMed taraması yapan literatür kancası.
 * Ağ hatası, zaman aşımı veya rate-limit durumunda AcaVibeHook (mock) verisine geri döner;
 * bu durumda kaynaklar "doğrulanmamış" olarak işaretlenir ve kaynakçaya alınmaz.
 */
export class PubMedHook implements LiteratureGapHook {
  readonly wantsSearchQuery = true;
  private readonly gapAnalyzer = new ResearchGapAnalyzer();

  constructor(
    private readonly client: PubMedClient = new PubMedClient({ maxResults: 60 }),
    private readonly fallback: LiteratureGapHook = new AcaVibeHook(),
    // Protokol/makale için 15 civarı doğrulanmış kaynak hedeflenir; USTA_MAX_PAPERS ile değiştirilebilir
    private readonly maxPapers = Math.min(Math.max(Number(process.env.USTA_MAX_PAPERS) || 15, 3), 30)
  ) {}

  async findGap(keywords: string[], searchQuery?: string, originalInput?: string): Promise<LiteratureEvidence> {
    let query = (searchQuery && searchQuery.trim()) || keywords.join(" ");

    let result;
    let relevant: PubMedArticle[] = [];
    try {
      // Geniş aday havuzu çekilir, konuyla ilgisine göre süzülür
      result = await this.client.search(query);
      relevant = rankByRelevance(result.articles, query, this.maxPapers);

      // Model sorgusu konu dışı sonuç verdiyse kural tabanlı sorguyla bir kez daha dene
      const altQuery = originalInput ? buildEnglishQuery(originalInput) : "";
      if (relevant.length < 3 && relevant.length < result.articles.length && altQuery && altQuery !== query) {
        const alt = await this.client.search(altQuery);
        const altRelevant = rankByRelevance(alt.articles, altQuery, this.maxPapers);
        if (altRelevant.length > relevant.length) {
          result = alt;
          relevant = altRelevant;
          query = altQuery;
        }
      }
    } catch (err: any) {
      console.warn(`⚠️  PubMed taraması başarısız (${err?.message ?? err}); mock literatür verisine dönülüyor.`);
      return this.fallback.findGap(keywords);
    }
    const excluded = result.articles.length - relevant.length;
    result = { ...result, articles: relevant };

    const papers = result.articles.map(articleToSeedPaper);
    const analysis = this.gapAnalyzer.analyzeFromCount(result.total_count);

    if (papers.length === 0) {
      return {
        query,
        summary: `PubMed'de "${query}" sorgusu için kayıt bulunamadı. Sorgu çok dar olabilir.`,
        gap: "Bu sorgu için PubMed'de doğrudan kayıt bulunamadı; bu durum gerçek bir boşluk olabileceği gibi sorgunun dar kurulmasından da kaynaklanabilir. Boşluk iddiası temkinli yazılmalıdır.",
        limitations: [
          "PubMed taraması sonuç döndürmedi.",
          "Sorgu terimleri genişletilerek tarama tekrarlanmalıdır.",
        ],
        suggested_variables: {},
        gap_score: analysis.gapScore,
        seed_papers: [],
        source: "pubmed",
        total_count: result.total_count,
      };
    }

    const listing = papers
      .map(
        (p, i) =>
          `[${i + 1}] ${p.authors?.[0] ?? "Anonim"}${(p.authors?.length ?? 0) > 1 ? " ve ark." : ""} (${p.year ?? "t.y."}). ${p.title}. ${p.journal_abbrev ?? p.journal ?? ""}. Özet: ${truncate(p.abstract, 600) || "özet yok"}`
      )
      .join("\n");

    return {
      query,
      summary: `PubMed taraması (${new Date().toISOString().slice(0, 10)}): "${query}" sorgusu için toplam ${result.total_count} kayıt bulundu; ilk ${Math.min(result.total_count, 60)} aday içinden konuyla doğrudan ilgili ${papers.length} makale seçildi (${excluded} konu dışı kayıt elendi). Literatür boşluğu YALNIZCA bu makalelere dayanarak, [n] numaralarıyla atıf yapılarak yazılmalıdır.\n${listing}`,
      gap: analysis.justification,
      limitations: [
        `Yalnızca PubMed tarandı; ilk ${papers.length} makale incelendi.`,
        "Tarama sistematik derleme düzeyinde değildir; bulgular araştırmacı tarafından doğrulanmalıdır.",
      ],
      suggested_variables: {},
      gap_score: analysis.gapScore,
      seed_papers: papers,
      source: "pubmed",
      total_count: result.total_count,
    };
  }
}

/**
 * Ortam değişkenine göre literatür kancası seçer:
 * USTA_LITERATURE_SOURCE = "pubmed" (varsayılan) | "mock".
 * Testlerde (NODE_ENV=test) ağ çağrısı yapılmaması için varsayılan "mock"tur.
 */
export function createLiteratureHook(source = process.env.USTA_LITERATURE_SOURCE): LiteratureGapHook {
  const selected = (source || (process.env.NODE_ENV === "test" ? "mock" : "pubmed")).toLowerCase();
  return selected === "mock" ? new AcaVibeHook() : new PubMedHook();
}
