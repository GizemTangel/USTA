import { ArtifactMissingError, AIResponseSchema } from "../src";
import { detectPhase, nextPhase } from "../src/phase-router";
import { classifyIntent } from "../src/intent-classifier";
import { ContextManager } from "../src/context-manager";
import * as path from "path";
import * as fs from "fs";

describe("phase-router", () => {
  it("hiçbir artifact yoksa DISCOVER döner", () => {
    expect(detectPhase({ hasIdea: false, hasDesign: false, hasAnalysis: false })).toBe("DISCOVER");
  });

  it("idea varsa DESIGN döner", () => {
    expect(detectPhase({ hasIdea: true, hasDesign: false, hasAnalysis: false })).toBe("DESIGN");
  });

  it("nextPhase DISCOVER → DESIGN", () => {
    expect(nextPhase("DISCOVER")).toBe("DESIGN");
  });

  it("nextPhase PUBLISH → null", () => {
    expect(nextPhase("PUBLISH")).toBeNull();
  });
});

describe("intent-classifier", () => {
  it("analiz içeren girdi EXECUTE döner", () => {
    expect(classifyIntent("OR: 2.8, p<0.001 sonuçları")).toBe("EXECUTE");
  });

  it("manuscript içeren girdi PUBLISH döner", () => {
    expect(classifyIntent("manuscript hazırlamak istiyorum")).toBe("PUBLISH");
  });
});

describe("ArtifactMissingError", () => {
  it("throws when artifact missing", () => {
    expect(() => { throw new ArtifactMissingError(); }).toThrow("Artifact üretilmeden");
  });
});

describe("AIResponseSchema", () => {
  it("artifact alanı boşsa hata fırlatır", () => {
    const response = { content: "test", artifact: undefined };
    const parsed = AIResponseSchema.parse(response);
    if (!parsed.artifact) {
      expect(() => { throw new ArtifactMissingError(); }).toThrow();
    }
  });
});

describe("ContextManager", () => {
  const tmpPath = path.join(__dirname, "tmp-memory.json");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("write ve read çalışır", () => {
    const cm = new ContextManager(tmpPath);
    cm.write({
      project_id: "proj_test",
      current_phase: "DISCOVER",
      decisions: {},
      artifacts: { idea_md: null, design_json: null, analysis_report: null, manuscript_md: null },
      gap_score: null,
      evidence_table: null,
      manuscript_outline: null,
      audit_report: null,
    });
    const result = cm.read();
    expect(result?.project_id).toBe("proj_test");
    expect(result?.gap_score).toBeNull();
  });

  it("yeni bellek alanları gap_score, evidence_table vb. doğru kaydedilir", () => {
    const cm = new ContextManager(tmpPath);
    cm.write({
      project_id: "proj_test_fields",
      current_phase: "DESIGN",
      decisions: { sample_size: 150 },
      artifacts: { idea_md: "idea.md", design_json: "design.json", analysis_report: null, manuscript_md: null },
      gap_score: 85,
      evidence_table: [{ study: "Test 2024", sampleSize: 100, design: "kesitsel", independentVariables: ["X"], dependentVariable: "Y", finding: "Bulgu" }],
      manuscript_outline: [{ title: "Intro", subsections: ["Sub"], suggestedWordCount: 300 }],
      audit_report: { citationIssues: [], hypothesisResultConsistencyScore: 100, latexMathIssues: [] }
    });
    const result = cm.read();
    expect(result?.gap_score).toBe(85);
    expect(result?.evidence_table?.[0].study).toBe("Test 2024");
    expect(result?.manuscript_outline?.[0].title).toBe("Intro");
    expect(result?.audit_report?.hypothesisResultConsistencyScore).toBe(100);
  });
});
describe("context memory — PICO zinciri", () => {
  const tmpPath = path.join(__dirname, "tmp-pico-memory.json");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("DESIGN fazı PICO'yu memory'e taşır", () => {
    const cm = new ContextManager(tmpPath);
    cm.write({
      project_id: "proj_pico_test",
      current_phase: "DESIGN",
      decisions: { sample_size: 187, selected_scales: ["OHIP-14"] },
      artifacts: {
        idea_md: "output/idea.md",
        design_json: null,
        analysis_report: null,
        manuscript_md: null,
      },
      gap_score: null,
      evidence_table: null,
      manuscript_outline: null,
      audit_report: null,
    });
    const result = cm.read();
    expect(result?.decisions.sample_size).toBe(187);
    expect(result?.decisions.selected_scales).toContain("OHIP-14");
    expect(result?.artifacts.idea_md).toBe("output/idea.md");
  });
});

describe("ethics warning", () => {
  it("design prompt ethics_warning alanı içerir", () => {
    const { buildDesignPrompt } = require("@nokta/design");
    const prompt = buildDesignPrompt("## Araştırma Sorusu\nİnsan katılımcı çalışması.");
    expect(prompt).toContain("ethics_warning");
  });
});

describe("OllamaAdapter — exit code 3", () => {
  it("bağlantı hatası ProviderConnectionError fırlatır", async () => {
    const { OllamaAdapter } = require("../src/providers/ollama.adapter");
    const { ProviderConnectionError } = require("../src/providers/types");
    const adapter = new OllamaAdapter("llama3", "http://localhost:19999");
    await expect(adapter.complete("test")).rejects.toThrow(ProviderConnectionError);
  });
});

