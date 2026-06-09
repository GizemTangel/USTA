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
}
