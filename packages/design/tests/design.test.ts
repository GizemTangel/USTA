import { calculateSampleSize } from "../src/power-analysis";
import { ScaleModuleHook } from "../src/scale-recommender";
import { assembleDesignJson } from "../src/design-assembler";
import { SurveyBuilder } from "../src/survey-builder";
import * as fs from "fs";
import * as path from "path";

describe("power-analysis", () => {
  it("örneklem büyüklüğü hesaplar", () => {
    const n = calculateSampleSize({ effectSize: 0.3, alpha: 0.05, power: 0.80 });
    expect(n).toBeGreaterThan(0);
  });
});

describe("scale-recommender", () => {
  it("implant için OHIP-14 önerir", () => {
    const hook = new ScaleModuleHook();
    const scales = hook.recommend(["implant", "oral"]);
    expect(scales[0].name).toBe("OHIP-14");
  });
});

describe("design-assembler", () => {
  const tmpPath = path.join(__dirname, "tmp-design.json");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("design.json oluşturur", () => {
    assembleDesignJson({ sample_size: 187 }, tmpPath);
    expect(fs.existsSync(tmpPath)).toBe(true);
    const content = JSON.parse(fs.readFileSync(tmpPath, "utf-8"));
    expect(content.sample_size).toBe(187);
  });
});
describe("survey-builder", () => {
  it("anket formu oluşturur", () => {
    const builder = new SurveyBuilder();
    const survey = builder.build("OHIP-14", ["diyabet", "sigara"]);
    expect(survey.title).toContain("OHIP-14");
    expect(survey.fields.length).toBeGreaterThan(0);
  });

  it("değişkenleri field olarak ekler", () => {
    const builder = new SurveyBuilder();
    const survey = builder.build("OHIP-14", ["diyabet", "sigara"]);
    const varFields = survey.fields.filter(f => f.id.startsWith("var_"));
    expect(varFields.length).toBe(2);
  });
});

describe("evidence-table-builder & outline-builder", () => {
  it("EvidenceTableBuilder doğru veriler döner", async () => {
    const { EvidenceTableBuilder } = await import("../src");
    const builder = new EvidenceTableBuilder();
    const rows = builder.build(["implant", "diyabet"]);
    expect(rows.length).toBe(2);
    expect(rows[0].study).toBe("Doe et al. (2023)");
  });

  it("OutlineBuilder doğru bölümler döner", async () => {
    const { OutlineBuilder } = await import("../src");
    const builder = new OutlineBuilder();
    const outline = builder.generate("kesitsel");
    expect(outline.length).toBe(4);
    expect(outline[0].title).toBe("Introduction");
  });
});
describe("power-analysis — normal yaklaşım", () => {
  const { powerAnalysis, inverseNormalCdf } = require("../src/power-analysis");
  it("z değerlerini doğru hesaplar", () => {
    expect(inverseNormalCdf(0.975)).toBeCloseTo(1.96, 2);
    expect(inverseNormalCdf(0.8)).toBeCloseTo(0.8416, 3);
    expect(inverseNormalCdf(0.9)).toBeCloseTo(1.2816, 3);
  });
  it("d=0.5, α=0.05, güç=0.80 için iki grupta grup başına 63 kişi hesaplar", () => {
    const r = powerAnalysis({ effectSize: 0.5, alpha: 0.05, power: 0.8 });
    expect(r.perGroup).toBe(63);
    expect(r.total).toBe(126);
  });
  it("kayıp oranını hesaba katar", () => {
    const r = powerAnalysis({ effectSize: 0.5, alpha: 0.05, power: 0.8, dropoutRate: 0.1 });
    expect(r.perGroup).toBe(70);
  });
  it("standart dışı alfa/güç değerlerini de destekler", () => {
    const r = powerAnalysis({ effectSize: 0.5, alpha: 0.01, power: 0.95, groups: 1 });
    expect(r.total).toBeGreaterThan(60);
  });
});

describe("sonuç türüne uygun güç analizi", () => {
  const { recommendPowerAnalysis, powerAnalysisCount } = require("../src/power-analysis");
  it("sayım sonucu için IRR tabanlı (negatif binom) hesap kullanır", () => {
    const r = recommendPowerAnalysis("count");
    expect(r.method).toBe("negative_binomial_rates");
    expect(r.note).not.toMatch(/Cohen/);
    expect(r.total).toBe(r.per_group * 2);
    // Aşırı yayılım arttıkça gereken örneklem artar
    const low = powerAnalysisCount({ controlMean: 1.5, rateRatio: 0.75, dispersion: 0, alpha: 0.05, power: 0.8 });
    const high = powerAnalysisCount({ controlMean: 1.5, rateRatio: 0.75, dispersion: 1, alpha: 0.05, power: 0.8 });
    expect(high.perGroup).toBeGreaterThan(low.perGroup);
  });
  it("sürekli sonuçta Cohen d, ikili sonuçta oran karşılaştırması kullanır", () => {
    expect(recommendPowerAnalysis("continuous").total).toBe(140);
    // Model gerekçeli kayıp oranı verirse o kullanılır; aralık dışıysa %10'a dönülür
    const d20 = recommendPowerAnalysis("continuous", 2, { assumptions: { mean_difference: 1.14, sd: 2.5 }, basis: "Tottoli 2024.", dropout_rate: 0.2 });
    expect(d20.dropout_rate).toBe(0.2);
    expect(d20.note).not.toContain("..");
    expect(recommendPowerAnalysis("continuous", 2, { dropout_rate: 0.9 }).dropout_rate).toBe(0.1);
    expect(recommendPowerAnalysis("binary").method).toBe("two_proportions");
  });
});

