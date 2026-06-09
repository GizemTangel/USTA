export interface OutlineSection {
  title: string;
  subsections: string[];
  suggestedWordCount: number;
}

export class OutlineBuilder {
  generate(studyDesign: string): OutlineSection[] {
    const isInterventional = studyDesign === "randomize_kontrollu" || studyDesign === "kohort";
    
    return [
      {
        title: "Introduction",
        subsections: [
          "Arka Plan ve Kuramsal Temel",
          "Araştırma Boşluğu (Research Gap)",
          "Çalışmanın Amacı ve Hipotezler"
        ],
        suggestedWordCount: 500
      },
      {
        title: "Methods",
        subsections: [
          `Araştırma Deseni (${studyDesign})`,
          "Katılımcılar / Örneklem Seçimi",
          "Veri Toplama Araçları ve Ölçekler",
          isInterventional ? "Müdahale Protokolü (Intervention)" : "Veri Toplama Süreci",
          "İstatistiksel Analiz Planı"
        ],
        suggestedWordCount: 800
      },
      {
        title: "Results",
        subsections: [
          "Tanımlayıcı İstatistikler",
          "Birincil Bulgular (Hypothesis Testing)",
          "İkincil / Ek Analizler"
        ],
        suggestedWordCount: 600
      },
      {
        title: "Discussion",
        subsections: [
          "Bulguların Kuram ve Literatürle Karşılaştırılması",
          "Çalışmanın Güçlü Yönleri ve Limitasyonları",
          "Gelecek Çalışmalar ve Klinik/Akademik Çıkarımlar"
        ],
        suggestedWordCount: 800
      }
    ];
  }
}
