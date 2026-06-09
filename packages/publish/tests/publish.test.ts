import { matchJournals } from "../src/journal-matcher";
import { assembleManuscript, validateImradStructure } from "../src/manuscript-assembler";
import { populateImrad } from "../src/imrad-populator";
import * as fs from "fs";
import * as path from "path";

const mockManuscript = `## Introduction\nGiriş metni.\n\n## Methods\nÖrneklem: {{sample_size}} katılımcı.\n\n## Results\nBulgular: {{primary_finding}}\n\n## Discussion\nTartışma metni.`;

describe("journal-matcher", () => {
  it("implant için doğru dergileri önerir", () => {
    const journals = matchJournals(["implant"]);
    expect(journals.length).toBeGreaterThan(0);
    expect(journals[0].quartile).toBe("Q1");
  });
});

describe("manuscript-assembler", () => {
  const tmpPath = path.join(__dirname, "tmp-manuscript.md");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("manuscript.md oluşturur", () => {
    assembleManuscript(mockManuscript, tmpPath);
    expect(fs.existsSync(tmpPath)).toBe(true);
  });

  it("IMRAD yapısını doğrular", () => {
    expect(validateImradStructure(mockManuscript)).toBe(true);
  });

  it("eksik bölümde false döner", () => {
    expect(validateImradStructure("## Introduction\n## Methods")).toBe(false);
  });
});

describe("imrad-populator", () => {
  it("template değerlerini doldurur", () => {
    const result = populateImrad(mockManuscript, { sampleSize: 187, primaryFinding: "OR: 2.8" });
    expect(result).toContain("187");
    expect(result).toContain("OR: 2.8");
  });
});

describe("citation-auditor", () => {
  it("eksik atıf ve LaTeX matematik hatalarını bulur", async () => {
    const { CitationAuditor, auditManuscript } = await import("../src");
    const auditor = new CitationAuditor();
    
    // Sorunlu metin testi
    const faultyText = `## Introduction\nBu bir iddiadır [?]. Bazı formüller $x + y = z ve kapatılmamış.`;
    const auditRes = auditor.audit(faultyText);
    expect(auditRes.citationIssues.length).toBe(1);
    expect(auditRes.citationIssues[0].type).toBe("missing_citation");
    expect(auditRes.latexMathIssues.length).toBe(1);
    expect(auditRes.latexMathIssues[0]).toContain("Kapatılmamış LaTeX inline matematik çevreleyicisi");

    // auditManuscript helper fonksiyonu testi
    const helperRes = auditManuscript(faultyText);
    expect(helperRes.citationIssues.length).toBe(1);
  });

  it("sorunsuz metinde hata bulmaz", async () => {
    const { CitationAuditor } = await import("../src");
    const auditor = new CitationAuditor();
    const cleanText = `## Introduction\nBu düzgün bir formüldür $x + y = z$.`;
    const auditRes = auditor.audit(cleanText);
    expect(auditRes.citationIssues.length).toBe(0);
    expect(auditRes.latexMathIssues.length).toBe(0);
  });
});