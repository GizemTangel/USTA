import { matchJournals } from "../src/journal-matcher";
import { assembleManuscript, validateImradStructure } from "../src/manuscript-assembler";
import { populateImrad } from "../src/imrad-populator";
import {
  formatReferencesSection,
  generateManuscriptSectionBySection,
  validateSectionProvenance,
  hasPastTenseOutcomeClaim,
  hasUnsupportedClaims,
  sanitizeResultsPlaceholders,
  enforceUserSuppliedMethodsRules,
  deduplicateAndCleanPlaceholders,
} from "../src/section-generator";
import { convertMarkdownToDocx } from "../src/docx-exporter";
import { AIProvider } from "@nokta/orchestrator";
import * as fs from "fs";
import * as path from "path";

const mockManuscript = `## Introduction\nGiriş metni.\n\n## Methods\nÖrneklem: {{sample_size}} katılımcı.\n\n## Results\nBulgular: {{primary_finding}}\n\n## Discussion\nTartışma metni.`;

describe("journal-matcher", () => {
  it("implant için doğru dergileri önerir", () => {
    const journals = matchJournals(["implant"]);
    expect(journals.length).toBeGreaterThan(0);
    expect(journals[0].quartile).toBe("Q1");
  });
});

describe("manuscript-assembler", () => {
  const tmpPath = path.join(__dirname, "tmp-manuscript.md");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("manuscript.md oluşturur", () => {
    assembleManuscript(mockManuscript, tmpPath);
    expect(fs.existsSync(tmpPath)).toBe(true);
  });

  it("IMRAD yapısını doğrular (İngilizce standart)", () => {
    expect(validateImradStructure(mockManuscript)).toBe(true);
  });

  it("IMRAD yapısını doğrular (Türkçe ve Çalışma Protokolü modu)", () => {
    const protocolMd = `*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*\n\n# Başlık\n\n## Giriş\n...\n\n## Yöntem\n...\n\n## Beklenen Bulgular ve Analiz Planı\n...\n\n## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar\n...\n\n## Sonuç ve Beklenen Katkı\n...`;
    expect(validateImradStructure(protocolMd)).toBe(true);
  });

  it("eksik bölümde false döner", () => {
    expect(validateImradStructure("## Introduction\n## Methods")).toBe(false);
  });
});

describe("imrad-populator", () => {
  it("template değerlerini doldurur", () => {
    const result = populateImrad(mockManuscript, { sampleSize: 187, primaryFinding: "OR: 2.8" });
    expect(result).toContain("187");
    expect(result).toContain("OR: 2.8");
  });
});

describe("citation-auditor", () => {
  it("eksik atıf ve LaTeX matematik hatalarını bulur", async () => {
    const { CitationAuditor, auditManuscript } = await import("../src");
    const auditor = new CitationAuditor();
    
    // Sorunlu metin testi
    const faultyText = `## Introduction\nBu bir iddiadır [?]. Bazı formüller $x + y = z ve kapatılmamış.`;
    const auditRes = auditor.audit(faultyText);
    expect(auditRes.citationIssues.length).toBe(1);
    expect(auditRes.citationIssues[0].type).toBe("missing_citation");
    expect(auditRes.latexMathIssues.length).toBe(1);
    expect(auditRes.latexMathIssues[0]).toContain("Kapatılmamış LaTeX inline matematik çevreleyicisi");

    // auditManuscript helper fonksiyonu testi
    const helperRes = auditManuscript(faultyText);
    expect(helperRes.citationIssues.length).toBe(1);
  });

  it("sorunsuz metinde hata bulmaz", async () => {
    const { CitationAuditor } = await import("../src");
    const auditor = new CitationAuditor();
    const cleanText = `## Introduction\nBu düzgün bir formüldür $x + y = z$.`;
    const auditRes = auditor.audit(cleanText);
    expect(auditRes.citationIssues.length).toBe(0);
    expect(auditRes.latexMathIssues.length).toBe(0);
  });
});

