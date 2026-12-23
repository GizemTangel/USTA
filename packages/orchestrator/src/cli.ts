#!/usr/bin/env node
import { Command } from "commander";
import * as fs from "fs";
import * as path from "path";
import { ProviderFactory } from "./providers/factory";
import { AIProvider, ArtifactMissingError, ProviderConnectionError } from "./providers/types";
import { ContextManager } from "./context-manager";
import { loadEnv } from "./env-loader";
import { repairAndParseJSON } from "./utils/json-repair";

// Load environment variables from root .env
loadEnv();

const program = new Command();

function resolveProvider(providerName?: string, model?: string): AIProvider {
  try {
    return ProviderFactory.create(providerName, model);
  } catch (err: any) {
    console.error(`Hata: ${err.message}`);
    process.exit(1);
  }
}

function readFile(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    console.error(`Hata: Dosya bulunamadı: ${filePath}`);
    process.exit(1);
  }
  return fs.readFileSync(filePath, "utf-8");
}

function handleError(err: any): never {
  if (err instanceof ArtifactMissingError) {
    console.error(`Validasyon Hatası: ${err.message}`);
    process.exit(2);
  } else if (err instanceof ProviderConnectionError) {
    console.error(`Bağlantı Hatası: ${err.message}`);
    process.exit(3);
  } else {
    console.error(`Hata: ${err.message}`);
    process.exit(1);
  }
}


