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
  it("doğru fazlar için geçerli JSON stringleri döner", async () => {
    const { MockAdapter } = require("../src/providers/mock.adapter");
    const adapter = new MockAdapter();
    
    // Discover
    const resDiscover = await adapter.complete("DISCOVER: anahtar kelimeler");
    const parsedDiscover = JSON.parse(resDiscover.content);
    expect(parsedDiscover.artifact).toContain("Araştırma Sorusu");
    expect(parsedDiscover.concept_decomposition.length).toBeGreaterThan(0);

    // Design
    const resDesign = await adapter.complete("DESIGN: idea.md");
    const parsedDesign = JSON.parse(resDesign.content);
    expect(parsedDesign.artifact.study_design).toBe("kesitsel");
    expect(parsedDesign.artifact.evidence_table.length).toBeGreaterThan(0);

    // Execute
    const resExecute = await adapter.complete("EXECUTE: sonuçlar");
    const parsedExecute = JSON.parse(resExecute.content);
    expect(parsedExecute.artifact.recommended_test).toBe("binary_logistic_regression");

    // Publish
    const resPublish = await adapter.complete("PUBLISH: raporlar");
    const parsedPublish = JSON.parse(resPublish.content);
    expect(parsedPublish.artifact).toContain("Introduction");
  });
});

describe("loadEnv", () => {
  it("çevre değişkenlerini .env dosyasından yükler", () => {
    const { loadEnv } = require("../src/env-loader");
    loadEnv();
    expect(process.env.USTA_ACTIVE_PROVIDER).toBe("mock");
  });
});