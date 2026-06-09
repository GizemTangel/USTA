import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import {
  ProviderFactory,
  ContextManager,
} from "@nokta/orchestrator";

export const publishRouter = Router();

const MEMORY_PATH = "output/project-memory.json";
const ANALYSIS_PATH = "output/analysis-report.json";

publishRouter.post("/", async (req, res) => {
  try {
    const {
      provider,
      model,
      outputPath = "output/manuscript.md",
    } = req.body;

    // Adım 1: Verileri oku
    const memoryPathNormalized = path.normalize(MEMORY_PATH);
    const memoryManager = new ContextManager(memoryPathNormalized);
    const memory = memoryManager.read();
    const memoryContent = memory ? JSON.stringify(memory, null, 2) : "{}";

    const rawAnalysisPath = memory?.artifacts.analysis_report || ANALYSIS_PATH;
    const analysisPathNormalized = path.normalize(rawAnalysisPath);
    const analysisContent = fs.existsSync(analysisPathNormalized) 
      ? fs.readFileSync(analysisPathNormalized, "utf-8") 
      : "{}";

    const activeProvider = ProviderFactory.create(provider, model);

    // Adım 2: Claude prompt
    const prompt = `
Sen USTA sisteminin PUBLISH fazı asistanısın.
Aşağıda verilen proje bellek (project-memory) ve analiz raporu (analysis-report) verilerini kullanarak, Çocuk Diş Hekimliği (MKH) odaklı bir Türkçe IMRAD makalesi üret.

Proje verilerindeki örneklem büyüklüğü (sample_size) ve çalışma deseni (study_design) bilgilerini ## Yöntem bölümünde, lojistik regresyon Odds Ratio (OR) ve p-değeri verilerini ise ## Bulgular bölümünde harmanla.

Önemli Talimatlar:
Senden asla bir JSON objesi veya kod bloğu istemiyorum. Doğrudan ## Giriş başlığıyla başlayan ve sırasıyla ## Yöntem, ## Bulgular, ## Tartışma, ## Sonuç bölümlerini içeren SAF MARKDOWN metni üret. Gereksiz kelime kalabalığından (slop) kaçın, doğrudan en yoğun akademik cümleleri kur ve araya hiçbir JSON/kod bloğu sarmalayıcısı eklemeden saf Markdown olarak bitir.

Makalenin kelime sınırları ve şablonu şu şekilde olmalıdır:
- Toplam makale metni 1500-1800 kelime arasında olmalı ve asla yarıda kalmamalıdır.
- ## Giriş: Maksimum 300 kelime (Problemin tanımı ve amaç).
- ## Yöntem: Maksimum 400 kelime (Örneklem, veri toplama ve istatistiksel analiz).
- ## Bulgular: Maksimum 400 kelime (Demografik özellikler, regresyon analizi ve alt grup sonuçları).
- ## Tartışma: Maksimum 400 kelime (Literatür karşılaştırması ve sınırlılıklar).
- ## Sonuç: Maksimum 150 kelime (Ana çıkarım ve klinik öneri).

VERİLER:
1. Proje Belleği (project-memory.json):
${memoryContent}

2. Analiz Raporu (analysis-report.json):
${analysisContent}
`;

    const raw = await activeProvider.complete(prompt);
    let manuscriptContent = raw.content.trim();

    // Clean up code blocks if the model wrapped it anyway
    manuscriptContent = manuscriptContent
      .replace(/^```(?:markdown|md)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    // Adım 3: Dosyayı kaydet
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(outputPath, manuscriptContent, "utf-8");

    // Belleği güncelle ve faz kilidini kır
    if (memory) {
      memoryManager.write({
        ...memory,
        current_phase: "PUBLISH",
        artifacts: {
          ...memory.artifacts,
          manuscript_md: outputPath,
        }
      });
    }

    // Yanıtı dön
    res.json({
      success: true,
      artifact: outputPath,
      content: manuscriptContent,
      message: "PUBLISH fazı başarıyla tamamlandı. Makale taslağınız sağ panelde ve diske kaydedilmiştir."
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});