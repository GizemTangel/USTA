import * as fs from "fs";
import * as path from "path";
import { Router } from "express";
import { formulateResearchQuestion, assembleIdeaMd } from "@nokta/discover";
import {
  ProviderFactory,
  AIProvider,
  ContextManager,
} from "@nokta/orchestrator";
import { recordPhase } from "../db";

/** Önceki konunun DESIGN/EXECUTE/PUBLISH çıktılarını output/arsiv/<zaman>/ altına taşır */
function archivePreviousOutputs(outputDir: string): void {
  const files = ["design.json", "analysis-report.json", "manuscript.md", "manuscript.docx"];
  const existing = files.filter((f) => fs.existsSync(path.join(outputDir, f)));
  if (existing.length === 0) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = path.join(outputDir, "arsiv", stamp);
  fs.mkdirSync(target, { recursive: true });
  for (const f of existing) {
    try {
      fs.renameSync(path.join(outputDir, f), path.join(target, f));
    } catch (err) {
      console.warn(`Arşivlenemedi: ${f}`, err);
    }
  }
}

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

    // Yeni bir DISCOVER yeni bir araştırma sorusu demektir: önceki konunun kararları (örneklem büyüklüğü,
    // ölçekler) ve faz çıktıları yeni konuya taşınmamalıdır. Eski çıktılar silinmez, arşive taşınır.
    archivePreviousOutputs(path.dirname(outputPath));

    const projectId = `proj_${Date.now()}`;
    const memory = new ContextManager(MEMORY_PATH);
    memory.write({
      project_id: projectId,
      current_phase: "DISCOVER",
      decisions: {},
      artifacts: {
        idea_md: outputPath,
        design_json: null,
        analysis_report: null,
        manuscript_md: null,
      },
      gap_score: result.gap_score ?? null,
      seed_papers: result.seed_papers ?? null,
      evidence_table: null,
      manuscript_outline: null,
      audit_report: null,
    });

    // Veritabanına ek kayıt (hata olursa yalnızca uyarı yazılır, yanıt etkilenmez)
    await recordPhase({
      projectId,
      phase: "DISCOVER",
      provider: provider ?? null,
      topic: String(input).slice(0, 500),
      pubmedQuery: result.pubmed_query ?? null,
      papers: (result.seed_papers as any[] | undefined) ?? [],
      content: { content: result.content, artifact: result.artifact, literature_source: result.literature_source },
    });

    res.json({
      content: result.content,
      choices: result.choices,
      artifact: result.artifact,
      literature_source: result.literature_source,
      pubmed_query: result.pubmed_query ?? null,
      seed_papers: result.seed_papers ?? [],
      artifactPath: outputPath,
      memoryPath: MEMORY_PATH,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});
