import { formulateResearchQuestion } from "../src";
import { AIProvider, AIResponse } from "@nokta/orchestrator";
import { assembleIdeaMd } from "../src/idea-assembler";
import * as fs from "fs";
import * as path from "path";

const mockArtifact = `## Araştırma Sorusu\nTip 2 diyabetli sigara içen hastalarda dental implant başarı oranı anlamlı farklılık gösterir mi?\n\n## PICO\n- P: Tip 2 diyabetli hastalar\n- I: Sigara içme (kombine)\n- C: Sigara içmeyen diyabetliler\n- O: 12 aylık implant başarı oranı\n\n## Literatür Boşluğu\nSigara + diyabet kombine etkisi Türk popülasyonunda çalışılmamış.`;

const mockProvider: AIProvider = {
  name: "mock",
  async complete(): Promise<AIResponse> {
    return {
      content: JSON.stringify({
        content: "PICO analizi tamamlandı",
        choices: ["Araştırma sorusunu onayla", "PICO'yu düzenle"],
        artifact: mockArtifact,
      }),
    };
  },
};

const badProvider: AIProvider = {
  name: "bad-mock",
  async complete(): Promise<AIResponse> {
    return { content: "bu geçerli json değil" };
  },
};

describe("formulateResearchQuestion", () => {
  it("geçerli girdiyle artifact üretir", async () => {
    const result = await formulateResearchQuestion("diyabet, implant, sigara", mockProvider);
    expect(result.artifact).toContain("## Araştırma Sorusu");
    expect(result.artifact).toContain("## PICO");
    expect(result.artifact).toContain("## Literatür Boşluğu");
  });

  it("choices en az 2 eleman içerir", async () => {
    const result = await formulateResearchQuestion("diyabet, implant", mockProvider);
    expect(result.choices.length).toBeGreaterThanOrEqual(2);
  });

  it("geçersiz response ArtifactMissingError fırlatır", async () => {
    await expect(formulateResearchQuestion("test", badProvider)).rejects.toThrow("Artifact üretilmeden");
  });
});

describe("ResearchGapAnalyzer", () => {
  it("doğru gapScore ve topicLockFeasibility üretir", async () => {
    const { ResearchGapAnalyzer } = await import("../src");
    const ra = new ResearchGapAnalyzer();
    const res = ra.analyze(["implant", "diyabet"], 2);
    expect(res.gapScore).toBe(84);
    expect(res.topicLockFeasibility).toBe(true);
  });
});

describe("assembleIdeaMd", () => {
  const tmpPath = path.join(__dirname, "tmp-idea.md");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("idea.md dosyasını oluşturur", () => {
    assembleIdeaMd(mockArtifact, tmpPath);
    expect(fs.existsSync(tmpPath)).toBe(true);
    const content = fs.readFileSync(tmpPath, "utf-8");
    expect(content).toContain("## Araştırma Sorusu");
  });
});
describe("constrained conversation", () => {
  it("response'da açık uçlu soru bulunmaz", async () => {
    const result = await formulateResearchQuestion("diyabet, implant", mockProvider);
    const sentences = result.content.split(/[.!]/);
    const openEnded = sentences.filter(s => s.trim().endsWith("?"));
    expect(openEnded.length).toBe(0);
  });

  it("choices en az 2 seçenek içerir", async () => {
    const result = await formulateResearchQuestion("diyabet, implant", mockProvider);
    expect(result.choices.length).toBeGreaterThanOrEqual(2);
  });
});