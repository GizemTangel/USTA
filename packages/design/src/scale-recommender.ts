export interface Scale {
  name: string;
  items: number;
  domain: string;
}

export class ScaleModuleHook {
  recommend(keywords: string[]): Scale[] {
    // Scale Module entegrasyonu buraya gelecek
    const scales: Scale[] = [];
    if (keywords.some(k => k.toLowerCase().includes("implant") || k.toLowerCase().includes("oral"))) {
      scales.push({ name: "OHIP-14", items: 14, domain: "oral health" });
    }
    if (keywords.some(k => k.toLowerCase().includes("anksiyete") || k.toLowerCase().includes("anxiety"))) {
      scales.push({ name: "GAD-7", items: 7, domain: "anxiety" });
    }
    if (scales.length === 0) {
      scales.push({ name: "SF-36", items: 36, domain: "general health" });
    }
    return scales;
  }
}