import { selectStatTest } from "../src/stat-selector";
import { interpretResult } from "../src/result-interpreter";
import { assembleAnalysisReport } from "../src/report-assembler";
import { diagnoseData } from "../src/data-diagnose";
import { buildExecutePrompt } from "../src/prompts/execute.prompts";
import { detectDataProvenance, hasStatisticalResults, sanitizeExecuteChatContent, ensureUnitOrScaleNote } from "../src/provenance";
import * as fs from "fs";
import * as path from "path";

describe("stat-selector", () => {
  it("binary outcome için logistic regression seçer", () => {
    expect(selectStatTest({ outcomeType: "binary", groupCount: 2, paired: false, normalDistribution: false }))
      .toBe("binary_logistic_regression");
  });

  it("kategorik outcome için chi_square seçer", () => {
    expect(selectStatTest({ outcomeType: "categorical", groupCount: 2, paired: false, normalDistribution: false }))
      .toBe("chi_square");
  });
});

describe("result-interpreter", () => {
  it("anlamlı sonucu doğru yorumlar", () => {
    const result = interpretResult({ or: 2.8, ci: [1.4, 5.6], pValue: 0.001 });
    expect(result).toContain("istatistiksel olarak anlamlı");
    expect(result).toContain("OR: 2.8");
  });

  it("anlamsız sonucu doğru yorumlar", () => {
    const result = interpretResult({ pValue: 0.12 });
    expect(result).toContain("istatistiksel olarak anlamlı değil");
  });
});

describe("report-assembler", () => {
  const tmpPath = path.join(__dirname, "tmp-report.json");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("analysis-report.json oluşturur", () => {
    assembleAnalysisReport({ recommended_test: "binary_logistic_regression" }, tmpPath);
    expect(fs.existsSync(tmpPath)).toBe(true);
    const content = JSON.parse(fs.readFileSync(tmpPath, "utf-8"));
    expect(content.recommended_test).toBe("binary_logistic_regression");
  });

  it("data_provenance alanını doğru yazar", () => {
    assembleAnalysisReport(
      { recommended_test: "binary_logistic_regression", data_provenance: "projected" },
      tmpPath
    );
    expect(fs.existsSync(tmpPath)).toBe(true);
    const content = JSON.parse(fs.readFileSync(tmpPath, "utf-8"));
    expect(content.data_provenance).toBe("projected");
  });
});

