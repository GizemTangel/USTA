import { analyzeTopic, buildEnglishQuery } from "../src/providers/mock/topic-engine";
import { buildEvidenceTableFromPapers } from "../src/utils/evidence";
import { resolveClaudeModel, describeClaudeError, DEFAULT_CLAUDE_MODEL } from "../src/providers/claude.adapter";

describe("topic-engine", () => {
  const topic = "kış aylarında D vitamini takviyesinin yetişkinlerde üst solunum yolu enfeksiyonu sıklığı üzerindeki etkisi";

  it("müdahale konusunu PICO bileşenlerine ayırır", () => {
    const t = analyzeTopic(topic);
    expect(t.isInterventional).toBe(true);
    expect(t.intervention.toLowerCase()).toContain("d vitamini");
    expect(t.outcome.toLowerCase()).toContain("solunum");
    expect(t.researchQuestion).toMatch(/\?$/);
    expect(t.scales).not.toContain("OHIP-14");
  });

  it("İngilizce PubMed sorgusu üretir", () => {
    const q = buildEnglishQuery(topic);
    expect(q).toMatch(/vitamin D/i);
    expect(q).toMatch(/respiratory/i);
    expect(q).not.toMatch(/[çğışöü]/i);
  });
});

describe("evidence table", () => {
  it("yalnızca gerçek PubMed kayıtlarından satır üretir", () => {
    const rows = buildEvidenceTableFromPapers(
      [
        {
          pmid: "123",
          title: "Vitamin D supplementation to prevent acute respiratory infections: a randomized controlled trial",
          authors: ["Martineau AR"],
          year: 2017,
          journal: "BMJ",
          abstract: "We randomised 300 adults. Vitamin D reduced the risk of infection.",
          verified: true,
          source: "pubmed",
        } as any,
      ],
      { independent: ["vitamin D"], dependent: "infection" }
    );
    expect(rows.length).toBe(1);
    expect(rows[0].pmid).toBe("123");
    expect(buildEvidenceTableFromPapers([], {})).toEqual([]);
  });
});

describe("Claude model çözümleme", () => {
  const saved = process.env.ANTHROPIC_MODEL;
  afterEach(() => {
    if (saved === undefined) delete process.env.ANTHROPIC_MODEL;
    else process.env.ANTHROPIC_MODEL = saved;
  });

  it("Claude olmayan model adlarını yok sayar", () => {
    delete process.env.ANTHROPIC_MODEL;
    expect(resolveClaudeModel("llama3")).toBe(DEFAULT_CLAUDE_MODEL);
    expect(resolveClaudeModel("claude-haiku-5-5")).toBe("claude-haiku-5-5");
    process.env.ANTHROPIC_MODEL = "claude-sonnet-5-5";
    expect(resolveClaudeModel()).toBe("claude-sonnet-5-5");
  });

  it("API hata gövdesini okunur hale getirir", () => {
    const msg = describeClaudeError(404, JSON.stringify({ type: "error", error: { type: "not_found_error", message: "model: foo" } }));
    expect(msg).toContain("not_found_error");
    expect(msg).toContain("model: foo");
  });
});

describe("kanıt tablosu çalışma değişkenleri", () => {
  const { extractStudyVariables, inferStudyDesign } = require("../src/utils/evidence");
  it("değişkenleri makalenin kendi başlığından çıkarır", () => {
    const v = extractStudyVariables("Effect of High-Dose Vitamin D Supplementation on Upper Respiratory Tract Infection Symptom Severity in Healthy Adults");
    expect(v.independent[0]).toBe("High-Dose Vitamin D Supplementation");
    expect(v.dependent).toBe("Upper Respiratory Tract Infection Symptom Severity");
  });
  it("deseni önce yayın türünden belirler; derlemeyi kohort saymaz", () => {
    expect(inferStudyDesign({ title: "A Review of vitamin D in Mongolian adults", abstract: "prospective cohort data", publication_types: ["Review"] })).toBe("derleme");
    expect(inferStudyDesign({ title: "Vitamin D and respiratory infection", abstract: "Randomised controlled trials are warranted." })).toBe("belirtilmemiş");
  });
});

describe("sonuç türü ve kol sayısı", () => {
  const { detectOutcomeType, detectArmCount } = require("../src/providers/mock/topic-engine");
  it("ölçek puanı içeren sonucu sürekli sayar", () => {
    expect(detectOutcomeType("Problem davranışların sıklığı ve şiddeti [Öneri: ABC ölçeği puanı]")).toBe("continuous");
    expect(detectOutcomeType("Üst solunum yolu enfeksiyonu epizot sayısı")).toBe("count");
  });
  it("üç kollu tasarımı tanır", () => {
    expect(detectArmCount("iki karşılaştırma koşulunun ayrı kollar olarak ele alındığı üç kollu paralel tasarım")).toBe(3);
    expect(detectArmCount("paralel iki grup")).toBe(2);
  });
});

describe("konudan bağımsız sonuç türü ve kanıt değişkenleri", () => {
  const { detectOutcomeType } = require("../src/providers/mock/topic-engine");
  const { extractStudyVariables, buildEvidenceTableFromPapers } = require("../src/utils/evidence");
  it("ölçüm düzeyine göre karar verir; birincil sonuca odaklanır", () => {
    expect(detectOutcomeType("Kardiyovasküler sağlık göstergeleri: birincil sonuç sistolik ve diyastolik kan basıncı; ikincil sonuçlar lipid profili")).toBe("continuous");
    expect(detectOutcomeType("İmplant başarı oranı")).toBe("binary");
    expect(detectOutcomeType("Akademik başarı puanı")).toBe("continuous");
    expect(detectOutcomeType("Ağrı yoğunluğu")).toBe("continuous");
    expect(detectOutcomeType("Hastane başvuru sayısı")).toBe("count");
  });
  it("tanınmayan başlıklarda tahmin yapmaz", () => {
    expect(extractStudyVariables("Adherence to long-term telemonitoring-supported physical activity in patients with chronic heart failure")).toEqual({ independent: [], dependent: "" });
    expect(extractStudyVariables("Weight training and risk of all-cause mortality among older adults")).toEqual({ independent: ["Weight training"], dependent: "all-cause mortality" });
    expect(extractStudyVariables("Exercise-based cardiac rehabilitation for coronary heart disease").dependent).toBe("");
  });
  it("modelin özetten çıkardığı değişkenleri yalnızca gerçek PMID'ler için kullanır", () => {
    const papers = [{ title: "Some title", pmid: "123", authors: ["Kaya A"], year: 2024, source: "pubmed", doi: "10.1/x" }];
    const rows = buildEvidenceTableFromPapers(papers, {}, 6, [{ pmid: "123", independent: ["Aerobik egzersiz"], dependent: "Sistolik kan basıncı" }, { pmid: "999", independent: ["uydurma"], dependent: "x" }]);
    expect(rows).toHaveLength(1);
    expect(rows[0].independentVariables).toEqual(["Aerobik egzersiz"]);
    expect(rows[0].dependentVariable).toBe("Sistolik kan basıncı");
  });
});
