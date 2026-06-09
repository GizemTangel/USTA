import { ResearchGapAnalyzer } from "./research-gap-analyzer";

export interface SeedPaper {
  title: string;
  doi?: string;
  authors?: string[];
  year?: number;
  citations?: number;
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
}

export interface LiteratureGapHook {
  findGap(keywords: string[]): Promise<LiteratureEvidence>;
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
          citations: 15
        },
        {
          title: `Systematic review of ${keywords[1] || "related factors"} in academic literature`,
          doi: "10.1001/abc456",
          authors: ["Jones B.", "Brown C."],
          year: 2022,
          citations: 42
        }
      ]
    };
  }
}