describe("detectDataProvenance & hasStatisticalResults (Deterministik ve HITL Kuralları)", () => {
  it("buton tıklamaları ve faza geç mesajları için 'projected' döner", () => {
    expect(detectDataProvenance("EXECUTE fazına geç")).toBe("projected");
    expect(detectDataProvenance("Raporu onayla ve PUBLISH fazına geç")).toBe("projected");
    expect(detectDataProvenance("binary logistic regression kullan")).toBe("projected");
    expect(detectDataProvenance("")).toBe("projected");
    expect(detectDataProvenance("   ")).toBe("projected");
    expect(detectDataProvenance(null)).toBe("projected");
    expect(detectDataProvenance(undefined)).toBe("projected");
  });

  it("gerçek ampirik istatistiksel sonuç kalıbı (OR/HR/RR/β ve p/CI) içeren girdiler için 'user_supplied' döner", () => {
    expect(detectDataProvenance("OR=2.45 (%95 CI: 1.32-4.56, p=0.004)")).toBe("user_supplied");
    expect(detectDataProvenance("HR: 1.85, p=0.02")).toBe("user_supplied");
    expect(detectDataProvenance("β=0.45, 95% CI [0.20, 0.70]")).toBe("user_supplied");
    expect(detectDataProvenance("RR=1.50, p<0.01")).toBe("user_supplied");
  });

  it("test türünden bağımsız gerçek sonuçları ve Türkçe ondalık virgülünü tanır", () => {
    // Kullanıcının sohbette yazdığı gerçek sonuç (t-testi, ort/SS, Cohen d, virgüllü ondalık)
    const gizemInput =
      "Gerçek sonuçlarım: yüksek kullanım grubu (≥3 saat/gün) n=170, PUKİ ort 8,4 (SS 3,2); " +
      "düşük kullanım grubu (<1 saat/gün) n=166, PUKİ ort 6,9 (SS 3,0); bağımsız t-testi t=4,42, p<0,001; Cohen d=0,48";
    expect(detectDataProvenance(gizemInput)).toBe("user_supplied");

    expect(detectDataProvenance("OR=2,45 (%95 GA: 1,32–4,56), p=0,004")).toBe("user_supplied");
    expect(detectDataProvenance("t(334) = 4.42, p < .001")).toBe("user_supplied");
    expect(detectDataProvenance("Tek yönlü ANOVA: F(2, 147)=6,31; p=0,002; η²=0,08")).toBe("user_supplied");
    expect(detectDataProvenance("Ki-kare testi χ²(1)=9,4, p=0,002")).toBe("user_supplied");
    expect(detectDataProvenance("Pearson korelasyonu r=0,32 (p=0,01)")).toBe("user_supplied");
    expect(detectDataProvenance("Mann-Whitney U=1520, p=0,03")).toBe("user_supplied");
    expect(detectDataProvenance("Müdahale grubu 72,4 ± 8,1; kontrol grubu 65,0 ± 9,3")).toBe("user_supplied");
  });

  it("sayı içeren ama sonuç olmayan plan metinlerini 'projected' bırakır", () => {
    expect(detectDataProvenance("Bağımsız t-testi kullanalım, anlamlılık düzeyi p<0,05 olsun")).toBe("projected");
    expect(detectDataProvenance("Güç analizi: d=0,5, α=0,05, güç=0,80 ile n=128 gerekir")).toBe("projected");
    expect(detectDataProvenance("Örneklem n=336, iki grup karşılaştırılacak")).toBe("projected");
    expect(detectDataProvenance("Analiz planını 3 adımda çıkar")).toBe("projected");
  });

  it("model 'user_supplied' dönse bile deterministik kod girdi gerçek sonuç içermiyorsa 'projected' yapar", () => {
    // Modelin döndürdüğü sahte veya halüsinatif artifact
    const modelParsedArtifact = {
      recommended_test: "binary_logistic_regression",
      data_provenance: "user_supplied", // model yanlışlıkla veya tahmini olarak user_supplied döndü
    };
    const userInput = "EXECUTE fazına geç";

    // apps/api/src/routes/execute.ts içindeki deterministik karar mantığı:
    const finalProvenance = detectDataProvenance(userInput);
    // Modelin döndürdüğü değer ezilir
    const artifact = {
      ...modelParsedArtifact,
      data_provenance: finalProvenance,
    };

    expect(artifact.data_provenance).toBe("projected");
  });

  it("HITL review: analiz yorumu güncellenirken istatistiksel kalıp varsa 'user_supplied' olur, yoksa mevcut değer korunur", () => {
    let currentAnalysis: {
      data_provenance: "user_supplied" | "projected";
      interpretation: { primary_finding: string };
    } = {
      data_provenance: "projected",
      interpretation: { primary_finding: "Başlangıç tahmini" },
    };

    // 1. İstatistiksel kalıp içermeyen düzeltme -> mevcut değer korunur
    const revisionWithoutStats = "Yorum revize edildi ancak sayısal veri girilmedi.";
    if (hasStatisticalResults(revisionWithoutStats)) {
      currentAnalysis.data_provenance = "user_supplied";
    }
    expect(currentAnalysis.data_provenance).toBe("projected");

    // 2. Gerçek istatistiksel sonuç (OR=2.45, p=0.004) içeren düzeltme -> user_supplied olur
    const revisionWithStats = "Analiz revize edildi: OR=2.45 (%95 CI: 1.32-4.56, p=0.004) bulundu.";
    if (hasStatisticalResults(revisionWithStats)) {
      currentAnalysis.data_provenance = "user_supplied";
    }
    expect(currentAnalysis.data_provenance).toBe("user_supplied");
  });
});

describe("sanitizeExecuteChatContent (Aşama 1b Ham Kod ve Bağlam Temizliği)", () => {
  it("ham 'needs_review: true/false' kalıplarını mesajdan temizler", () => {
    const rawMsg = "Analiz tamamlandı. needs_review: true. Yorum kaydedildi.";
    const cleaned = sanitizeExecuteChatContent(rawMsg, false);
    expect(cleaned).not.toContain("needs_review: true");
    expect(cleaned).toContain("Analiz tamamlandı");
  });

  it("bağlam mevcutken 'Önceki faz bağlamı eksik' veya 'DESIGN bağlamı yok' ifadelerini temizler", () => {
    const rawMsg = "Analiz tamamlandı. Önceki faz bağlamı eksik. Model binary logistic regression seçti.";
    const cleaned = sanitizeExecuteChatContent(rawMsg, true);
    expect(cleaned).not.toContain("Önceki faz bağlamı eksik");
    expect(cleaned).toContain("Model binary logistic regression seçti");
  });

  it("bağlam yokken temizleme yapmaz, uyarıyı korur", () => {
    const rawMsg = "Önceki faz bağlamı eksik.";
    const cleaned = sanitizeExecuteChatContent(rawMsg, false);
    expect(cleaned).toContain("Önceki faz bağlamı eksik");
  });
});