async function runPublishPhase(opts: {
  provider: AIProvider;
  ideaContent: string;
  design: any;
  analysis: any;
  outputPath: string;
  memory?: { seed_papers?: any; evidence_table?: any; data_provenance?: string } | null;
}) {
  const {
    generateManuscriptSectionBySection,
    auditManuscript,
    validateImradStructure,
    convertMarkdownToDocx,
  } = await import("@nokta/publish");

  const dataProvenance: "user_supplied" | "projected" =
    opts.analysis?.data_provenance || opts.memory?.data_provenance || "projected";

  const manuscript = await generateManuscriptSectionBySection(
    {
      ideaContent: opts.ideaContent,
      design: opts.design,
      analysis: opts.analysis,
      seedPapers: opts.memory?.seed_papers || null,
      evidenceTable: opts.memory?.evidence_table || opts.design?.evidence_table || null,
      dataProvenance,
    },
    opts.provider,
    (section) => console.log(`  · ${section} bölümü üretildi`)
  );

  if (!validateImradStructure(manuscript)) {
    console.warn("⚠️  IMRAD yapısı eksik bölüm içeriyor.");
  }

  const dir = path.dirname(opts.outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(opts.outputPath, manuscript, "utf-8");

  try {
    const docxPath = path.join(dir, path.basename(opts.outputPath, path.extname(opts.outputPath)) + ".docx");
    fs.writeFileSync(docxPath, await convertMarkdownToDocx(manuscript));
    console.log(`✓ DOCX → ${docxPath}`);
  } catch (docxErr: any) {
    console.warn(`⚠️  DOCX üretilemedi: ${docxErr?.message ?? docxErr}`);
  }

  const auditReport = auditManuscript(manuscript);
  if (auditReport.citationIssues.length > 0) {
    console.warn(`⚠️  CITATION AUDITOR WARNING: ${auditReport.citationIssues.length} adet atıf sorunu saptandı.`);
  }
  if (auditReport.latexMathIssues.length > 0) {
    console.warn(`⚠️  LATEX AUDITOR WARNING: Kapatılmamış LaTeX delimiter'ları saptandı.`);
  }
  return { manuscript, auditReport };
}

function parseJsonFile(content: string): any {
  try {
    return JSON.parse(content);
  } catch {
    return repairAndParseJSON(content);
  }
}

program
  .name("USTA")
  .description("Academic research lifecycle orchestration system (USTA)")
  .version("1.0.0");

program
  .command("discover")
  .description("DISCOVER fazı — anahtar kelimelerden USTA idea.md üretir")
  .requiredOption("--input <path>", "Girdi dosyası (anahtar kelimeler veya serbest metin)")
  .requiredOption("--output <path>", "Çıktı dosyası (idea.md)")
  .option("--provider <name>", "AI provider (claude | openai | ollama)")
  .option("--model <model>", "Model adı")
  .option("--memory <path>", "project-memory.json yolu", "output/project-memory.json")
  .action(async (opts) => {
    try {
      const { formulateResearchQuestion, assembleIdeaMd } = await import("@nokta/discover");
      const provider = resolveProvider(opts.provider, opts.model);
      const input = readFile(opts.input);
      console.log("DISCOVER fazı başlatılıyor...");
      const result = await formulateResearchQuestion(input, provider);
      assembleIdeaMd(result.artifact!, opts.output);
      const cm = new ContextManager(opts.memory);
      const existing = cm.read();
      cm.write({
        project_id: existing?.project_id ?? `proj_${Date.now()}`,
        current_phase: "DESIGN",
        decisions: existing?.decisions ?? {},
        artifacts: {
          idea_md: opts.output,
          design_json: existing?.artifacts?.design_json ?? null,
          analysis_report: existing?.artifacts?.analysis_report ?? null,
          manuscript_md: existing?.artifacts?.manuscript_md ?? null,
        },
        gap_score: result.gap_score ?? null,
        seed_papers: result.seed_papers ?? existing?.seed_papers ?? null,
        evidence_table: existing?.evidence_table ?? null,
        manuscript_outline: existing?.manuscript_outline ?? null,
        audit_report: existing?.audit_report ?? null,
      });
      console.log(`✓ idea.md oluşturuldu: ${opts.output}`);
      process.exit(0);
    } catch (err: any) {
      handleError(err);
    }
  });

program
  .command("design")
  .description("DESIGN fazı — idea.md'den design.json üretir")
  .requiredOption("--input <path>", "idea.md yolu")
  .requiredOption("--output <path>", "design.json yolu")
  .option("--provider <name>", "AI provider")
  .option("--model <model>", "Model adı")
  .option("--memory <path>", "project-memory.json yolu", "output/project-memory.json")
  .action(async (opts) => {
    try {
      const { buildDesignPrompt, assembleDesignJson } = await import("@nokta/design");
      const provider = resolveProvider(opts.provider, opts.model);
      const ideaContent = readFile(opts.input);
      const prompt = buildDesignPrompt(ideaContent);
      console.log("DESIGN fazı başlatılıyor...");
      const raw = await provider.complete(prompt);
      let parsed: any;
      try { parsed = repairAndParseJSON(raw.content); } catch { throw new ArtifactMissingError(); }
      if (!parsed.artifact) throw new ArtifactMissingError();
      if (parsed.ethics_warning) {
        console.log("⚠️  ETİK KURUL HATIRLATMASI — Bu çalışma insan katılımcı içermektedir.");
      }
      assembleDesignJson(parsed.artifact, opts.output);
      const cm = new ContextManager(opts.memory);
      const existing = cm.read();
      cm.write({
        project_id: existing?.project_id ?? `proj_${Date.now()}`,
        current_phase: "EXECUTE",
        decisions: {
          ...existing?.decisions,
          sample_size: parsed.artifact.sample_size,
          selected_scales: parsed.artifact.selected_scales,
        },
        artifacts: {
          idea_md: existing?.artifacts?.idea_md ?? null,
          design_json: opts.output,
          analysis_report: null,
          manuscript_md: null,
        },
        gap_score: existing?.gap_score ?? null,
        evidence_table: parsed.artifact.evidence_table ?? null,
        manuscript_outline: parsed.artifact.manuscript_outline ?? null,
        audit_report: existing?.audit_report ?? null,
      });
      console.log(`✓ design.json oluşturuldu: ${opts.output}`);
      process.exit(0);
    } catch (err: any) {
      handleError(err);
    }
  });

program
  .command("execute")
  .description("EXECUTE fazı — analiz sonuçlarından USTA için analysis-report.json üretir")
  .requiredOption("--input <path>", "Analiz sonuçları dosyası")
  .requiredOption("--output <path>", "analysis-report.json yolu")
  .option("--provider <name>", "AI provider")
  .option("--model <model>", "Model adı")
  .option("--context <path>", "design.json yolu (opsiyonel)")
  .option("--memory <path>", "project-memory.json yolu", "output/project-memory.json")
  .action(async (opts) => {
    try {
      const { buildExecutePrompt, assembleAnalysisReport } = await import("@nokta/execute");
      const provider = resolveProvider(opts.provider, opts.model);
      const analysisInput = readFile(opts.input);
      const context = opts.context ? readFile(opts.context) : undefined;
      if (!context) console.log("⚠️  Önceki faz bağlamı bulunamadı — inceleme gerekiyor (needs_review)");
      const prompt = buildExecutePrompt(analysisInput, context);
      console.log("EXECUTE fazı başlatılıyor...");
      const raw = await provider.complete(prompt);
      let parsed: any;
      try { parsed = repairAndParseJSON(raw.content); } catch { throw new ArtifactMissingError(); }
      if (!parsed.artifact) throw new ArtifactMissingError();
      assembleAnalysisReport({ ...parsed.artifact, artifact: opts.output }, opts.output);
      
      const cm = new ContextManager(opts.memory);
      const existing = cm.read();
      if (existing) {
        cm.write({
          ...existing,
          current_phase: "PUBLISH",
          decisions: {
            ...existing.decisions,
            statistical_test: parsed.artifact.recommended_test
          },
          artifacts: {
            ...existing.artifacts,
            analysis_report: opts.output
          }
        });
      }
      
      console.log(`✓ analysis-report.json oluşturuldu: ${opts.output}`);
      process.exit(0);
    } catch (err: any) {
      handleError(err);
    }
  });

program
  .command("publish")
  .description("PUBLISH fazı — tüm USTA çıktılarından manuscript.md üretir")
  .requiredOption("--idea <path>", "idea.md yolu")
  .requiredOption("--design <path>", "design.json yolu")
  .requiredOption("--analysis <path>", "analysis-report.json yolu")
  .requiredOption("--output <path>", "manuscript.md yolu")
  .option("--provider <name>", "AI provider")
  .option("--model <model>", "Model adı")
  .option("--memory <path>", "project-memory.json yolu", "output/project-memory.json")
  .action(async (opts) => {
    try {
      const provider = resolveProvider(opts.provider, opts.model);
      const idea = readFile(opts.idea);
      const design = parseJsonFile(readFile(opts.design));
      const analysis = parseJsonFile(readFile(opts.analysis));
      const memoryForInputs = new ContextManager(opts.memory).read();
      console.log("PUBLISH fazı başlatılıyor (bölüm bölüm üretim)...");
      const { auditReport } = await runPublishPhase({
        provider,
        ideaContent: idea,
        design,
        analysis,
        outputPath: opts.output,
        memory: memoryForInputs,
      });

      const cm = new ContextManager(opts.memory);
      const existing = cm.read();
      if (existing) {
        cm.write({
          ...existing,
          artifacts: {
            ...existing.artifacts,
            manuscript_md: opts.output
          },
          audit_report: auditReport
        });
      }

      console.log(`✓ manuscript.md oluşturuldu: ${opts.output}`);
      process.exit(0);
    } catch (err: any) {
      handleError(err);
    }
  });

program
  .command("run")
  .description("Tam pipeline — DISCOVER'dan PUBLISH'e tek komutla USTA'yı çalıştırır")
  .requiredOption("--input <path>", "Girdi dosyası (anahtar kelimeler)")
  .requiredOption("--output-dir <path>", "Çıktı klasörü")
  .option("--provider <name>", "AI provider (claude | openai | ollama)")
  .option("--model <model>", "Model adı")
  .action(async (opts) => {
    try {
      const outDir = opts.outputDir;
      const ideaPath = `${outDir}/idea.md`;
      const designPath = `${outDir}/design.json`;
      const analysisPath = `${outDir}/analysis-report.json`;
      const manuscriptPath = `${outDir}/manuscript.md`;
      const memoryPath = `${outDir}/project-memory.json`;

      const { formulateResearchQuestion, assembleIdeaMd } = await import("@nokta/discover");
      const { buildDesignPrompt, assembleDesignJson } = await import("@nokta/design");
      const { buildExecutePrompt, assembleAnalysisReport } = await import("@nokta/execute");

      const provider = resolveProvider(opts.provider, opts.model);
      const input = readFile(opts.input);

      // DISCOVER
      console.log("\n[1/4] DISCOVER fazı başlatılıyor...");
      const discoverResult = await formulateResearchQuestion(input, provider);
      assembleIdeaMd(discoverResult.artifact!, ideaPath);
      console.log(`✓ idea.md → ${ideaPath}`);

      // DESIGN
      console.log("\n[2/4] DESIGN fazı başlatılıyor...");
      const designPrompt = buildDesignPrompt(discoverResult.artifact!);
      const designRaw = await provider.complete(designPrompt);
      let designParsed: any;
      try { designParsed = repairAndParseJSON(designRaw.content); } catch { throw new ArtifactMissingError(); }
      if (!designParsed.artifact) throw new ArtifactMissingError();
      if (designParsed.ethics_warning) console.log("⚠️  ETİK KURUL HATIRLATMASI — İnsan katılımcı içeren çalışma.");
      assembleDesignJson(designParsed.artifact, designPath);
      console.log(`✓ design.json → ${designPath}`);

      // EXECUTE
      console.log("\n[3/4] EXECUTE fazı başlatılıyor...");
      const executePrompt = buildExecutePrompt("Analiz verisi bekleniyor.", JSON.stringify(designParsed.artifact));
      const executeRaw = await provider.complete(executePrompt);
      let executeParsed: any;
      try { executeParsed = repairAndParseJSON(executeRaw.content); } catch { throw new ArtifactMissingError(); }
      if (!executeParsed.artifact) throw new ArtifactMissingError();
      assembleAnalysisReport({ ...executeParsed.artifact, artifact: analysisPath }, analysisPath);
      console.log(`✓ analysis-report.json → ${analysisPath}`);

      // PUBLISH
      console.log("\n[4/4] PUBLISH fazı başlatılıyor (bölüm bölüm üretim)...");
      const { auditReport } = await runPublishPhase({
        provider,
        ideaContent: discoverResult.artifact!,
        design: designParsed.artifact,
        analysis: { ...executeParsed.artifact, data_provenance: "projected" },
        outputPath: manuscriptPath,
        memory: {
          seed_papers: discoverResult.seed_papers ?? null,
          evidence_table: designParsed.artifact?.evidence_table ?? null,
          data_provenance: "projected",
        },
      });
      console.log(`✓ manuscript.md → ${manuscriptPath}`);

      // MEMORY
      const cm = new ContextManager(memoryPath);
      cm.write({
        project_id: `proj_${Date.now()}`,
        current_phase: "PUBLISH",
        decisions: {
          sample_size: designParsed.artifact?.sample_size,
          selected_scales: designParsed.artifact?.selected_scales,
          statistical_test: executeParsed.artifact?.recommended_test,
        },
        artifacts: {
          idea_md: ideaPath,
          design_json: designPath,
          analysis_report: analysisPath,
          manuscript_md: manuscriptPath,
        },
        gap_score: discoverResult.gap_score ?? null,
        seed_papers: discoverResult.seed_papers ?? null,
        evidence_table: designParsed.artifact?.evidence_table ?? null,
        manuscript_outline: designParsed.artifact?.manuscript_outline ?? null,
        audit_report: auditReport ?? null,
      });
      console.log(`✓ project-memory.json → ${memoryPath}`);
      console.log("\n✅ Pipeline tamamlandı.");
      process.exit(0);
    } catch (err: any) {
      handleError(err);
    }
  });

program.parseAsync(process.argv);