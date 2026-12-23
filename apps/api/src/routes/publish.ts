import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import {
  ProviderFactory,
  ContextManager,
} from "@nokta/orchestrator";
import {
  generateManuscriptWithReport,
  finalizeCitations,
  buildReferenceCandidates,
  buildCitationRules,
  auditManuscript,
  convertMarkdownToDocx,
  validateSectionProvenance,
  sanitizeResultsPlaceholders,
  enforceUserSuppliedMethodsRules,
  resolveJournalStyle,
  withJournalStyle,
  applyJournalTemplate,
  JOURNAL_TEMPLATES,
  polishManuscript,
} from "@nokta/publish";
import { recordPhase } from "../db";

export const publishRouter = Router();

const MEMORY_PATH = "output/project-memory.json";
const ANALYSIS_PATH = "output/analysis-report.json";

/** Biçim değişikliği için saklanan veri: numaralı temel metin ve [n] sırasına göre kaynaklar */
interface StyleBase {
  style: string;
  base: string;
  references: any[];
}

function styleBasePath(dir: string): string {
  return path.join(dir, "manuscript-base.json");
}

function writeStyleBase(dir: string, data: StyleBase): void {
  try {
    fs.writeFileSync(styleBasePath(dir), JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.warn("Biçim temeli kaydedilemedi:", err);
  }
}

function readStyleBase(dir: string): StyleBase | null {
  try {
    const p = styleBasePath(dir);
    if (!fs.existsSync(p)) return null;
    const d = JSON.parse(fs.readFileSync(p, "utf-8"));
    return typeof d?.base === "string" && Array.isArray(d?.references) ? d : null;
  } catch {
    return null;
  }
}

publishRouter.post("/", async (req, res) => {
  try {
    const {
      provider,
      model,
      mode = "chunked", // 'chunked' (parça parça) veya 'single' (kompakt tek çağrı)
      outputPath = "output/manuscript.md",
    } = req.body;
    // Dergi şablonu (İP 4): vancouver (varsayılan) | apa7 | ieee
    const journalStyle = resolveJournalStyle(req.body.journalStyle);

    // Adım 1: Verileri oku
    const memoryPathNormalized = path.normalize(MEMORY_PATH);
    const memoryManager = new ContextManager(memoryPathNormalized);
    const memory = memoryManager.read();
    // Kaynaklar ayrı ve numaralı verilir; doğrulanmamış kanıt tablosu modele gönderilmez
    const memoryContent = memory
      ? JSON.stringify({ ...memory, seed_papers: undefined, evidence_table: undefined }, null, 2)
      : "{}";

    const rawAnalysisPath = memory?.artifacts.analysis_report || ANALYSIS_PATH;
    const analysisPathNormalized = path.normalize(rawAnalysisPath);
    let analysisData: any = {};
    if (fs.existsSync(analysisPathNormalized)) {
      try {
        analysisData = JSON.parse(fs.readFileSync(analysisPathNormalized, "utf-8"));
      } catch {
        analysisData = {};
      }
    }

    const rawDesignPath = memory?.artifacts.design_json || "output/design.json";
    const designPathNormalized = path.normalize(rawDesignPath);
    let designData: any = {};
    if (fs.existsSync(designPathNormalized)) {
      try {
        designData = JSON.parse(fs.readFileSync(designPathNormalized, "utf-8"));
      } catch {
        designData = {};
      }
    }

    const rawIdeaPath = memory?.artifacts.idea_md || "output/idea.md";
    const ideaPathNormalized = path.normalize(rawIdeaPath);
    const ideaContent = fs.existsSync(ideaPathNormalized)
      ? fs.readFileSync(ideaPathNormalized, "utf-8")
      : "";

    const activeProvider = withJournalStyle(ProviderFactory.create(provider, model), journalStyle);
    let citedReferences: any[] = [];

    let manuscriptContent = "";
    let citationIssues: string[] = [];

    const dataProvenance: "user_supplied" | "projected" =
      req.body.data_provenance ||
      analysisData?.data_provenance ||
      memory?.data_provenance ||
      "projected";

    const manuscriptInputs = {
      ideaContent,
      design: designData,
      analysis: analysisData,
      seedPapers: memory?.seed_papers || null,
      evidenceTable: memory?.evidence_table || designData?.evidence_table || null,
      topic: designData?.variables?.dependent || "Akademik Çalışma",
      dataProvenance,
    };

    if (mode === "chunked") {
      // Parça parça LLM ile üretim motoru
      console.log(`PUBLISH: Parça parça (chunked) üretim başlatıldı (Mod: ${dataProvenance})...`);
      const report = await generateManuscriptWithReport(manuscriptInputs, activeProvider);
      manuscriptContent = report.manuscript;
      citationIssues = report.citationIssues;
      citedReferences = report.references;
    } else {
      // Kompakt Tek Çağrılı Üretim Motoru (Referans bölümü entegreli)
      console.log(`PUBLISH: Kompakt tek çağrılı üretim başlatıldı (Mod: ${dataProvenance})...`);
      const isProjected = dataProvenance === "projected";
      const singleReferences = buildReferenceCandidates(manuscriptInputs.seedPapers);

      const prompt = `
Sen USTA sisteminin PUBLISH fazı asistanısın.
Aşağıda verilen proje bellek (project-memory), araştırma tasarımı ve analiz raporu verilerini kullanarak, konuya uygun Türkçe akademik bir ${isProjected ? "çalışma protokolü taslağı" : "IMRAD makalesi"} üret.

${isProjected ? `ÖNEMLİ PROTOKOL KURALLARI (projected modu):
- Metnin EN BAŞINA tek satır şu notu koy: *Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*
- ## Giriş: Yalnızca literatür ve amaç. Bu çalışmanın sonucuna dair geçmiş zamanlı sonuç cümlesi yazma.
- ## Yöntem: Planlanan/gelecek zaman kipinde ("planlanmıştır", "hedeflenmektedir"). design.json'da olmayan operasyonel ayrıntılar yalnızca "[Öneri: ...]" olarak yazılsın. Dahil etme/dışlama kriterleri mantıksal tutarlı olsun (ters kriter yazma). Yer tutucular ([Etik kurul...], [Yazılım...], vb.) YALNIZCA bu bölümde ve her biri en fazla bir kez geçsin.
- "## Bulgular" başlığı KESİNLİKLE KULLANMA. Bunun yerine "## Beklenen Bulgular ve Analiz Planı" başlığını kullan. Bu bölümde HİÇBİR sayısal bulgu/istatistik (p, OR, CI, n=, %, ort±ss) ÜRETME. Tablo 1 hücreleri yalnızca boş şablon ("—") olmalıdır.
- "## Tartışma" yerine "## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar" başlığını kullan. Gelecek/koşul kipi kullan.
- "## Sonuç" yerine "## Sonuç ve Beklenen Katkı" başlığını kullan (100-150 kelime, yalnızca planlananı anlatır).
- Kaynaklar'dan önce tek bir "## Tamamlanması Gereken Bilgiler" listesi üret.
- "Bilgi verilmediğinden değerlendirilememektedir" gibi yapay zeka meta-cümleleri yazma.` : `ÖNEMLİ BULGU KURALLARI (user_supplied modu):
- ## Yöntem: design.json'daki onaylı alanları geçmiş zamanda yaz. Doğrulanmamış her operasyonel ayrıntıyı [Bilgi: ...] yer tutucusuyla belirt. Örneklem büyüklüğü yanına mutlaka "(örneklem büyüklüğü güç hesabı ile doğrulanmadı)" ekle. Güç hesabı gerekçesi uydurmak KESİNLİKLE YASAKTIR.
- ## Bulgular: YALNIZCA kullanıcının analiz raporunda sağladığı gerçek sayıları kullan. Metin içinde [VERİ GİRİLMEDİ] içeren yarım veya bozuk cümleler KESİNLİKLE KURMA. Verilmeyen değişkenler varsa bölümün sonunda tek bir "### Bildirilmeyen Veriler" listesi aç.
- ## Tartışma ve ## Sonuç: Yalnızca kullanıcının verdiği sayısal sonuca dayanan çıkarım yap. "güçlü kanıt", "ilk ciddi kanıt", "klinik olarak önemli", "doza-cevap", "yüksek uyum", "mekanizmayla tutarlı", latans/devamlılık iyileşmesi gibi dayanaksız iddialar KESİNLİKLE YASAKTIR.`}

METADATA VE YER TUTUCU KURALLARI:
Girdilerde bulunmayan detaylar için uydurma bilgi yazma; yer tutucuları sadece Yöntem'de kullan:
- [Etik kurul onay no/tarihi: ...]
- [Yazılım: ...]
- [CONSORT/STROBE uyumu: ...]
- [Ürün markası: ...] (yalnızca fiziksel ürün/cihaz/ilaç/malzeme kullanılıyorsa; dijital, davranışsal ve gözlemsel çalışmalarda kullanma)
- [Güç hesabı: ...]
- [Kappa uyumu: ...]

Önemli Talimatlar:
Senden asla bir JSON objesi veya kod bloğu istemiyorum. Doğrudan ${isProjected ? "*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.* satırının ardından" : ""} ## Giriş başlığıyla başlayan ve sırasıyla ## Yöntem, ${isProjected ? "## Beklenen Bulgular ve Analiz Planı, ## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar, ## Sonuç ve Beklenen Katkı, ## Tamamlanması Gereken Bilgiler" : "## Bulgular, ## Tartışma, ## Sonuç"} bölümlerini içeren SAF MARKDOWN metni üret.

${buildCitationRules(singleReferences.length)}

VERİLER:
0. Doğrulanmış kaynaklar (references):
${JSON.stringify(singleReferences, null, 2)}

1. Proje Belleği (project-memory.json):
${memoryContent}

2. Analiz Raporu:
${JSON.stringify(analysisData, null, 2)}
`;
      const raw = await activeProvider.complete(prompt);
      let singleContent = raw.content.trim();
      singleContent = singleContent
        .replace(/^```(?:markdown|md)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      if (!isProjected) {
        singleContent = enforceUserSuppliedMethodsRules(singleContent, designData);
        singleContent = sanitizeResultsPlaceholders(singleContent);
      }

      // Atıfları doğrula ve kaynakçayı atıf sırasına göre otomatik ekle
      const citations = finalizeCitations(polishManuscript(singleContent), manuscriptInputs.seedPapers);
      citationIssues = citations.issues;
      citedReferences = citations.references;
      manuscriptContent = `${citations.text.trim()}\n\n${citations.referencesSection}`.trim();
    }

    // Atıf denetimi şablondan bağımsızdır: numaralı (Vancouver) sürüm üzerinde yapılır
    const auditSource = manuscriptContent;
    // Seçilen dergi şablonunu uygula (atıf biçimi, kaynakça, başlık numaralandırma)
    manuscriptContent = applyJournalTemplate(manuscriptContent, citedReferences, journalStyle);

    // Adım 3: Dosyayı kaydet
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(outputPath, manuscriptContent, "utf-8");
    // Dergi biçimini sonradan değiştirebilmek için numaralı (Vancouver) temel metin ve kaynak listesi saklanır
    writeStyleBase(dir, { style: journalStyle, base: auditSource, references: citedReferences });

    // Otomatik DOCX de diske kaydet
    try {
      const docxBuffer = await convertMarkdownToDocx(manuscriptContent);
      const docxPath = path.join(dir, "manuscript.docx");
      fs.writeFileSync(docxPath, docxBuffer);
    } catch (docxErr) {
      console.warn("Otomatik DOCX kaydı sırasında uyarı:", docxErr);
    }

    // Denetim (Audit) raporu üret
    const auditReport = auditManuscript(auditSource);
    (auditReport as any).journal_style = journalStyle;
    (auditReport as any).journal_template = JOURNAL_TEMPLATES[journalStyle].label;

    if (citationIssues.length > 0) {
      (auditReport as any).warnings = [...((auditReport as any).warnings || []), ...citationIssues];
    }

    // Provenance doğrulaması yap ve rapora ekle
    const provValidation = validateSectionProvenance(
      auditSource,
      dataProvenance,
      JSON.stringify({ analysis: analysisData, design: designData })
    );

    if (!provValidation.valid && provValidation.warning) {
      if (!(auditReport as any).warnings) {
        (auditReport as any).warnings = [];
      }
      (auditReport as any).warnings.push(provValidation.warning);
    }

    // Belleği güncelle ve faz kilidini kır
    if (memory) {
      memoryManager.write({
        ...memory,
        current_phase: "PUBLISH",
        artifacts: {
          ...memory.artifacts,
          manuscript_md: outputPath,
        },
        audit_report: auditReport,
      });
    }

    await recordPhase({
      projectId: memory?.project_id,
      phase: "PUBLISH",
      provider: provider ?? null,
      content: { content: manuscriptContent, auditReport },
    });

    // Yanıtı dön
    res.json({
      success: true,
      artifact: outputPath,
      content: manuscriptContent,
      auditReport,
      message: "Makale taslağın hazır ve kaydedildi. Sağdaki önizlemede okuyabilir, Düzenle ile değiştirebilirsin."
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// DOCX İndirme / Export Endpoint (POST)
publishRouter.post("/docx", async (req, res) => {
  try {
    const { content } = req.body;
    let mdContent = content;

    if (!mdContent) {
      const memoryManager = new ContextManager(path.normalize(MEMORY_PATH));
      const memory = memoryManager.read();
      const rawPath = memory?.artifacts?.manuscript_md || "output/manuscript.md";
      const normalizedPath = path.normalize(rawPath);
      if (fs.existsSync(normalizedPath)) {
        mdContent = fs.readFileSync(normalizedPath, "utf-8");
      }
    }

    if (!mdContent) {
      res.status(400).json({ error: "Dönüştürülecek makale metni bulunamadı." });
      return;
    }

    const docxBuffer = await convertMarkdownToDocx(mdContent);

    // Diske de kaydet
    const docxPath = "output/manuscript.docx";
    fs.writeFileSync(docxPath, docxBuffer);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("Content-Disposition", 'attachment; filename="manuscript.docx"');
    res.send(docxBuffer);
  } catch (err: any) {
    console.error("DOCX Export Hatası:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Üretilmiş makalenin dergi biçimini (Vancouver / APA 7 / IEEE) yeniden üretim yapmadan değiştirir.
 * Mevcut metin Vancouver (numaralı) biçimdeyse kullanıcının düzenlemeleri korunur ve temel olarak o metin kullanılır;
 * aksi halde üretim sırasında saklanan numaralı temel metin kullanılır.
 */
publishRouter.post("/restyle", async (req, res) => {
  try {
    const journalStyle = resolveJournalStyle(req.body?.journalStyle);
    const fromStyle = resolveJournalStyle(req.body?.fromStyle);
    const current: unknown = req.body?.content;
    const memoryManager = new ContextManager(path.normalize(MEMORY_PATH));
    const memory = memoryManager.read();
    const target = path.normalize(memory?.artifacts?.manuscript_md || "output/manuscript.md");
    const dir = path.dirname(target);
    const stored = readStyleBase(dir);
    if (!stored) {
      res.status(404).json({ error: "Biçim değiştirmek için kayıtlı makale bulunamadı. Makaleyi bir kez yeniden üretin." });
      return;
    }
    const base = fromStyle === "vancouver" && typeof current === "string" && current.trim() ? current : stored.base;
    const content = applyJournalTemplate(base, stored.references, journalStyle);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(target, content, "utf-8");
    writeStyleBase(dir, { style: journalStyle, base, references: stored.references });
    await recordPhase({
      projectId: memory?.project_id,
      phase: "PUBLISH",
      provider: "biçim değişikliği",
      content: { content, journal_style: journalStyle },
    });
    res.json({ content, journalStyle, label: JOURNAL_TEMPLATES[journalStyle].label });
  } catch (err: any) {
    console.error("Biçim değiştirme hatası:", err);
    res.status(500).json({ error: err.message });
  }
});

// Kullanıcının editörde düzenlediği taslağı kaydeder (manuscript.md + veritabanı)
publishRouter.put("/manuscript", async (req, res) => {
  try {
    const { content } = req.body ?? {};
    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "Kaydedilecek metin boş olamaz." });
      return;
    }
    const memoryManager = new ContextManager(path.normalize(MEMORY_PATH));
    const memory = memoryManager.read();
    const target = path.normalize(memory?.artifacts?.manuscript_md || "output/manuscript.md");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf-8");
    await recordPhase({
      projectId: memory?.project_id,
      phase: "PUBLISH",
      provider: "kullanıcı düzenlemesi",
      content: { content, edited_by_user: true },
    });
    res.json({ saved: true, path: target });
  } catch (err: any) {
    console.error("Taslak kaydetme hatası:", err);
    res.status(500).json({ error: err.message });
  }
});

// DOCX İndirme Endpoint (GET)
publishRouter.get("/docx", async (_req, res) => {
  try {
    const memoryManager = new ContextManager(path.normalize(MEMORY_PATH));
    const memory = memoryManager.read();
    const rawPath = memory?.artifacts?.manuscript_md || "output/manuscript.md";
    const normalizedPath = path.normalize(rawPath);

    if (!fs.existsSync(normalizedPath)) {
      res.status(404).json({ error: "manuscript.md bulunamadı. Önce makale üretmelisiniz." });
      return;
    }

    const mdContent = fs.readFileSync(normalizedPath, "utf-8");
    const docxBuffer = await convertMarkdownToDocx(mdContent);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("Content-Disposition", 'attachment; filename="manuscript.docx"');
    res.send(docxBuffer);
  } catch (err: any) {
    console.error("DOCX Export Hatası:", err);
    res.status(500).json({ error: err.message });
  }
});