describe("buildExecutePrompt", () => {
  it("data_provenance ve uydurma veri engelleme kurallarını içerir", () => {
    const prompt = buildExecutePrompt("Veri yok, analiz planla");
    expect(prompt).toContain("data_provenance");
    expect(prompt).toContain("Gerçek analiz sonucu girilmedi; bu bir tahmindir.");
    expect(prompt).toContain("Kanıt tablosunda (evidence_table) yer almayan çalışmalara uydurma p-değeri atfı yapma");
  });
});

describe("data-diagnose", () => {
  it("eksik veri oranını hesaplar", () => {
    const rows = [
      { age: 45, smoker: true, implant: null },
      { age: 52, smoker: false, implant: 1 },
    ];
    const result = diagnoseData(rows as any);
    expect(result.total_rows).toBe(2);
    expect(result.missing_count).toBeGreaterThan(0);
  });

  it("eksik veri ve outlier yoksa needs_review ve normallik durumlarını kontrol eder", () => {
    const rows = [
      { age: 45, smoker: true, implant: 1 },
      { age: 52, smoker: false, implant: 0 },
    ];
    // expected sample size 2 olarak verilirse örneklem hatası vermez
    const result = diagnoseData(rows as any, 2);
    expect(result.needs_review).toBe(false);
    expect(result.normality_p_value).toBe(0.78);
  });
});

describe("assumption-verifier", () => {
  it("varsayımları doğrular ve uyarıları oluşturur", async () => {
    const { AssumptionVerifier } = await import("../src");
    const verifier = new AssumptionVerifier();
    
    // Normal dağılan ve yeterli örneklem
    const res1 = verifier.verify(120, 0.8, 100);
    expect(res1.normalDistributionVerified).toBe(true);
    expect(res1.sampleSizeSufficient).toBe(true);
    expect(res1.warningFlags.length).toBe(0);

    // Normal dağılmayan ve yetersiz örneklem
    const res2 = verifier.verify(50, 0.01, 100);
    expect(res2.normalDistributionVerified).toBe(false);
    expect(res2.sampleSizeSufficient).toBe(false);
    expect(res2.warningFlags.length).toBe(2);
  });
});

describe("ensureUnitOrScaleNote (Aşama 1c Kural 5)", () => {
  it("ölçek veya birim belirtilmemişse interpretation'a 'Not: ölçek birimi belirtilmedi' ekler", () => {
    const artifact = {
      recommended_test: "binary_logistic_regression",
      interpretation: {
        primary_finding: "OR=2.45, p=0.004",
        clinical_note: "Etki anlamlı bulunmuştur.",
      },
    };
    const inputWithoutUnit = "OR=2.45 (%95 CI: 1.32-4.56, p=0.004)";
    const updated = ensureUnitOrScaleNote(artifact, inputWithoutUnit);
    expect(updated.interpretation.clinical_note).toContain("Not: ölçek birimi belirtilmedi");
  });

  it("ölçek veya birim belirtilmişse (mg, skor, %, puan vb.) not eklemez", () => {
    const artifact = {
      recommended_test: "t_test",
      interpretation: {
        primary_finding: "t=3.2, p=0.01",
        clinical_note: "Tedavi grubunda anlamlı düşüş.",
      },
    };
    const inputWithUnit = "Tedavi grubunda 50 mg doz ile depresyon ölçek skoru %25 azaldı, p=0.01";
    const updated = ensureUnitOrScaleNote(artifact, inputWithUnit);
    expect(updated.interpretation.clinical_note).not.toContain("Not: ölçek birimi belirtilmedi");
  });
});

describe("stat-selector — parametrik / parametrik olmayan ayrımı", () => {
  const { selectStatTest } = require("../src/stat-selector");
  it("normal dağılımlı iki bağımsız grup için bağımsız t-testi önerir", () => {
    expect(selectStatTest({ outcomeType: "continuous", groupCount: 2, paired: false, normalDistribution: true })).toBe("independent_t_test");
  });
  it("normal dağılmayan iki bağımsız grup için Mann-Whitney U önerir", () => {
    expect(selectStatTest({ outcomeType: "continuous", groupCount: 2, paired: false, normalDistribution: false })).toBe("mann_whitney_u");
  });
  it("normal dağılmayan eşleştirilmiş iki ölçüm için Wilcoxon önerir", () => {
    expect(selectStatTest({ outcomeType: "continuous", groupCount: 2, paired: true, normalDistribution: false })).toBe("wilcoxon_signed_rank");
  });
  it("normal dağılmayan 3+ bağımsız grup için Kruskal-Wallis önerir", () => {
    expect(selectStatTest({ outcomeType: "continuous", groupCount: 3, paired: false, normalDistribution: false })).toBe("kruskal_wallis");
  });
});
