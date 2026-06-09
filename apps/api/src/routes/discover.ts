import { Router } from "express";
import { formulateResearchQuestion, assembleIdeaMd } from "@nokta/discover";
import {
  ProviderFactory,
  AIProvider,
  ContextManager,
} from "@nokta/orchestrator";

export const discoverRouter = Router();

const MEMORY_PATH = "output/project-memory.json";

discoverRouter.post("/", async (req, res) => {
  try {
    console.log("DISCOVER ROUTE HIT");
    console.log(req.body);

    const {
      input,
      provider,
      model,
      outputPath = "output/idea.md",
    } = req.body;

    if (!input) {
      res.status(400).json({ error: "input zorunlu" });
      return;
    }

    const result = await formulateResearchQuestion(
      input,
      ProviderFactory.create(provider, model)
    );

    assembleIdeaMd(result.artifact, outputPath);

    const memory = new ContextManager(MEMORY_PATH);
    const existing = memory.read();

    memory.write({
      project_id: existing?.project_id ?? "proj_local",
      current_phase: "DISCOVER",
      decisions: existing?.decisions ?? {},
      artifacts: {
        idea_md: outputPath,
        design_json: existing?.artifacts?.design_json ?? null,
        analysis_report: existing?.artifacts?.analysis_report ?? null,
        manuscript_md: existing?.artifacts?.manuscript_md ?? null,
      },
      gap_score: result.gap_score ?? existing?.gap_score ?? null,
      evidence_table: existing?.evidence_table ?? null,
      manuscript_outline: existing?.manuscript_outline ?? null,
      audit_report: existing?.audit_report ?? null,
    });

    res.json({
      content: result.content,
      choices: result.choices,
      artifact: result.artifact,
      artifactPath: outputPath,
      memoryPath: MEMORY_PATH,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});