describe("çok kollu tasarım güç analizi", () => {
  const { recommendPowerAnalysis } = require("../src/power-analysis");
  it("üç kolda α Bonferroni ile bölünür ve toplam kol sayısıyla çarpılır", () => {
    const two = recommendPowerAnalysis("continuous", 2);
    const three = recommendPowerAnalysis("continuous", 3);
    expect(three.groups).toBe(3);
    expect(three.alpha_per_comparison).toBeCloseTo(0.025);
    expect(three.per_group).toBeGreaterThan(two.per_group);
    expect(three.total).toBe(three.per_group * 3);
    expect(three.method_label).not.toMatch(/_/);
  });
});

describe("güç analizi: modelin verdiği varsayımlar", () => {
  const { recommendPowerAnalysis, normalizeOutcomeType } = require("../src/power-analysis");
  it("geçerli ortalama fark ve SS ile hesaplar, dayanağı not eder", () => {
    const r = recommendPowerAnalysis("continuous", 2, { assumptions: { mean_difference: 5, sd: 10 }, basis: "Yazar ve ark. (2025)" });
    expect(r.assumption_source).toBe("model");
    expect(r.assumptions.cohen_d).toBe(0.5);
    expect(r.total).toBe(140);
    expect(r.note).toContain("Yazar ve ark. (2025)");
  });
  it("makul olmayan varsayımları reddedip varsayılana döner", () => {
    const r = recommendPowerAnalysis("binary", 2, { assumptions: { p_control: 0.4, p_intervention: 0.4 } });
    expect(r.assumption_source).toBe("default");
    expect(r.note).toContain("genel varsayılan");
    expect(recommendPowerAnalysis("binary", 2, { assumptions: { p_control: 40, p_intervention: 25 } }).assumptions.p_control).toBe(0.4);
  });
  it("sonuç türü adlarını normalize eder", () => {
    expect(normalizeOutcomeType("sürekli")).toBe("continuous");
    expect(normalizeOutcomeType("binary")).toBe("binary");
    expect(normalizeOutcomeType("xyz")).toBeNull();
  });
});

import { normalizeProtocol } from "../src/protocol";

describe("normalizeProtocol (desenden bağımsız tutarlılık)", () => {
  it("gözlemsel desende randomizasyon/körleme/müdahale alanlarını kaldırır", () => {
    const p = normalizeProtocol(
      { secondary_outcomes: ["Uyku süresi — uyku günlüğü"], randomization: { method: "blok" }, blinding: "çift kör", intervention: { content: "x" } },
      "kesitsel"
    )!;
    expect(p.randomization).toBeNull();
    expect(p.blinding).toBeNull();
    expect(p.intervention).toBeNull();
    expect(p.timepoints).toEqual(["Tek ölçüm (veri toplama anı)"]);
    expect(p.secondary_outcomes).toEqual(["Uyku süresi — uyku günlüğü"]);
  });

  it("RKÇ'de eksik alanları [Öneri] ile tamamlar, verilenleri korur", () => {
    const p = normalizeProtocol(
      { randomization: { method: "Bilgisayarla blok randomizasyon" }, intervention: { content: "Haftada 3 kısa mesaj", dose: "12 hafta" }, timepoints: ["T0", "12. hafta (T1)"] },
      "randomize_kontrollu"
    )!;
    expect(p.randomization!.method).toBe("Bilgisayarla blok randomizasyon");
    expect(p.randomization!.allocation_concealment).toMatch(/^\[Öneri:/);
    expect(p.intervention!.content).toBe("Haftada 3 kısa mesaj");
    expect(p.intervention!.provider).toMatch(/^\[Öneri:/);
    expect(p.blinding).toMatch(/^\[Öneri:/);
    expect(p.control).toMatch(/^\[Öneri:/);
    expect(p.timepoints).toEqual(["T0", "12. hafta (T1)"]);
  });

  it("geçersiz girdide null döner", () => {
    expect(normalizeProtocol(null, "kesitsel")).toBeNull();
  });
});

describe("syncSampleSizeText", () => {
  const { syncSampleSizeText } = require("../src/sample-size-sync");
  it("özetteki tahmini toplamı hesaplanan değerle eşitler", () => {
    const t = "%80 güç ve olası kayıplar dikkate alındığında toplam yaklaşık 310 katılımcı gereklidir. Grup başına 155 katılımcı alınacaktır.";
    const out = syncSampleSizeText(t, 304, 152);
    expect(out).toContain("toplam 304 katılımcı");
    expect(out).toContain("Grup başına 152 katılımcı");
    expect(out).not.toContain("310");
  });
  it("literatüre ait sayılara dokunmaz", () => {
    const t = "Belete ve ark. (2023) meta-analizinde toplam 1121 katılımcı yer almıştır. Bu çalışmada toplam 300 hasta alınacaktır.";
    const out = syncSampleSizeText(t, 304, 152);
    expect(out).toContain("1121 katılımcı");
    expect(out).toContain("toplam 304 hasta");
  });
});
