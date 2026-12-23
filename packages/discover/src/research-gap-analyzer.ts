export interface GapAnalysisResult {
  gapScore: number; // 0 - 100
  justification: string;
  topicLockFeasibility: boolean;
  overlappingDomains: string[];
}

export class ResearchGapAnalyzer {
  analyze(keywords: string[], overlappingStudiesCount: number): GapAnalysisResult {
    // Aveksana tarzı araştırma boşluğu skoru formülasyonu
    const baseScore = 100 - (overlappingStudiesCount * 8);
    const gapScore = Math.max(10, Math.min(100, baseScore));
    
    return {
      gapScore,
      justification: gapScore > 75 
        ? "Literatürde bu anahtar kelime kombinasyonunda az sayıda doğrudan çalışma bulundu, araştırma potansiyeli yüksek."
        : "Bu konuda yoğun literatür birikimi mevcut, araştırma sorusunun daha niş bir alana odaklanması önerilir.",
      topicLockFeasibility: gapScore > 60,
      overlappingDomains: keywords.slice(0, 3)
    };
  }

  /**
   * Gerçek PubMed kayıt sayısından boşluk skoru üretir (logaritmik ölçek):
   * 0 kayıt ≈ 95, 10 ≈ 79, 100 ≈ 65, 1.000 ≈ 50, 10.000+ ≈ 35 ve altı (alt sınır 10).
   */
  analyzeFromCount(totalCount: number): GapAnalysisResult {
    const count = Math.max(0, totalCount || 0);
    const gapScore = Math.round(Math.max(10, Math.min(95, 95 - 15 * Math.log10(count + 1))));
    let justification: string;
    if (count === 0) {
      justification = "PubMed'de bu sorguyla eşleşen kayıt bulunamadı; olası bir boşluk vardır ancak sorgu genişletilerek doğrulanmalıdır.";
    } else if (gapScore > 70) {
      justification = `PubMed'de bu sorguyla eşleşen az sayıda (${count}) kayıt bulundu; konu görece az çalışılmış görünmektedir.`;
    } else if (gapScore > 50) {
      justification = `PubMed'de bu sorguyla eşleşen ${count} kayıt bulundu; konu orta düzeyde çalışılmıştır, özgün katkı için soru daraltılmalıdır.`;
    } else {
      justification = `PubMed'de bu sorguyla eşleşen ${count} kayıt bulundu; yoğun çalışılmış bir alandır, araştırma sorusunun daha niş bir boyuta odaklanması önerilir.`;
    }
    return {
      gapScore,
      justification,
      topicLockFeasibility: gapScore > 60,
      overlappingDomains: [],
    };
  }
}