describe("formatReferencesSection", () => {
  it("seed papers ve evidence table girdilerinden kaynakça bölümü oluşturur", () => {
    const refs = formatReferencesSection({
      seedPapers: [
        {
          title: "Study on ASD and ABA",
          doi: "10.1000/xyz",
          authors: ["Smith J.", "Doe A."],
          year: 2023,
          pmid: "111",
          source: "pubmed" as const,
          verified: true,
        },
      ],
      evidenceTable: [
        {
          study: "Lovaas (1987)",
          finding: "Yoğun ABA eğitimi davranışsal iyileşme sağlar.",
        },
      ],
    });

    expect(refs).toContain("## Kaynaklar");
    expect(refs).toContain("Smith J, Doe A. Study on ASD and ABA. 2023. doi:10.1000/xyz. PMID: 111.");
    // Modelin ürettiği (doğrulanmamış) kanıt tablosu satırları kaynakçaya girmez
    expect(refs).not.toContain("Lovaas (1987)");
  });
});

describe("hasPastTenseOutcomeClaim & validateSectionProvenance", () => {
  it("atıfsız cümlede geçmiş zamanlı sonuç iddiası yakalanır", () => {
    const textWithoutCitation = "Tedavinin erken doğum riskini anlamlı şekilde azalttığı bulunmuştur.";
    const check = hasPastTenseOutcomeClaim(textWithoutCitation);
    expect(check.hasViolation).toBe(true);
    expect(check.violations.length).toBeGreaterThan(0);
  });

  it("başka çalışmaya [n] ile atıf yapan cümleler geçmiş zamanlı sonuç içerse bile muaf tutulur", () => {
    const textWithCitation = "Smith ve ark. [1] tarafından yapılan çalışmada tedavinin riski anlamlı şekilde azalttığı bulunmuştur.";
    const check = hasPastTenseOutcomeClaim(textWithCitation);
    expect(check.hasViolation).toBe(false);
  });

  it("projected modda sayısal istatistik (p, OR, CI, n=, ±) içerirse hata döner", () => {
    const badText = "Regresyon modelinde OR=2.45, %95 CI [1.12, 4.30] ve p < 0.05 olarak hesaplanmıştır (n=120, ortalama 45.2 ± 3.4).";
    const res = validateSectionProvenance(badText, "projected");
    expect(res.valid).toBe(false);
    expect(res.issues.length).toBeGreaterThan(0);
    expect(res.warning).toBeDefined();
  });

  it("projected modda sayı içermeyen planlama metnini ve '—' şablonunu onaylar", () => {
    const goodProtocol = "## Beklenen Bulgular ve Analiz Planı\nKatılımcıların demografik özellikleri lojistik regresyon modeli ile analiz edilmesi planlanmıştır.\n| Değişken | Sayı | Yüzde |\n|---|---|---|\n| Grup A | — | — |";
    const res = validateSectionProvenance(goodProtocol, "projected");
    expect(res.valid).toBe(true);
    expect(res.issues.length).toBe(0);
  });

  it("user_supplied modda analiz raporunda olmayan uydurma sayılar tespit edilirse uyarı verir", () => {
    const textWithFakeNumbers = "Bulgularda p=0.01 ve 888 hastanın 777 tanesinde yanıt gözlendi.";
    const allowedContext = JSON.stringify({ analysis: { interpretation: "OR: 1.5, n=100" } });
    const res = validateSectionProvenance(textWithFakeNumbers, "user_supplied", allowedContext);
    expect(res.valid).toBe(false);
    expect(res.issues.length).toBeGreaterThan(0);
    expect(res.warning).toContain("888");
  });

  it("user_supplied modda dayanaksız iddialar (güçlü kanıt, doza-cevap, latans vb.) tespit edilirse uyarı verir", () => {
    const badDiscussion = "## Tartışma\nBu sonuçlar güçlü kanıt sunmakta olup doza-cevap ilişkisini ve latans iyileşmesini ortaya koymaktadır.";
    const res = validateSectionProvenance(badDiscussion, "user_supplied");
    expect(res.valid).toBe(false);
    expect(res.issues.length).toBeGreaterThan(0);
    expect(res.warning).toContain("güçlü kanıt");
    expect(res.warning).toContain("doza-cevap");
    expect(res.warning).toContain("latans");
  });
});