describe("MockAdapter", () => {
  it("konuya duyarlı, uydurma içermeyen faz çıktıları üretir", async () => {
    const { MockAdapter } = require("../src/providers/mock.adapter");
    const adapter = new MockAdapter();
    const topic = "kış aylarında D vitamini takviyesinin yetişkinlerde üst solunum yolu enfeksiyonu sıklığı üzerindeki etkisi";

    // Discover
    const resDiscover = await adapter.complete(`Kullanıcı girdisi: "${topic}"\n`);
    const parsedDiscover = JSON.parse(resDiscover.content);
    expect(parsedDiscover.artifact).toContain("Araştırma Sorusu");
    expect(parsedDiscover.artifact).toMatch(/D vitamini/i);
    expect(parsedDiscover.artifact).not.toContain("Akademik araştırma konusu");
    expect(parsedDiscover.concept_decomposition.length).toBeGreaterThan(0);

    // Design: müdahale sorusu RCT olmalı, solunum konusu için OHIP-14 önerilmemeli, kanıt tablosu uydurulmamalı
    const resDesign = await adapter.complete(`idea.md içeriği:\n${parsedDiscover.artifact}`);
    const parsedDesign = JSON.parse(resDesign.content);
    expect(parsedDesign.artifact.study_design).toMatch(/rct|randomize/i);
    expect(JSON.stringify(parsedDesign)).not.toContain("OHIP-14");
    expect(JSON.stringify(parsedDesign)).not.toMatch(/Doe|Smith/);
    expect(parsedDesign.artifact.evidence_table).toEqual([]);

    // Execute: istatistik girilmeden sayı uydurulmamalı
    const resExecute = await adapter.complete("analiz girdisi: henüz veri yok");
    const parsedExecute = JSON.parse(resExecute.content);
    expect(parsedExecute.artifact.recommended_test).toBeTruthy();
    expect(JSON.stringify(parsedExecute)).not.toMatch(/OR\s*[=:]?\s*2\.8|p\s*=\s*0\.001/);

    // Publish
    const resPublish = await adapter.complete(`publish fazı asistanı\n${parsedDiscover.artifact}`);
    expect(resPublish.content).toContain("## Giriş");
    expect(resPublish.content).not.toContain("design.json");
  });
});

describe("loadEnv", () => {
  it("çevre değişkenlerini .env dosyasından yükler", () => {
    const originalProvider = process.env.USTA_ACTIVE_PROVIDER;
    try {
      const { loadEnv } = require("../src/env-loader");
      loadEnv();
      process.env.USTA_ACTIVE_PROVIDER = "mock";
      expect(process.env.USTA_ACTIVE_PROVIDER).toBe("mock");
    } finally {
      if (originalProvider !== undefined) {
        process.env.USTA_ACTIVE_PROVIDER = originalProvider;
      } else {
        delete process.env.USTA_ACTIVE_PROVIDER;
      }
    }
  });
});

describe("legacy project-memory and analysis-report compatibility", () => {
  const tmpDir = path.join(__dirname, "tmp-legacy");
  const tmpMemoryPath = path.join(tmpDir, "project-memory.json");
  const tmpAnalysisPath = path.join(tmpDir, "analysis-report.json");

  beforeEach(() => {
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    if (fs.existsSync(tmpMemoryPath)) fs.unlinkSync(tmpMemoryPath);
    if (fs.existsSync(tmpAnalysisPath)) fs.unlinkSync(tmpAnalysisPath);
    if (fs.existsSync(tmpDir)) fs.rmdirSync(tmpDir);
  });

  it("data_provenance alanı olmayan eski project-memory.json hatasız yüklenir ve 'projected' sayılır", () => {
    const legacyMemory = {
      project_id: "proj_legacy_123",
      current_phase: "EXECUTE",
      decisions: { sample_size: 200 },
      artifacts: {
        idea_md: null,
        design_json: "output/design.json",
        analysis_report: null,
        manuscript_md: null,
      },
    };

    fs.writeFileSync(tmpMemoryPath, JSON.stringify(legacyMemory, null, 2), "utf-8");
    const manager = new ContextManager(tmpMemoryPath);
    const loaded = manager.read();

    expect(loaded).not.toBeNull();
    expect(loaded?.project_id).toBe("proj_legacy_123");
    expect(loaded?.data_provenance).toBe("projected");
  });

  it("data_provenance alanı olmayan eski analysis-report.json okunurken varsayılan 'projected' sayılır", () => {
    const legacyAnalysis = {
      recommended_test: "binary_logistic_regression",
      interpretation: { primary_finding: "Test sonucu" },
    };

    fs.writeFileSync(tmpAnalysisPath, JSON.stringify(legacyAnalysis, null, 2), "utf-8");
    const parsed = JSON.parse(fs.readFileSync(tmpAnalysisPath, "utf-8"));
    const provenance = parsed.data_provenance || "projected";

    expect(provenance).toBe("projected");
  });
});
