import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import { buildExecutePrompt, assembleAnalysisReport } from "@nokta/execute";
import {
  ProviderFactory,
  AIProvider,
  ArtifactMissingError,
  ContextManager,
  repairAndParseJSON,
} from "@nokta/orchestrator";

export const executeRouter = Router();

const MEMORY_PATH = "output/project-memory.json";

executeRouter.post("/", async (req, res) => {
  try {
    const {
      analysisInput,
      context,
      provider,
      model,
      outputPath = "output/analysis-report.json",
    } = req.body;

    if (!analysisInput) {
      res.status(400).json({ error: "analysisInput zorunlu" });
      return;
    }

    const memoryManager = new ContextManager(MEMORY_PATH);
    const memory = memoryManager.read();

    const rawDesignJsonPath = memory?.artifacts.design_json;
    const designJsonPath = rawDesignJsonPath ? path.normalize(rawDesignJsonPath) : null;
    const designContext =
      designJsonPath && fs.existsSync(designJsonPath)
        ? fs.readFileSync(designJsonPath, "utf-8")
        : null;

    const finalContext = designContext || context || null;

    let promptContext = "";
    if (memory) {
      promptContext = `\n\n[Previous Phase Context from project-memory.json]:\n${JSON.stringify({
        decisions: memory.decisions,
        gap_score: memory.gap_score,
        evidence_table: memory.evidence_table,
        manuscript_outline: memory.manuscript_outline
      }, null, 2)}`;
    }
    const prompt = buildExecutePrompt(analysisInput, finalContext ?? undefined) + promptContext;

    const raw = await ProviderFactory.create(provider, model).complete(prompt);

    let parsed: any;
    try {
      parsed = repairAndParseJSON(raw.content);
    } catch {
      throw new ArtifactMissingError();
    }

    if (!parsed.artifact) throw new ArtifactMissingError();

    const artifactWithPath = {
      ...parsed.artifact,
      artifact: outputPath,
    };

    assembleAnalysisReport(artifactWithPath, outputPath);

    memoryManager.write({
      project_id: memory?.project_id ?? "proj_local",
      current_phase: "EXECUTE",
      decisions: {
        ...(memory?.decisions ?? {}),
        statistical_test: parsed.artifact.recommended_test,
      },
      artifacts: {
        idea_md: memory?.artifacts.idea_md ?? null,
        design_json: memory?.artifacts.design_json ?? null,
        analysis_report: outputPath,
        manuscript_md: memory?.artifacts.manuscript_md ?? null,
      },
      gap_score: memory?.gap_score ?? null,
      evidence_table: memory?.evidence_table ?? null,
      manuscript_outline: memory?.manuscript_outline ?? null,
      audit_report: memory?.audit_report ?? null,
    });

    res.json({
      content: parsed.content,
      choices: parsed.choices,
      needs_review: !finalContext,
      artifact: artifactWithPath,
      artifactPath: outputPath,
      sourceDesignPath: designJsonPath ?? null,
      memoryPath: MEMORY_PATH,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});