describe("hasUnsupportedClaims (Aşama 1c Kural 3)", () => {
  it("yasaklı kalıpları (güçlü kanıt, ilk ciddi kanıt, klinik olarak önemli, doza-cevap, yüksek uyum, mekanizmayla tutarlı, latans, devamlılık) yakalar", () => {
    const textWithClaims = "Bu çalışma ilk ciddi kanıt niteliğindedir. Bulgular klinik olarak önemli bulunmuş ve yüksek uyum ile mekanizmayla tutarlı devamlılık artışı göstermiştir.";
    const check = hasUnsupportedClaims(textWithClaims);
    expect(check.hasViolation).toBe(true);
    expect(check.violations.length).toBeGreaterThanOrEqual(4);
  });

  it("yalnızca verinin doğrudan desteklediği temkinli ifadeleri onaylar", () => {
    const cleanDiscussion = "Bulgular değişkenler arasında istatistiksel olarak anlamlı bir ilişkiye işaret etmektedir. Ancak nedensellik çıkarımı yapılamamaktadır.";
    const check = hasUnsupportedClaims(cleanDiscussion);
    expect(check.hasViolation).toBe(false);
    expect(check.violations.length).toBe(0);
  });
});

describe("enforceUserSuppliedMethodsRules (Aşama 1c Kural 1 & 2)", () => {
  it("sample_size için '(örneklem büyüklüğü güç hesabı ile doğrulanmadı)' ekler", () => {
    const methods = "Çalışmaya toplam 240 katılımcı dahil edildi. Veriler SPSS ile incelendi.";
    const result = enforceUserSuppliedMethodsRules(methods, { sample_size: 240 });
    expect(result).toContain("240 katılımcı (örneklem büyüklüğü güç hesabı ile doğrulanmadı)");
  });

  it("'Güç hesabına dayanmaktadır' gibi uydurma gerekçeleri kaldırır ve [Öneri: ...] etiketlerini [Bilgi: ...] yer tutucusuna çevirir", () => {
    const methods = "Örneklem büyüklüğü güç hesabına dayanmaktadır. Dahil edilme kriteri [Öneri: 18-65 yaş] olarak belirlendi.";
    const result = enforceUserSuppliedMethodsRules(methods);
    expect(result).not.toContain("güç hesabına dayanmaktadır");
    expect(result).toContain("[Bilgi: güç hesabı belirtilmedi]");
    expect(result).not.toContain("[Öneri: 18-65 yaş]");
    expect(result).toContain("[Bilgi: 18-65 yaş doğrulanmadı]");
  });
});

describe("sanitizeResultsPlaceholders (Aşama 1c Kural 4)", () => {
  it("[VERİ GİRİLMEDİ] dolu yarım cümleleri temizler ve tek bir Bildirilmeyen Veriler listesi açar", () => {
    const rawResults = "## Bulgular\nModelde OR=2.45 (p=0.004) olarak saptandı. Hastaların tamamlama oranı göstermişti ki [VERİ GİRİLMEDİ]. Yan etki yüzdesi [VERİ GİRİLMEDİ] bulundu.";
    const cleaned = sanitizeResultsPlaceholders(rawResults);
    expect(cleaned).not.toContain("göstermişti ki [VERİ GİRİLMEDİ]");
    expect(cleaned).toContain("OR=2.45 (p=0.004)");
    expect(cleaned).toContain("### Bildirilmeyen Veriler");
    expect(cleaned).toContain("Kullanıcı tarafından veri girilmedi");
  });
});

describe("formatReferencesSection — doğrulanmamış kanıt tablosu", () => {
  it("modelin ürettiği kanıt tablosu satırlarını ve [Öneri: ...] etiketlerini kaynakçaya taşımaz", () => {
    const refs = formatReferencesSection({
      evidenceTable: [
        { study: "Jones et al. (2021)", finding: "[Öneri: OR=1.85 anlamlı etki]" },
        { study: "Brown et al. (2020)", finding: "Klasik kontrollü çalışma bulgusu." },
      ],
    });
    expect(refs).not.toContain("[Öneri: OR=1.85");
    expect(refs).not.toContain("Jones et al.");
    expect(refs).toContain("Doğrulanmış kaynak bulunamadı");
  });
});

