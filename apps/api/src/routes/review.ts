import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import { ContextManager } from "@nokta/orchestrator";
import { hasStatisticalResults } from "@nokta/execute";

export const reviewRouter = Router();

const MEMORY_PATH = "output/project-memory.json";

reviewRouter.post("/", async (req, res) => {
  try {
    const { phase, data } = req.body;

    if (!phase || !data) {
      res.status(400).json({ error: "phase ve data zorunludur." });
      return;
    }

    const memoryManager = new ContextManager(path.normalize(MEMORY_PATH));
    const memory = memoryManager.read();

    if (!memory) {
      res.status(404).json({ error: "project-memory.json bulunamadı. Önce bir araştırma başlatmalısınız." });
      return;
    }

    if (phase === "DISCOVER") {
      // PICO ve Araştırma Sorusu revizyonu
      const { question, pico, gap } = data;
      const ideaPath = path.normalize(memory.artifacts.idea_md || "output/idea.md");

      let currentContent = "";
      if (fs.existsSync(ideaPath)) {
        currentContent = fs.readFileSync(ideaPath, "utf-8");
      }

      const updatedIdeaMd = `## Araştırma Sorusu\n${question || "Belirtilmedi"}\n\n## PICO\n- P: ${pico?.P || ""}\n- I: ${pico?.I || ""}\n- C: ${pico?.C || ""}\n- O: ${pico?.O || ""}\n\n## Literatür Boşluğu\n${gap || "Literatür taraması doğrultusunda belirlenen araştırma boşluğu."}\n`;

      const dir = path.dirname(ideaPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(ideaPath, updatedIdeaMd, "utf-8");

      res.json({
        success: true,
        phase: "DISCOVER",
        message: "Düzeltmelerini kaydettim: araştırma sorun ve PICO artık bu hâliyle ilerleyecek.",
        artifact: updatedIdeaMd,
      });
      return;
    }

    if (phase === "DESIGN") {
      // Örneklem, Deseni ve Ölçek revizyonu
      const { study_design, sample_size, selected_scales } = data;
      const designPath = path.normalize(memory.artifacts.design_json || "output/design.json");

      let currentDesign: any = {};
      if (fs.existsSync(designPath)) {
        try {
          currentDesign = JSON.parse(fs.readFileSync(designPath, "utf-8"));
        } catch {
          currentDesign = {};
        }
      }

      if (study_design) currentDesign.study_design = study_design;
      if (sample_size !== undefined) currentDesign.sample_size = Number(sample_size);
      if (selected_scales) currentDesign.selected_scales = selected_scales;

      const dir = path.dirname(designPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(designPath, JSON.stringify(currentDesign, null, 2), "utf-8");

      // Hafızayı güncelle
      memoryManager.write({
        ...memory,
        decisions: {
          ...memory.decisions,
          sample_size: currentDesign.sample_size,
          selected_scales: currentDesign.selected_scales,
        },
      });

      res.json({
        success: true,
        phase: "DESIGN",
        message: "Düzeltmelerini kaydettim: çalışma tasarımın ve örneklem büyüklüğün güncellendi.",
        artifact: currentDesign,
      });
      return;
    }

    if (phase === "EXECUTE") {
      // İstatistiksel test ve yorum revizyonu
      const { recommended_test, interpretation } = data;
      const analysisPath = path.normalize(memory.artifacts.analysis_report || "output/analysis-report.json");

      let currentAnalysis: any = {};
      if (fs.existsSync(analysisPath)) {
        try {
          currentAnalysis = JSON.parse(fs.readFileSync(analysisPath, "utf-8"));
        } catch {
          currentAnalysis = {};
        }
      }

      if (recommended_test) currentAnalysis.recommended_test = recommended_test;
      if (interpretation) {
        currentAnalysis.interpretation = {
          ...(currentAnalysis.interpretation || {}),
          primary_finding: interpretation,
        };
      }

      // data_provenance kontrolü: Metinde gerçek istatistiksel sonuç kalıbı (OR/HR/RR/β ve p değeri veya CI) varsa
      // "user_supplied" olsun, yoksa mevcut değer korunsun.
      let provenance: "user_supplied" | "projected" =
        currentAnalysis.data_provenance || memory.data_provenance || "projected";

      if (interpretation && hasStatisticalResults(interpretation)) {
        provenance = "user_supplied";
      }

      currentAnalysis.data_provenance = provenance;

      const dir = path.dirname(analysisPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(analysisPath, JSON.stringify(currentAnalysis, null, 2), "utf-8");

      memoryManager.write({
        ...memory,
        decisions: {
          ...memory.decisions,
          ...(recommended_test ? { statistical_test: recommended_test } : {}),
        },
        data_provenance: provenance,
      });

      res.json({
        success: true,
        phase: "EXECUTE",
        message: "Düzeltmelerini kaydettim: analiz raporun güncellendi.",
        artifact: currentAnalysis,
      });
      return;
    }

    res.status(400).json({ error: `Desteklenmeyen faz: ${phase}` });
  } catch (err: any) {
    console.error("HITL Review Hatası:", err);
    res.status(500).json({ error: err.message });
  }
});
