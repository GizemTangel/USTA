import { selectStatTest } from "../src/stat-selector";
import { interpretResult } from "../src/result-interpreter";
import { assembleAnalysisReport } from "../src/report-assembler";
import { diagnoseData } from "../src/data-diagnose";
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