describe("deduplicateAndCleanPlaceholders", () => {
  it("yer tutucuları yalnızca Yöntem'de tutar, yinelenenleri tekilleştirir ve diğer bölümlerden temizler", () => {
    const methods = "Metodoloji: [Yazılım: SPSS 26] kullanılacaktır. Analizde [Yazılım: R 4.0] ve [Etik kurul onay no/tarihi: ...] yer almaktadır. Bilgi verilmediğinden değerlendirilememektedir.";
    const others = {
      intro: "Giriş: [Etik kurul onay no/tarihi: ...] alınması hedeflenmektedir.",
      results: "Beklenen Bulgular: [Yazılım: SPSS] ile test edilecektir.",
    };

    const res = deduplicateAndCleanPlaceholders(methods, others);

    // Yöntem içinde Yazılım en fazla bir kez geçer
    const yazilimMatches = res.cleanedMethods.match(/\[Yazılım:[^\]]*\]/g);
    expect(yazilimMatches?.length).toBe(1);
    expect(res.cleanedMethods).toContain("[Etik kurul");

    // Diğer bölümlerde yer tutucu kalmaz
    expect(res.cleanedOthers.intro).not.toContain("[Etik kurul");
    expect(res.cleanedOthers.results).not.toContain("[Yazılım");

    // Meta-cümle temizlenir
    expect(res.cleanedMethods).not.toContain("Bilgi verilmediğinden değerlendirilememektedir");

    // Checklist üretilir
    expect(res.checklist).toContain("## Tamamlanması Gereken Bilgiler");
  });
});

describe("generateManuscriptSectionBySection (Aşama 1b Protokol ve Sızıntı Koruması)", () => {
  const dummyProvider: AIProvider = {
    name: "mock",
    complete: jest.fn().mockImplementation(async (prompt: string) => {
      if (prompt.includes("## Giriş")) {
        return { content: "## Giriş\nBu araştırma konusunun kuramsal çerçevesi ve amacı ele alınmıştır." };
      }
      if (prompt.includes("## Yöntem")) {
        return {
          content: "## Yöntem\nÇalışma kesitsel olarak planlanmıştır. [Etik kurul onay no/tarihi: ...], [Yazılım: ...] ve [Öneri: 18-65 yaş] dahil edilmiştir.",
        };
      }
      if (prompt.includes("## Beklenen Bulgular ve Analiz Planı") || prompt.includes("## Bulgular")) {
        if (prompt.includes("ÖNEMLİ DÜZELTME UYARISI")) {
          return { content: "## Beklenen Bulgular ve Analiz Planı\nTablo 1 hücreleri boş şablondur (—). Veriler analiz edilecektir." };
        }
        if (prompt.includes("Beklenen Bulgular")) {
          // İlk seferde p değeri sızıntısı simüle et
          return { content: "## Beklenen Bulgular ve Analiz Planı\nBulgularda p < 0.05 beklenmektedir." };
        }
        return { content: "## Bulgular\nBulgularda OR=2.1 [VERİ GİRİLMEDİ] tespit edilmiştir." };
      }
      if (prompt.includes("## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar")) {
        return {
          content: "## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar\nBu protokolün literatüre metodolojik katkı sağlaması beklenmektedir.",
        };
      }
      if (prompt.includes("## Tartışma")) {
        return {
          content: "## Tartışma\nBulgular literatür ile uyumludur.",
        };
      }
      if (prompt.includes("## Sonuç ve Beklenen Katkı")) {
        return {
          content: "## Sonuç ve Beklenen Katkı\nBu çalışma protokolünün hayata geçirilmesiyle erken doğum risk faktörlerinin netleştirilmesi hedeflenmektedir.",
        };
      }
      if (prompt.includes("## Sonuç")) {
        return {
          content: "## Sonuç\nÇalışma başarıyla tamamlanmıştır.",
        };
      }
      return { content: "Akademik metin..." };
    }),
  };

  it("dataProvenance 'projected' iken protokol başlıklarını ve metin sonu tamamlanması gereken bilgileri üretir", async () => {
    const result = await generateManuscriptSectionBySection(
      {
        ideaContent: "Fikir",
        design: { study_design: "kesitsel" },
        analysis: {},
        dataProvenance: "projected",
      },
      dummyProvider
    );

    // 1. En başta tek satır italik not
    expect(result.startsWith("*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*")).toBe(true);

    // 2. Başlıklar: Beklenen Bulgular, Beklenen Katkı, Sonuç ve Beklenen Katkı
    expect(result).toContain("## Beklenen Bulgular ve Analiz Planı");
    expect(result).toContain("## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar");
    expect(result).toContain("## Sonuç ve Beklenen Katkı");

    // 3. Retry sonrası p < 0.05 temizlenmiş olmalı
    expect(result).not.toContain("p < 0.05");
    expect(result).toContain("Tablo 1 hücreleri boş şablondur (—)");

    // 4. Metin sonunda Kaynaklar'dan önce Tamamlanması Gereken Bilgiler yer alır
    expect(result).toContain("## Tamamlanması Gereken Bilgiler");
    expect(result).toContain("## Kaynaklar");
    expect(result.indexOf("## Tamamlanması Gereken Bilgiler")).toBeLessThan(result.indexOf("## Kaynaklar"));
  });

  it("dataProvenance 'user_supplied' iken standart IMRAD başlıkları üretir", async () => {
    const result = await generateManuscriptSectionBySection(
      {
        ideaContent: "Fikir",
        design: { study_design: "kesitsel" },
        analysis: { data_provenance: "user_supplied", primary_finding: "OR=2.1" },
        dataProvenance: "user_supplied",
      },
      dummyProvider
    );

    expect(result.startsWith("*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*")).toBe(false);
    expect(result).toContain("## Bulgular");
    expect(result).toContain("## Tartışma");
    expect(result).toContain("## Sonuç");
    expect(result).not.toContain("## Tamamlanması Gereken Bilgiler");
    expect(result).toContain("### Bildirilmeyen Veriler");
    expect(result).not.toContain("[VERİ GİRİLMEDİ] tespit edilmiştir");
  });
});

