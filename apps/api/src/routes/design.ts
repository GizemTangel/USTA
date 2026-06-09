import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import { buildDesignPrompt, assembleDesignJson } from "@nokta/design";
import {
  ProviderFactory,
  AIProvider,
  ArtifactMissingError,
  ContextManager,
  repairAndParseJSON,
} from "@nokta/orchestrator";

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
      evidence_table: parsed.artifact.evidence_table ?? null,
      manuscript_outline: parsed.artifact.manuscript_outline ?? null,
      audit_report: current?.audit_report ?? null,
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