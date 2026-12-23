import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import { buildDesignPrompt, assembleDesignJson, normalizeProtocol, syncSampleSizeText } from "@nokta/design";
import {
  ProviderFactory,
  AIProvider,
  ArtifactMissingError,
  ContextManager,
  repairAndParseJSON,
  buildEvidenceTableFromPapers,
} from "@nokta/orchestrator";
import { recommendPowerAnalysis, normalizeOutcomeType, PowerSpec } from "@nokta/design";
import { detectOutcomeType, detectArmCount } from "@nokta/orchestrator";
import { recordPhase } from "../db";

export const designRouter = Router();

const MEMORY_PATH = "output/project-memory.json";

designRouter.post("/", async (req, res) => {
  try {
    const {
      ideaContent,
      provider,
      model,
      outputPath = "output/design.json",
    } = req.body;

    const memory = new ContextManager(MEMORY_PATH).read();

    const rawIdeaMdPath = memory?.artifacts.idea_md;
    const ideaMdPath = rawIdeaMdPath ? path.normalize(rawIdeaMdPath) : null;
    const ideaMdFromMemory =
      ideaMdPath && fs.existsSync(ideaMdPath)
        ? fs.readFileSync(ideaMdPath, "utf-8")
        : null;

    const finalIdeaContent = ideaMdFromMemory || ideaContent;

    if (!finalIdeaContent) {
      res.status(400).json({
        error:
          "ideaContent zorunlu veya project-memory.json içinde idea_md bulunmalı",
      });
      return;
    }

    let promptContext = "";
    if (memory) {
      promptContext = `\n\n[Previous Phase Context from project-memory.json]:\n${JSON.stringify({
        decisions: memory.decisions,
        gap_score: memory.gap_score,
        seed_papers: memory.seed_papers,
        evidence_table: memory.evidence_table,
        manuscript_outline: memory.manuscript_outline
      }, null, 2)}`;
    }
    const prompt = buildDesignPrompt(finalIdeaContent) + promptContext;

    const raw = await ProviderFactory.create(provider, model).complete(prompt);

    let parsed: any;
    try {
      parsed = repairAndParseJSON(raw.content);
    } catch {
      throw new ArtifactMissingError();
    }

    if (!parsed.artifact) throw new ArtifactMissingError();

    // Kanıt tablosu modelin yazdığı (uydurma olabilecek) satırlardan değil, gerçek PubMed kayıtlarından üretilir
    // Değişkenler modelin özetten çıkardığı değerlerden (yalnızca gerçek PMID'ler için) alınır
    parsed.artifact.evidence_table = buildEvidenceTableFromPapers(
      memory?.seed_papers,
      {
        independent: parsed.artifact.variables?.independent,
        dependent: parsed.artifact.variables?.dependent,
      },
      10,
      parsed.artifact.study_variables
    );
    delete parsed.artifact.study_variables;

    // Protokol ayrıntıları (ikincil sonuçlar, ölçüm zamanları, randomizasyon, körleme, müdahale):
    // desenle tutarlı hale getirilir; gözlemsel desende RKÇ'ye özgü alanlar kaldırılır
    const protocol = normalizeProtocol(parsed.artifact.protocol, parsed.artifact.study_design);
    if (protocol) parsed.artifact.protocol = protocol;
    else delete parsed.artifact.protocol;

    // Örneklem büyüklüğü deterministik güç analiziyle hesaplanır. Sonuç türü ve varsayımlar
    // modelden (power_spec) gelir ve kodda doğrulanır; model vermezse genel kural ve varsayılanlar kullanılır.
    const spec: PowerSpec = parsed.artifact.power_spec ?? {};
    delete parsed.artifact.power_spec;
    const outcomeText = String(spec.primary_outcome ?? parsed.artifact.variables?.dependent ?? parsed.artifact.pico?.O ?? "");
    const outcomeType = normalizeOutcomeType(spec.outcome_type) ?? detectOutcomeType(outcomeText);
    const specArms = Number(spec.arms);
    const arms =
      Number.isInteger(specArms) && specArms >= 2 && specArms <= 6
        ? specArms
        : detectArmCount(
            [parsed.artifact.title, parsed.artifact.comparison, JSON.stringify(parsed.artifact.manuscript_outline ?? "")].join(" ")
          );
    const pa = recommendPowerAnalysis(outcomeType, arms, {
      assumptions: spec.assumptions,
      basis: spec.basis,
      primary_outcome: spec.primary_outcome,
      dropout_rate: spec.dropout_rate,
    });
    parsed.artifact.power_analysis = pa;
    parsed.artifact.sample_size = pa.total;
    // Özet metindeki örneklem sayısı modelin tahminidir; hesaplanan değerle eşitlenir
    if (typeof parsed.content === "string") {
      parsed.content = syncSampleSizeText(parsed.content, pa.total, pa.per_group);
    }

    assembleDesignJson(parsed.artifact, outputPath);

    const context = new ContextManager(MEMORY_PATH);
    const current = context.read();

    context.write({
      project_id: current?.project_id ?? "proj_local",
      current_phase: "DESIGN",
      decisions: {
        ...(current?.decisions ?? {}),
        sample_size: parsed.artifact.sample_size,
        selected_scales: parsed.artifact.selected_scales,
      },
      artifacts: {
        idea_md: current?.artifacts.idea_md ?? null,
        design_json: outputPath,
        analysis_report: current?.artifacts.analysis_report ?? null,
        manuscript_md: current?.artifacts.manuscript_md ?? null,
      },
      gap_score: current?.gap_score ?? null,
      seed_papers: current?.seed_papers ?? null,
      evidence_table: parsed.artifact.evidence_table ?? null,
      manuscript_outline: parsed.artifact.manuscript_outline ?? null,
      audit_report: current?.audit_report ?? null,
    });

    await recordPhase({
      projectId: current?.project_id,
      phase: "DESIGN",
      provider: provider ?? null,
      content: { content: parsed.content, artifact: parsed.artifact },
    });

    res.json({
      content: parsed.content,
      choices: parsed.choices,
      ethics_warning: parsed.ethics_warning ?? false,
      artifact: parsed.artifact,
      artifactPath: outputPath,
      sourceIdeaPath: ideaMdPath ?? null,
      memoryPath: MEMORY_PATH,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});