describe("convertMarkdownToDocx", () => {
  it("markdown metnini geçerli bir DOCX binary buffer'a dönüştürür", async () => {
    const md = `# Çalışma Başlığı\n\n## Giriş\nBu bir **kalın metin** ve *italik metin* içeren paragraftır.\n\n- Madde 1\n- Madde 2\n\n## Kaynaklar\n1. Kaynak referansı.`;
    const buffer = await convertMarkdownToDocx(md);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(100);
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
  });

  it("yeni tek satır italik protokol notunu, yer tutucuları ve Tamamlanması Gereken Bilgiler bölümünü sorunsuz DOCX'e dönüştürür", async () => {
    const protocolMd = `*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*\n\n# Klinik Çalışma Başlığı\n\n## Yöntem\n[Etik kurul onay no/tarihi: ...] alınması planlanmıştır. [Yazılım: ...] kullanılacaktır.\n[Öneri: 18-65 yaş aralığı]\n\n## Beklenen Bulgular ve Analiz Planı\nTablo 1 şablonu (—).\n\n## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar\nKatkı sağlaması beklenmektedir.\n\n## Sonuç ve Beklenen Katkı\nProtokol ile hedeflenmektedir.\n\n## Tamamlanması Gereken Bilgiler\n- Etik kurul onayı\n\n## Kaynaklar\n1. Ref 1`;
    const buffer = await convertMarkdownToDocx(protocolMd);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(200);
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
  });
});

describe("Hata düzeltmeleri — denetim skoru, DOCX tablo ve başlık", () => {
  const { CitationAuditor } = require("../src/citation-auditor");
  const { convertMarkdownToDocx, isTableSeparator, splitTableRow } = require("../src/docx-exporter");
  const { buildManuscriptTitle } = require("../src/section-generator");

  it("Türkçe başlıklı makalede tutarlılık skoru 95 olur", () => {
    const report = new CitationAuditor().audit("## Giriş\nx\n## Yöntem\ny\n## Bulgular\nz\n");
    expect(report.hypothesisResultConsistencyScore).toBe(95);
  });

  it("Markdown tablo satırlarını ayrıştırır", () => {
    expect(splitTableRow("| Değişken | Grup A |")).toEqual(["Değişken", "Grup A"]);
    expect(isTableSeparator("|---|:---:|")).toBe(true);
    expect(isTableSeparator("| a | b |")).toBe(false);
  });

  it("tablolu Markdown'ı DOCX'e çevirir ve ham boru karakteri bırakmaz", async () => {
    // fflate, docx kütüphanesinin kendi bağımlılığıdır
    const { unzipSync, strFromU8 } = require("fflate");
    const buf = await convertMarkdownToDocx("## Tablo 1\n\n| Değişken | Grup A |\n|---|---|\n| Yaş | — |\n");
    const xml = strFromU8(unzipSync(new Uint8Array(buf))["word/document.xml"]);
    expect(xml).toContain("<w:tbl>");
    expect(xml).not.toContain("| Yaş |");
  });

  it("başlıkta ham çalışma deseni değeri yerine okunabilir karşılığı kullanır", () => {
    const title = buildManuscriptTitle(
      { design: { study_design: "randomize_kontrollu", variables: { dependent: "ÜSYE sıklığı", independent: ["D vitamini"] } } },
      "projected"
    );
    expect(title).toBe("# D vitamini ile ÜSYE sıklığı İlişkisi: Randomize Kontrollü Çalışma (Çalışma Protokolü)");
    expect(title).not.toContain("randomize_kontrollu");
  });
});

