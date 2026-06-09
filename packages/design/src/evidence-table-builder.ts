export interface EvidenceRow {
  study: string;
  sampleSize: number;
  design: string;
  independentVariables: string[];
  dependentVariable: string;
  finding: string;
}

export class EvidenceTableBuilder {
  build(keywords: string[]): EvidenceRow[] {
    const primaryKeyword = keywords[0] || "Çalışma Konusu";
    const secondaryKeyword = keywords[1] || "Bağlam";

    return [
      {
        study: "Doe et al. (2023)",
        sampleSize: 120,
        design: "kesitsel",
        independentVariables: [primaryKeyword],
        dependentVariable: "Klinik Başarı Oranı",
        finding: "Bağımsız değişken ile başarı oranları arasında pozitif yönlü anlamlı bir ilişki saptanmıştır."
      },
      {
        study: "Smith & Jones (2022)",
        sampleSize: 85,
        design: "retrospektif",
        independentVariables: [primaryKeyword, secondaryKeyword],
        dependentVariable: "Hasta Memnuniyeti",
        finding: "Çift yönlü analizlerde memnuniyet seviyelerinin kontrol grubuna göre anlamlı derecede yüksek olduğu bildirilmiştir."
      }
    ];
  }
}