describe("Kaynakça — mock kaynak filtresi ve Vancouver", () => {
  const { formatReferencesSection } = require("../src/section-generator");
  it("mock seed_papers kaynakçaya girmez, PubMed kayıtları Vancouver biçiminde girer", () => {
    const text = formatReferencesSection({
      seedPapers: [
        { title: "Prior study on vitamini and outcomes", doi: "10.1000/xyz123", authors: ["Smith J."], year: 2023, source: "mock", verified: false },
        { title: "Real paper", authors: ["Martineau AR"], year: 2017, journal_abbrev: "BMJ", volume: "356", pages: "i6583", doi: "10.1136/bmj.i6583", pmid: "28202713", source: "pubmed", verified: true },
      ],
    });
    expect(text).not.toContain("10.1000/xyz123");
    expect(text).toContain("1. Martineau AR. Real paper. BMJ. 2017;356:i6583. doi:10.1136/bmj.i6583. PMID: 28202713.");
  });
});

describe("planlanan anlamlılık eşiği", () => {
  it("'Anlamlılık düzeyi p<0.05' ifadesi sonuç iddiası sayılmaz", () => {
    const { validateSectionProvenance } = require("../src/section-generator");
    const res = validateSectionProvenance("Verilerin analizinde t-testi kullanılacaktır. Anlamlılık düzeyi p<0.05 olarak kabul edilecektir.", "projected");
    expect(res.issues.join(" ")).not.toContain("p-değeri");
    const bad = validateSectionProvenance("Gruplar arasında fark bulundu (p=0.003).", "projected");
    expect(bad.issues.join(" ")).toContain("p-değeri");
  });
});

describe("Tamamlanması Gereken Bilgiler", () => {
  it("sabit şablon yerine metinde kalan yer tutuculardan üretilir", () => {
    const { buildCompletionChecklist } = require("../src/section-generator");
    const list = buildCompletionChecklist("### Müdahale\nUygulanacak doz [Öneri: günlük 1000 IU] olacaktır. [Yazılım: ...] Uygulanacak doz [Öneri: günlük 1000 IU]");
    expect(list).toContain("İstatistiksel analiz yazılımı");
    // Öneriler eksik bilgi değildir: tek tek listelenmez, sayısı belirtilir.
    // Editördeki "Sıradaki öneri (N)" ile aynı olması için her geçiş ayrı sayılır (aynı öneri iki yerde = 2)
    expect(list).not.toContain("günlük 1000 IU");
    expect(list).toContain("2 önerilen değer");
    expect(list).not.toContain("STROBE");
  });
  it("kalıp maddeleri yalnızca metinde karşılığı varsa ekler", () => {
    const { buildCompletionChecklist } = require("../src/section-generator");
    const obs = buildCompletionChecklist("Etik kurul onayı [Etik kurul onay no/tarihi: ...] alınacaktır. [Varsayım: tek merkez]");
    expect(obs).not.toContain("ClinicalTrials");
    expect(obs).not.toContain("ürün");
    expect(obs).toContain("Tek merkez");
    const rct = buildCompletionChecklist("[Ürün markası: ...] cihaz", { interventional: true });
    expect(rct).toContain("ClinicalTrials");
    expect(rct).toContain("marka, model");
  });
  it("aynı varsayımın kısa ve uzun biçimini tek maddede birleştirir", () => {
    const { buildCompletionChecklist } = require("../src/section-generator");
    const list = buildCompletionChecklist(
      "[Varsayım: çalışma yeri ve merkez sayısı tasarım aşamasında belirlenecektir] ... [Varsayım: Çalışma yeri tasarım aşamasında belirlenecektir.] [Varsayım: tek merkez]"
    );
    expect(list).toContain("Çalışma yeri ve merkez sayısı");
    expect(list.match(/Çalışma yeri/g)!.length).toBe(1);
    expect(list).toContain("Tek merkez");
  });
});
