import { polishManuscript, findMissingTableTemplates, abstractWordCount } from "./manuscript-polish";
import { AIProvider, decodeHtmlEntities } from "@nokta/orchestrator";
import { buildCitationRules, buildReferenceCandidates, finalizeCitations, formatReferenceList, getVerifiedPapers } from "./citation-manager";

export interface ManuscriptInputs {
  ideaContent?: string | null;
  design?: any;
  analysis?: any;
  seedPapers?: Array<{
    title: string;
    doi?: string;
    authors?: string[];
    year?: number;
    citations?: number;
    pmid?: string;
    journal?: string;
    journal_abbrev?: string;
    volume?: string;
    issue?: string;
    pages?: string;
    abstract?: string;
    source?: "pubmed" | "mock";
    verified?: boolean;
  }> | null;
  evidenceTable?: Array<{
    study: string;
    sampleSize?: number;
    design?: string;
    independentVariables?: string[];
    dependentVariable?: string;
    finding?: string;
  }> | null;
  topic?: string;
  dataProvenance?: "user_supplied" | "projected";
}

export interface ValidationResult {
  valid: boolean;
  issues: string[];
  warning?: string;
}

/** Türkçe/İngilizce akademik kısaltmaları (ve ark., vd., et al., ör., vb., bkz.) bölmeden cümlelere ayırır */
export function splitSentencesTr(text: string): string[] {
  const ABBR = /\b(ve ark|vd|et al|ör|vb|bkz|yy|Dr|Prof|Doç|vs|cf|e\.g|i\.e)\./gi;
  const protectedText = text.replace(ABBR, (m) => m.slice(0, -1) + "\u0001");
  return protectedText.split(/(?<=[.!?\n])\s+/).map((x) => x.replace(/\u0001/g, "."));
}

/**
 * Protokol modunda bu çalışmanın sonucu gibi yazılmış geçmiş zamanlı sonuç ifadelerini tarar.
 * Başka çalışmaya [n] ile atıf yapan cümleler hariç tutulur.
 */
export function hasPastTenseOutcomeClaim(text: string): { hasViolation: boolean; violations: string[] } {
  // Cümlelere böl ("ve ark.", "et al." gibi kısaltmalardaki nokta cümle sonu sayılmaz)
  const sentences = splitSentencesTr(text);
  const violations: string[] = [];

  const forbiddenPatterns = [
    /bulunmuştur/i,
    /göstermiştir/i,
    /doğrulanmıştır/i,
    /elde\s+edilen\s+bulgular/i,
    /anlamlı\s+şekilde\s+azalttığı/i,
    /tespit\s+edilmiştir/i,
    /saptanmıştır/i,
    /ortaya\s+koymuştur/i,
    /kanıtlanmıştır/i,
    /anlamlı\s+(?:fark|artış|azalış)\s+(?:gözlenmiştir|bulunmuştur)/i,
  ];

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    // Başka çalışmaya [n] ile atıf yapan cümleler hariç
    const hasCitation =
      /\[(?:\d+(?:\s*,\s*\d+)*|[A-Za-zçğıöşüÇĞİÖŞÜ\s]+,?\s*\d{4})\]/.test(trimmed) ||
      /\b(?:et\s+al\.|ve\s+ark\.)/i.test(trimmed);

    if (hasCitation) {
      continue; // literatür atıflı cümleler muaf
    }

    for (const pat of forbiddenPatterns) {
      if (pat.test(trimmed)) {
        violations.push(`"${trimmed.substring(0, 100)}..." (${pat.source})`);
        break;
      }
    }
  }

  return {
    hasViolation: violations.length > 0,
    violations,
  };
}

/**
 * user_supplied modunda verinin doğrudan desteklemediği dayanaksız çıkarımları ve iddiaları tarar.
 */
export function hasUnsupportedClaims(text: string): { hasViolation: boolean; violations: string[] } {
  const sentences = splitSentencesTr(text);
  const violations: string[] = [];

  const forbiddenClaimPatterns = [
    { name: "güçlü kanıt", regex: /güçlü\s+kanıt/i },
    { name: "ilk ciddi kanıt", regex: /ilk\s+ciddi\s+kanıt/i },
    { name: "klinik olarak önemli", regex: /klinik\s+olarak\s+önemli/i },
    { name: "doza-cevap", regex: /(?:doza?-cevap|doz-yanıt)/i },
    { name: "yüksek uyum", regex: /yüksek\s+uyum/i },
    { name: "mekanizmayla tutarlı", regex: /mekanizmayla\s+tutarlı/i },
    { name: "latans/devamlılık iyileşme iddiası", regex: /\b(?:latans|devamlılık)\b/i },
  ];

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    for (const pat of forbiddenClaimPatterns) {
      if (pat.regex.test(trimmed)) {
        violations.push(`"${trimmed.substring(0, 100)}..." (${pat.name})`);
      }
    }
  }

  return {
    hasViolation: violations.length > 0,
    violations,
  };
}

/**
 * Bulgular bölümünde [VERİ GİRİLMEDİ] içeren yarım veya bozuk cümleleri temizler;
 * Verilmeyen değişkenleri tek bir "### Bildirilmeyen Veriler" listesine dönüştürür.
 */
export function sanitizeResultsPlaceholders(text: string): string {
  if (!text.includes("[VERİ GİRİLMEDİ]")) {
    return text;
  }

  // Cümle cümle böl
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  const cleanSentences: string[] = [];
  const unprovidedMentions: string[] = [];

  for (const s of sentences) {
    if (s.includes("[VERİ GİRİLMEDİ]")) {
      const cleanedPhrase = s.replace(/\[VERİ GİRİLMEDİ\]/g, "").replace(/[.,;:]/g, "").trim();
      if (cleanedPhrase) {
        unprovidedMentions.push(cleanedPhrase.substring(0, 60));
      }
    } else {
      cleanSentences.push(s);
    }
  }

  let cleaned = cleanSentences.join(" ").trim();

  if (!cleaned.includes("### Bildirilmeyen Veriler")) {
    cleaned += `\n\n### Bildirilmeyen Veriler\n`;
    if (unprovidedMentions.length > 0) {
      const uniqueMentions = Array.from(new Set(unprovidedMentions));
      uniqueMentions.forEach((m) => {
        cleaned += `- ${m}: Kullanıcı tarafından veri girilmedi\n`;
      });
    } else {
      cleaned += `- Yan etki oranı, tamamlama oranı ve alt grup analizleri: Kullanıcı tarafından veri girilmedi\n`;
    }
  }

  return cleaned.trim();
}

/**
 * Yöntem bölümünde user_supplied kurallarını denetler ve zorunlu kılar:
 * - "Güç hesabına dayanmaktadır" gibi uydurma gerekçeleri kaldırır
 * - sample_size yanına "(örneklem büyüklüğü güç hesabı ile doğrulanmadı)" ekler
 * - [Öneri: ...] etiketlerini [Bilgi: ... doğrulanmadı] yer tutucularına çevirir
 */
export function enforceUserSuppliedMethodsRules(methodsText: string, design?: any): string {
  let cleaned = methodsText;

  // 1. "Güç hesabına dayanmaktadır" gibi uydurma gerekçeleri kaldır
  cleaned = cleaned.replace(/güç\s+hesabına\s+dayanmaktadır[.,;]?/gi, "[Bilgi: güç hesabı belirtilmedi].");
  cleaned = cleaned.replace(/güç\s+analizi\s+(?:ile\s+hesaplanmıştır|yapılmıştır)[.,;]?/gi, "[Bilgi: güç hesabı belirtilmedi].");

  // 2. sample_size için "güç hesabı ile doğrulanmadı" notunun varlığını kontrol et
  if (!cleaned.includes("güç hesabı ile doğrulanmadı")) {
    if (design?.sample_size && cleaned.includes(String(design.sample_size))) {
      cleaned = cleaned.replace(
        new RegExp(`(${design.sample_size}(?:\\s*(?:katılımcı|hasta|birey|örneklem))?)`, "i"),
        `$1 (örneklem büyüklüğü güç hesabı ile doğrulanmadı)`
      );
    } else {
      cleaned += `\n\n*(Not: Belirtilen örneklem büyüklüğü güç hesabı ile doğrulanmadı).*`;
    }
  }

  // 3. [Öneri: ...] etiketlerini [Bilgi: ...] yer tutucularına çevir
  cleaned = cleaned.replace(/\[Öneri:\s*([^\]]+)\]/g, "[Bilgi: $1 doğrulanmadı]");

  return cleaned.trim();
}

export function validateSectionProvenance(
  sectionText: string,
  mode: "user_supplied" | "projected",
  allowedContext?: string
): ValidationResult {
  const issues: string[] = [];

  if (mode === "projected") {
    // 1. Sayısal istatistik kalıpları kontrolü (p, OR, CI, n=, ±)
    const statPatterns = [
      { name: "p-değeri", regex: /p\s*[<=>]/i },
      { name: "OR (Odds Ratio)", regex: /\bOR\b(?:\s*[:=]|\s*\(|\s*\d)/i },
      { name: "CI (Güven Aralığı)", regex: /\bCI\b(?:\s*[:=]|\s*\[|\s*\d)/i },
      { name: "n= (Örneklem)", regex: /n\s*=/i },
      { name: "± (Standart Sapma)", regex: /±/ },
    ];

    // Planlanan anlamlılık eşiği ("Anlamlılık düzeyi p<0.05 olarak kabul edilecektir") bir sonuç değildir
    const statText = sectionText
      .replace(/[^.\n]*(?:anlaml[ıi]l[ıi]k|önemlilik)\s+düzeyi[^.\n]*p\s*[<≤]\s*0?[.,]0[15][^.\n]*\.?/gi, "")
      .replace(/p\s*[<≤]\s*0?[.,]0[15]\s*(?:olarak|düzeyinde|kabul)/gi, "");
    for (const pat of statPatterns) {
      if (pat.regex.test(statText)) {
        issues.push(`${pat.name} kalıbı (${pat.regex.source})`);
      }
    }

    // 2. Geçmiş zamanlı sonuç iddiaları kontrolü ([n] atıflı cümleler hariç)
    const claimCheck = hasPastTenseOutcomeClaim(sectionText);
    if (claimCheck.hasViolation) {
      issues.push(...claimCheck.violations);
    }

    return {
      valid: issues.length === 0,
      issues,
      warning:
        issues.length > 0
          ? `Bu metin veri içermeyen bir çalışma protokolü taslağıdır; ancak doğrulanmamış sayısal/geçmiş zamanlı sonuç ifadeleri tespit edilmiştir: ${issues.join("; ")}.`
          : undefined,
    };
  } else {
    // user_supplied modda bölümdeki sayılar kullanıcı girdisi/analysis-report içinde yoksa uyarı ver
    if (allowedContext) {
      const cleaned = sectionText.replace(/\[\d+\]/g, "");
      const foundNumbers = cleaned.match(/\b\d+(?:[.,]\d+)?\b/g) || [];
      const allowedNumbers = new Set(allowedContext.match(/\b\d+(?:[.,]\d+)?\b/g) || []);

      const unverified: string[] = [];
      for (const num of foundNumbers) {
        if (["1", "2", "3", "4", "5", "6", "95"].includes(num)) continue;
        if (!allowedNumbers.has(num)) {
          unverified.push(num);
        }
      }

      const uniqueUnverified = Array.from(new Set(unverified));
      if (uniqueUnverified.length > 0) {
        issues.push(`Analiz raporunda veya girdide bulunmayan sayılar: ${uniqueUnverified.join(", ")}`);
      }
    }

    // Dayanaksız çıkarım ve iddia kontrolü (güçlü kanıt, doza-cevap, latans vb.)
    const unsupportedCheck = hasUnsupportedClaims(sectionText);
    if (unsupportedCheck.hasViolation) {
      issues.push(...unsupportedCheck.violations);
    }

    return {
      valid: issues.length === 0,
      issues,
      warning:
        issues.length > 0
          ? `Analiz raporunda veya kullanıcı girdisinde bulunmayan sayısal değerler veya doğrulanmamış iddialar tespit edildi: ${issues.join("; ")}`
          : undefined,
    };
  }
}

/**
 * Yer tutucuları yalnızca Yöntem'de ve her birini en fazla bir kez tutar;
 * Diğer bölümlerden temizler ve metin sonu için tek bir tamamlanması gereken bilgiler listesi üretir.
 */
/**
 * Metinde kalan [Öneri: ...], [Varsayım: ...], [Etik kurul ...], [Yazılım: ...] vb. yer tutuculardan
 * tekilleştirilmiş bir "Tamamlanması Gereken Bilgiler" listesi üretir.
 */
export function buildCompletionChecklist(text: string, opts: { interventional?: boolean } = {}): string {
  const missing: string[] = [];
  const assumptions: string[] = [];
  const seen = new Set<string>();
  const cap = (t: string) => t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1);
  const add = (list: string[], item: string) => {
    const key = item.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push(cap(item.trim()));
  };

  // 1) Gerçekten eksik olan bilgiler: metinde "..." ile boş bırakılmış yer tutucular
  for (const m of text.matchAll(/\[([^\]\[:]{2,60}):\s*(?:\.\.\.|…)\s*\]/g)) {
    const label = m[1].trim();
    const l = label.toLowerCase();
    if (l.startsWith("etik")) add(missing, "Etik kurul onay numarası ve tarihi");
    else if (l.startsWith("yazılım")) add(missing, "İstatistiksel analiz yazılımı ve sürümü");
    else if (/marka|ürün|cihaz|üretici/.test(l)) add(missing, "Kullanılacak ürün/cihazın marka, model ve üretici bilgisi");
    else if (l.startsWith("kappa")) add(missing, "Değerlendiriciler arası uyum (Kappa) hedefi");
    else if (l.startsWith("tamamlama")) add(missing, "Beklenen takip tamamlama oranı");
    else add(missing, label);
  }
  // 2) Doğrulanması gereken varsayımlar (kullanıcının vermediği, modelin varsaydığı bilgiler)
  for (const m of text.matchAll(/\[Varsayım:\s*([^\]]+)\]/g)) add(assumptions, m[1].replace(/\s*doğrulanmadı\s*$/i, ""));
  // Aynı varsayımın kısa/uzun biçimleri (ör. "çalışma yeri ..." ve "çalışma yeri ve merkez sayısı ...")
  // tek maddede birleştirilir: kelimeleri diğerinin içinde tamamen geçen madde atılır
  const words = (t: string) => new Set(t.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean));
  const dedupedAssumptions = assumptions.filter((a, i) => {
    const wa = words(a);
    return !assumptions.some((b, j) => {
      if (i === j) return false;
      const wb = words(b);
      const subset = [...wa].every((w) => wb.has(w));
      return subset && (wb.size > wa.size || (wb.size === wa.size && j < i));
    });
  });
  assumptions.splice(0, assumptions.length, ...dedupedAssumptions);
  if (!seen.has("etik kurul onay numarası ve tarihi") && /etik kurul/i.test(text)) add(missing, "Etik kurul onay numarası ve tarihi");
  if (opts.interventional) add(missing, "Klinik çalışma kaydı (ör. ClinicalTrials.gov) numarası");

  // 3) [Öneri] işaretli değerler eksik değildir, önerilmiş değerlerdir: tek tek listelenmez, sayısı belirtilir.
  // Sayı, editördeki "Sıradaki öneri (N)" ile aynı olsun diye her geçiş ayrı sayılır.
  const proposals = Array.from(text.matchAll(/\[Öneri:\s*([^\]]+)\]/g)).length;

  if (missing.length === 0 && assumptions.length === 0 && proposals === 0) return "";
  const out = ["## Tamamlanması Gereken Bilgiler", ""];
  if (missing.length) {
    out.push("Protokol uygulamaya geçirilmeden önce şu bilgilerin eklenmesi gerekir:", ...missing.map((i) => `- ${i}`), "");
  }
  if (assumptions.length) {
    out.push("Şu varsayımların doğrulanması gerekir:", ...assumptions.map((i) => `- ${i}`), "");
  }
  if (proposals) {
    out.push(`Metinde [Öneri] ile işaretlenmiş ${proposals} önerilen değer bulunmaktadır; her birini onaylayın veya kendi kararınızla değiştirin.`);
  }
  return out.join("\n").trim();
}

export function deduplicateAndCleanPlaceholders(
  methodsText: string,
  otherSections: { [key: string]: string },
  opts: { interventional?: boolean } = {}
): { cleanedMethods: string; cleanedOthers: { [key: string]: string }; checklist: string } {
  // Meta-cümleleri temizle ("Bilgi verilmediğinden değerlendirilememektedir", vb.)
  const metaRegex = /(?:Bilgi\s+verilmediğinden\s+değerlendirilememektedir|Veri\s+sağlanmadığından\s+[^\n.]+|Rapor\s+edilmediğinden\s+[^\n.]+)[.,;]?\s*/gi;

  let cleanedMethods = methodsText.replace(metaRegex, "").trim();
  const cleanedOthers: { [key: string]: string } = {};

  for (const [k, v] of Object.entries(otherSections)) {
    // Diğer bölümlerdeki yer tutucuları temizle
    const withoutPlaceholders = v.replace(
      /\[(?:Etik kurul[^\]]*|Yazılım[^\]]*|Güç hesabı[^\]]*|CONSORT[^\]]*|STROBE[^\]]*|Ürün markası[^\]]*|Kappa[^\]]*|Tamamlama oranı[^\]]*)\]/g,
      ""
    );
    cleanedOthers[k] = withoutPlaceholders.replace(metaRegex, "").trim();
  }

  // Yöntem içindeki yer tutucuları tekilleştir (her kategori en fazla 1 kez)
  const seenCategories = new Set<string>();
  const placeholderRegex = /\[(Etik kurul[^\]]*|Yazılım[^\]]*|Güç hesabı[^\]]*|CONSORT\/STROBE[^\]]*|CONSORT[^\]]*|STROBE[^\]]*|Ürün markası[^\]]*|Kappa[^\]]*|Tamamlama oranı[^\]]*)\]/g;

  cleanedMethods = cleanedMethods.replace(placeholderRegex, (match, pContent) => {
    const category = pContent.split(/[:\s]/)[0];
    if (seenCategories.has(category)) {
      return "";
    }
    seenCategories.add(category);
    return match;
  });

  // Metin sonunda (Kaynaklar'dan önce) tek bir "Tamamlanması Gereken Bilgiler" listesi:
  // sabit şablon yerine metinde gerçekten kalan yer tutuculardan üretilir
  const checklist = buildCompletionChecklist([cleanedMethods, ...Object.values(cleanedOthers)].join("\n"), opts);
  return { cleanedMethods, cleanedOthers, checklist: checklist.trim() };
}

/**
 * Kaynakça bölümü: yalnızca doğrulanmış (PubMed) kaynaklar, Vancouver biçiminde.
 * Modelin DESIGN fazında ürettiği kanıt tablosu satırları doğrulanmadığı için kaynakçaya ALINMAZ;
 * mock/yedek kaynaklar (sahte DOI) da alınmaz.
 * Not: Makale üretiminde metin içi atıflara göre sıralanan liste için finalizeCitations kullanılır.
 */
export function formatReferencesSection(inputs: ManuscriptInputs): string {
  return formatReferenceList(getVerifiedPapers(inputs.seedPapers));
}

const STUDY_DESIGN_LABELS: Record<string, string> = {
  kesitsel: "Kesitsel Bir Çalışma",
  vaka_kontrol: "Vaka-Kontrol Çalışması",
  kohort: "Kohort Çalışması",
  randomize_kontrollu: "Randomize Kontrollü Çalışma",
  retrospektif: "Retrospektif Bir Çalışma",
};

/**
 * Makale başlığını üretir. Ham enum değerleri (ör. "randomize_kontrollu") okunabilir Türkçe karşılığına çevrilir;
 * design.json içinde açık bir başlık (title) varsa o kullanılır.
 */
export function buildManuscriptTitle(inputs: ManuscriptInputs, mode: "user_supplied" | "projected"): string {
  const explicitTitle = inputs.design?.title || inputs.design?.manuscript_title;
  if (typeof explicitTitle === "string" && explicitTitle.trim()) {
    const t = explicitTitle.trim();
    return mode === "projected" && !/protokol/i.test(t) ? `# ${t} (Çalışma Protokolü)` : `# ${t}`;
  }

  const rawDesign = String(inputs.design?.study_design || "").trim();
  const designLabel = STUDY_DESIGN_LABELS[rawDesign] || rawDesign.replace(/_/g, " ");
  const dependent = String(inputs.design?.variables?.dependent || "").trim();
  const independent = Array.isArray(inputs.design?.variables?.independent)
    ? inputs.design.variables.independent.filter(Boolean).join(", ")
    : String(inputs.design?.variables?.independent || "").trim();

  if (!dependent) return "# Akademik Araştırma Makalesi Taslağı";

  const subject = independent ? `${independent} ile ${dependent} İlişkisi` : dependent;
  const suffix = designLabel ? `: ${designLabel}` : "";
  const prefix = mode === "projected" ? " (Çalışma Protokolü)" : "";
  return `# ${subject}${suffix}${prefix}`;
}

export interface ManuscriptGenerationReport {
  manuscript: string;
  citationIssues: string[];
  referenceCount: number;
  /** Metindeki [n] numaralarının sırasıyla karşılık geldiği kaynaklar (dergi şablonu dönüşümü için) */
  references: any[];
}

export async function generateManuscriptSectionBySection(
  inputs: ManuscriptInputs,
  provider: AIProvider,
  onProgress?: (sectionName: string, content: string) => void
): Promise<string> {
  return (await generateManuscriptWithReport(inputs, provider, onProgress)).manuscript;
}

export async function generateManuscriptWithReport(
  inputs: ManuscriptInputs,
  provider: AIProvider,
  onProgress?: (sectionName: string, content: string) => void
): Promise<ManuscriptGenerationReport> {
  const mode: "user_supplied" | "projected" =
    inputs.dataProvenance ||
    inputs.analysis?.data_provenance ||
    "projected";

  // Modele yalnızca doğrulanmış kaynaklar numaralı olarak verilir. DESIGN fazındaki kanıt tablosu
  // model tarafından üretildiği (doğrulanmadığı) için bağlamdan çıkarılır; aksi halde uydurma atıflara yol açar.
  const verifiedPapers = getVerifiedPapers(inputs.seedPapers);
  const references = buildReferenceCandidates(verifiedPapers);
  const citationRules = buildCitationRules(references.length);
  const { evidence_table: _unverifiedEvidence, ...designForPrompt } = (inputs.design || {}) as any;

  const contextStr = JSON.stringify(
    {
      idea: inputs.ideaContent || "",
      design: designForPrompt,
      analysis: inputs.analysis || {},
      references,
      dataProvenance: mode,
    },
    null,
    2
  );

  const allowedContext = JSON.stringify({
    analysis: inputs.analysis || {},
    design: inputs.design || {},
  });

  // 1. GİRİŞ (Introduction)
  const introPrompt = mode === "projected"
    ? `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik çalışma protokolünün SADECE ## Giriş bölümünü yaz.
Kurallar:
- Markdown başlığı "## Giriş" olmalı.
- Yalnızca literatür kuramsal çerçevesini, problem tanımını, literatür boşluğunu ve çalışmanın amacını/hipotezini kapsasın.
- BU ÇALIŞMANIN SONUCUNA DAİR HİÇBİR İDDİA VEYA BULGU YAZILMAMALIDIR ("...bulunmuştur", "...göstermiştir", "...elde edilen bulgular" gibi tamamlanmış sonuç ifadeleri bu çalışma için KESİNLİKLE yasaktır).
- Literatürdeki çalışmalar metin içinde [n] atıflarıyla ve geçmiş zamanla yazılabilir.
- [Etik kurul...], [Yazılım...] gibi yer tutucuları bu bölüme YAZMA.
- "Bilgi verilmediğinden değerlendirilememektedir" gibi meta-cümleler yazma.
- 400-600 kelime arasında akademik yoğunlukta yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`
    : `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik IMRAD makalesinin SADECE ## Giriş bölümünü yaz.
Kurallar:
- Markdown başlığı "## Giriş" olmalı.
- Problemin önemi, kuramsal altyapı, literatür boşluğu ve çalışmanın amacını kapsasın.
- references listesindeki çalışmalara metin içinde yalnızca numaralı atıf yap (Örn: [1], [2, 3]).
- 400-600 kelime arasında akademik yoğunlukta yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`;

  let introRaw = await provider.complete(introPrompt);
  let introText = introRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (mode === "projected") {
    let introVal = validateSectionProvenance(introText, mode, allowedContext);
    if (!introVal.valid) {
      console.warn("PUBLISH: Giriş bölümünde kural ihlali bulundu, 1 kez yeniden üretiliyor...");
      const retryIntroPrompt = `${introPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta şu sonuç iddiaları tespit edildi: ${introVal.issues.join(", ")}. Bu bir çalışma protokolüdür; bu çalışmanın sonucuna dair hiçbir geçmiş zamanlı sonuç cümlesi yazma.`;
      const retryRaw = await provider.complete(retryIntroPrompt);
      introText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const secondIntroVal = validateSectionProvenance(introText, mode, allowedContext);
      if (!secondIntroVal.valid && secondIntroVal.warning) {
        introText += `\n\n> [!WARNING]\n> ${secondIntroVal.warning}\n`;
      }
    }
  }
  if (onProgress) onProgress("Giriş", introText);

  // 2. YÖNTEM (Methods)
  const methodsPrompt = mode === "projected"
    ? `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik çalışma protokolünün SADECE ## Yöntem bölümünü yaz.
Kurallar:
- Markdown başlığı "## Yöntem" olmalı.
- Yöntem bölümünü planlanan/gelecek zaman kipinde ("planlanmıştır", "hedeflenmektedir", "yürütülecektir", "analiz edilecektir") yaz. Çalışma henüz veri toplanmamış bir protokoldür.
- Çalışma desenini (study_design), hedeflenen örneklem büyüklüğünü (sample_size), ölçekleri (selected_scales) ve planlanan istatistiksel analiz yöntemini ayrıntılı harmanla.
- OPERASYONEL AYRINTILAR VE DAHİL ETME/DIŞLAMA KURALI:
  * design.json verisinde olmayan operasyonel ayrıntılar (spesifik yaş aralığı, takip süresi/aralığı, klinik eşik, ölçüm yöntemi) kesin bir olgu gibi yazılamaz; yalnızca "[Öneri: ...]" etiketiyle yazılmalıdır (Örn: "[Öneri: 18-65 yaş]", "[Öneri: 6 aylık takip süresi]", "[Öneri: klinik eşik > %6.5]").
  * Dahil etme ve hariç tutma (dışlama) kriterleri MANTIKSAL OLARAK KESİNLİKLE TUTARLI OLMALIDIR. Asla popülasyonu sıfırlayan ters veya birbiriyle çelişen kriterler üretme (Örn: dahil etmeye '18 yaş üstü' derken dışlamaya '65 yaş altı' yazma; dışlama sadece dahil edilen popülasyon içindeki spesifik engelleri kapsamalıdır).
- YER TUTUCU KURALLARI:
  * Aşağıdaki yer tutucular YALNIZCA bu Yöntem bölümünde ve HER BİRİ EN FAZLA BİR KEZ kullanılmalıdır:
    [Etik kurul onay no/tarihi: ...], [Yazılım: ...], [Ürün markası: ...], [Kappa uyumu: ...]
  * [Ürün markası: ...] yalnızca sonucu etkileyen fiziksel bir ürün, cihaz, ilaç, malzeme veya ölçüm aleti kullanılıyorsa yazılır (ör. implant, takviye, ölçüm cihazı). Dijital, davranışsal, eğitim veya SMS/uygulama tabanlı müdahalelerde ve gözlemsel çalışmalarda bu yer tutucuyu KULLANMA.
- ÖRNEKLEM BÜYÜKLÜĞÜ: design.power_analysis alanındaki yöntemi (method_label ile, Türkçe adıyla), varsayımları (assumptions), kol sayısını (groups), karşılaştırma başına α'yı (alpha_per_comparison), kol başına ve toplam sayıyı AYNEN kullan; kendi hesabını yapma, yöntemi değiştirme. "negative_binomial_rates" gibi ham kimlikleri metne ASLA yazma. Hesaplamanın birincil sonucu power_analysis.primary_outcome'dur. assumption_source "model" ise varsayımların dayanağını (basis) belirt; "default" ise varsayımların genel varsayılan olduğunu ve pilot veri/literatürle güncelleneceğini tek cümleyle yaz. Hesaplamayı özür diler gibi sorgulama veya "uyumsuz" deme.
- Raporlama kılavuzu: protokol için SPIRIT 2013 (randomize çalışmada ek olarak CONSORT), gözlemsel desende STROBE belirt.
- PROTOKOL AYRINTILARI: design.protocol alanı varsa Yöntem bölümünde şu alt başlıkları (### ile) kullanarak eksiksiz yaz; ilgili alan null ise o alt başlığı yazma:
  * "### Katılımcılar ve Örnekleme" (protocol.recruitment, dahil etme/dışlama kriterleri)
  * "### Randomizasyon ve Gizli Atama" (protocol.randomization: yöntem, gizli atama, tabakalama)
  * "### Körleme" (protocol.blinding)
  * "### Müdahale" (protocol.intervention: içerik, uygulayıcı, uygulama biçimi, yer, süre/sıklık/seans sayısı, uyumun izlenmesi) ve "### Kontrol Grubu" (protocol.control)
  * "### Sonuç Ölçütleri" (birincil sonuç ve ölçüm aracı ayrı; ikincil sonuçlar madde madde)
  * "### Ölçüm Zamanları" (protocol.timepoints; birden fazla zaman noktası varsa tekrarlı ölçüm analizi gerektiğini istatistik kısmında belirt)
  * design.protocol içindeki "[Öneri: ...]" etiketlerini aynen koru; etiketsiz değerleri olgu gibi yazabilirsin.
- "Bilgi verilmediğinden değerlendirilememektedir" gibi meta-cümleler yazma.
- 600-950 kelime arasında metodolojik dille yaz (protokol ayrıntıları çoksa üst sınıra yaklaş).
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`
    : `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik IMRAD makalesinin SADECE ## Yöntem bölümünü yaz.
Kurallar:
- Markdown başlığı "## Yöntem" olmalı.
- design.json verisinde kullanıcı tarafından onaylanmış alanları GEÇMİŞ ZAMANDA yaz (çalışma tamamlanmış kabul edilmektedir).
- Örneklem büyüklüğü (sample_size) belirtilirken mutlaka yanına "(örneklem büyüklüğü güç hesabı ile doğrulanmadı)" notunu ekle. "Güç hesabına dayanmaktadır", "güç analizi ile hesaplanmıştır" gibi uydurma gerekçeler KESİNLİKLE YASAKTIR.
- Doğrulanmış gerçek yalnızca kullanıcının girdiği sonuçlardır. design.json'da veya kullanıcı girdisinde açıkça bulunmayan her türlü operasyonel ayrıntı (örneklem dağılımı, hasta uyumu, güç hesabı, randomizasyon yöntemi, ölçüm süresi, imputation, ITT, istatistik yazılımı, kör tutma, takip süresi) için kesinlikle bilgi uydurma; yer tutucu olarak [Bilgi: ...] kullan (Örn: [Bilgi: takip süresi belirtilmedi], [Bilgi: yazılım sürümü belirtilmedi]).
- design.json içinde yer alan "[Öneri: ...]" etiketli her şey doğrulanmamış kabul edilmeli; kesin olgu olarak değil [Bilgi: ...] formatında yer tutucu olarak yazılmalıdır.
- design.protocol alanı varsa (randomizasyon, körleme, müdahale, kontrol, sonuç ölçütleri, ölçüm zamanları) bunları ayrı alt başlıklarla (###) geçmiş zamanda yaz; "[Öneri: ...]" etiketli değerleri [Bilgi: ...] yer tutucusuna çevir.
- 500-700 kelime arasında metodolojik dille yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`;

  let methodsRaw = await provider.complete(methodsPrompt);
  let methodsText = methodsRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (mode === "projected") {
    let methodsVal = validateSectionProvenance(methodsText, mode, allowedContext);
    if (!methodsVal.valid) {
      console.warn("PUBLISH: Yöntem bölümünde kural ihlali bulundu, 1 kez yeniden üretiliyor...");
      const retryMethodsPrompt = `${methodsPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta şu kural ihlalleri tespit edildi: ${methodsVal.issues.join(", ")}. Yöntem gelecek zaman kipinde ve yer tutucular en fazla 1 kez kullanılarak yazılmalıdır.`;
      const retryRaw = await provider.complete(retryMethodsPrompt);
      methodsText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const secondVal = validateSectionProvenance(methodsText, mode, allowedContext);
      if (!secondVal.valid && secondVal.warning) {
        methodsText += `\n\n> [!WARNING]\n> ${secondVal.warning}\n`;
      }
    }
  } else {
    methodsText = enforceUserSuppliedMethodsRules(methodsText, inputs.design);
  }
  if (onProgress) onProgress("Yöntem", methodsText);

  // 3. BULGULAR / BEKLENEN BULGULAR VE ANALİZ PLANI (Results)
  const resultsPrompt = mode === "projected"
    ? `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik çalışma protokolünün SADECE ## Beklenen Bulgular ve Analiz Planı bölümünü yaz.
Kurallar:
- Markdown başlığı KESİNLİKLE "## Beklenen Bulgular ve Analiz Planı" olmalıdır ("## Bulgular" yazma).
- Bu bölümde HİÇBİR sayısal sonuç (p değeri, OR, CI, n=, yüzde %, ort±ss vb.) ÜRETME. Gerçek bulgu uydurmak kesinlikle yasaktır.
- Bu çalışmanın tamamlanmış sonucu gibi ifadeler ("bulunmuştur", "göstermiştir", "tespit edilmiştir") KESİNLİKLE YASAKTIR.
- Eğer Tablo 1 (katılımcı özellikleri veya değişkenler şablonu) oluşturulacaksa, hücre değerleri için YALNIZCA boş şablon ("—") kullanılmalıdır.
- Literatürdeki çalışmaların sayısal bulguları ancak kaynak numarasıyla ve "X çalışmasında bildirilmiştir" kalıbıyla yazılabilir.
- Gelecek zaman ve planlama dili kullanılmalıdır ("analiz edilmesi planlanmaktadır", "değerlendirilecektir", "karşılaştırılacaktır").
- [Etik kurul...], [Yazılım...] gibi yer tutucuları bu bölüme YAZMA.
- TEKRAR YASAĞI: Yöntem > İstatistiksel Analiz bölümünde zaten yazılan ayrıntıları (test adı gerekçesi, offset, aşırı yayılım kontrolü, eksik veri yöntemi, ITT/per-protokol, anlamlılık düzeyi) TEKRARLAMA. Bunlar için yalnızca "Yöntem bölümünde tanımlanan analiz planına göre" de.
- TABLO/ŞEKİL KURALI: Metinde adını andığın HER tablo için (Tablo 1, Tablo 2, Tablo 3 …) "Tablo N. Başlık (şablon)" satırı ve hücreleri "—" olan boş bir Markdown tablosu yaz; tablo şablonu vermeyeceksen o tablodan söz etme. Şekillerden söz edersen her biri için "Şekil N. Başlık (çalışma tamamlandığında eklenecektir)" satırı yaz.
- Bu bölümde yalnızca şunlar olsun: katılımcı akışının (SPIRIT/CONSORT akış şeması) nasıl raporlanacağı, Tablo 1 boş şablonu, birincil ve ikincil sonuçların hangi tablo/şekil ve ölçütlerle (ör. IRR ve %95 GA) sunulacağı, beklenen yön ve olası sonuç senaryolarının yorumu.
- "Bilgi verilmediğinden değerlendirilememektedir" gibi meta-cümleler yazma.
- 250-400 kelime arasında yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`
    : `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik IMRAD makalesinin SADECE ## Bulgular bölümünü yaz.
Kurallar:
- Markdown başlığı "## Bulgular" olmalı.
- Bulgular YALNIZCA kullanıcının analiz raporunda sağladığı gerçek sayılar ve istatistiklerle (p, OR, CI, n vb.) yazılmalıdır. Verinin doğrudan desteklemediği hiçbir sayı uydurma.
- Metin içinde ASLA "[VERİ GİRİLMEDİ]" dolu veya yarım cümleler ("göstermişti ki [VERİ GİRİLMEDİ]", "oranı [VERİ GİRİLMEDİ] olarak bulunmuştur" vb.) üretme. Bu tür yarım cümleler KESİNLİKLE YASAKTIR. Metin akıcı olmalı ve yalnızca sağlanan gerçek sayıları içermelidir.
- Kullanıcı tarafından bildirilmeyen/sağlanmayan klinik veya demografik değişkenler varsa (yan etki yüzdesi, alt grup oranları, tamamlama oranı vb.), metin içine yer tutucu saçmak yerine, bölümün en sonuna tek bir "### Bildirilmeyen Veriler" alt başlığı aç ve madde imleriyle listele:
  ### Bildirilmeyen Veriler
  - [Değişken]: Kullanıcı tarafından veri girilmedi
- 400-600 kelime arasında yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`;

  let resultsRaw = await provider.complete(resultsPrompt);
  let resultsText = resultsRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (mode === "user_supplied") {
    resultsText = sanitizeResultsPlaceholders(resultsText);
  }

  let valResult = validateSectionProvenance(resultsText, mode, allowedContext);

  if (mode === "projected" && !valResult.valid) {
    console.warn("PUBLISH: Beklenen Bulgular bölümünde yasaklı sayısal/geçmiş zamanlı kalıp bulundu, 1 kez yeniden üretiliyor...");
    const retryPrompt = `${resultsPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta yasaklı kalıplar (${valResult.issues.join(", ")}) tespit edildi! Bu bölüm bir protokol taslağıdır. p, OR, CI, n=, ±, % gibi HİÇBİR sayısal sonuç YAZMA. Tablo 1'deki tüm değerler '—' olmalıdır. Yalnızca planlanan analiz süreçlerini geleceğe dönük metin olarak yaz.`;
    const retryRaw = await provider.complete(retryPrompt);
    resultsText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();

    const secondVal = validateSectionProvenance(resultsText, mode, allowedContext);
    if (!secondVal.valid && secondVal.warning) {
      resultsText += `\n\n> [!WARNING]\n> ${secondVal.warning}\n`;
    }
  } else if (mode === "user_supplied" && !valResult.valid && valResult.warning) {
    resultsText += `\n\n> [!WARNING]\n> ${valResult.warning}\n`;
  }

  // Metinde adı geçen her tablo/şekil için başlık ve şablon bulunmalı (yoksa bir kez yeniden üretilir)
  if (mode === "projected") {
    const missing = findMissingTableTemplates(resultsText);
    if (missing.tables.length || missing.figures.length) {
      const list = [...missing.tables.map((n) => `Tablo ${n}`), ...missing.figures.map((n) => `Şekil ${n}`)].join(", ");
      console.warn(`PUBLISH: Beklenen Bulgular bölümünde şablonu verilmemiş tablo/şekil (${list}); 1 kez yeniden üretiliyor...`);
      const retryRaw = await provider.complete(
        `${resultsPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta ${list} metinde anıldı ama başlığı/şablonu verilmedi. Andığın her tablo için "Tablo N. Başlık (şablon)" satırı ve hücreleri "—" olan boş tablo, her şekil için "Şekil N. Başlık (çalışma tamamlandığında eklenecektir)" satırı yaz.`
      );
      const retryText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const retryMissing = findMissingTableTemplates(retryText);
      const retryVal = validateSectionProvenance(retryText, mode, allowedContext);
      if (retryVal.valid && retryMissing.tables.length + retryMissing.figures.length < missing.tables.length + missing.figures.length) {
        resultsText = retryText;
      }
    }
  }

  if (onProgress) onProgress(mode === "projected" ? "Beklenen Bulgular ve Analiz Planı" : "Bulgular", resultsText);

  // 4. TARTIŞMA / BEKLENEN KATKI, OLASI SINIRLILIKLAR VE ALTERNATİF AÇIKLAMALAR
  const discPrompt = mode === "projected"
    ? `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik çalışma protokolünün SADECE ## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar bölümünü yaz.
Kurallar:
- Markdown başlığı KESİNLİKLE "## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar" olmalıdır ("## Tartışma" yazma).
- Gelecek zaman veya koşul kipi ("katkı sağlaması beklenmektedir", "öngörülmektedir", "değerlendirilebilir", "olasılık dahilindedir") kullanılmalıdır.
- Bu çalışmanın sonucuna dair geçmiş zamanlı kesin iddia ("bulunmuştur", "göstermiştir", "elde edilen bulgular", "doğrulanmıştır") KESİNLİKLE YAZILMAYACAKTIR.
- Literatürdeki çalışmalarla karşılaştırmalar gelecek ve beklenti perspektifinden [n] atıflarıyla yapılmalıdır.
- "### Alternatif Açıklamalar ve Yanlılık Kaynakları" alt başlığı altında olası metodolojik zayıflıkları, yanlılık kaynaklarını ve alternatif hipotezleri eleştirel biçimde tartış ("Şeytanın Avukatı" gibi gayriresmî ifadeler kullanma).
- Protokolün olası sınırlılıklarını ve güçlü yanlarını belirt.
- [Etik kurul...], [Yazılım...] gibi yer tutucuları bu bölüme YAZMA.
- "Bilgi verilmediğinden değerlendirilememektedir" gibi meta-cümleler yazma.
- 500-700 kelime arasında yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`
    : `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik IMRAD makalesinin SADECE ## Tartışma bölümünü yaz.
Kurallar:
- Markdown başlığı "## Tartışma" olmalı.
- YALNIZCA kullanıcının verdiği sayısal sonuca dayanan, verinin doğrudan desteklediği ifadeler kullanılmalıdır.
- ŞU İFADELER KESİNLİKLE YASAKTIR: "güçlü kanıt", "ilk ciddi kanıt", "klinik olarak önemli", "doza-cevap", "yüksek uyum", "mekanizmayla tutarlı", ve verilmeyen alt sonuçlar (latans, devamlılık vb.) hakkında iyileşme iddiaları.
- Bulguları references listesindeki çalışmalarla temkinli karşılaştır; yalnızca [n] numaralarıyla atıf ver.
- "### Alternatif Açıklamalar ve Yanlılık Kaynakları" alt başlığı altında alternatif açıklamaları ve olası metodolojik zayıflıkları eleştirel biçimde tartış ("Şeytanın Avukatı" gibi gayriresmî ifadeler kullanma).
- Çalışmanın sınırlılıklarını ve güçlü yönlerini açıkça belirt.
- 500-700 kelime arasında yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}
`;

  let discRaw = await provider.complete(discPrompt);
  let discText = discRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (mode === "projected") {
    let discVal = validateSectionProvenance(discText, mode, allowedContext);
    if (!discVal.valid) {
      console.warn("PUBLISH: Beklenen Katkı/Tartışma bölümünde kural ihlali bulundu, 1 kez yeniden üretiliyor...");
      const retryDiscPrompt = `${discPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta şu sonuç iddiaları tespit edildi: ${discVal.issues.join(", ")}. Gelecek/koşul kipi kullan ve sonuç iddiası yazma.`;
      const retryRaw = await provider.complete(retryDiscPrompt);
      discText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const secondVal = validateSectionProvenance(discText, mode, allowedContext);
      if (!secondVal.valid && secondVal.warning) {
        discText += `\n\n> [!WARNING]\n> ${secondVal.warning}\n`;
      }
    }
  } else {
    let discVal = validateSectionProvenance(discText, mode, allowedContext);
    if (!discVal.valid) {
      console.warn("PUBLISH: Tartışma bölümünde dayanaksız iddia veya kural ihlali bulundu, 1 kez yeniden üretiliyor...");
      const retryDiscPrompt = `${discPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta şu dayanaksız/yasaklı iddialar tespit edildi: ${discVal.issues.join(", ")}. YALNIZCA kullanıcının verdiği sayısal sonuca dayanan çıkarım yap. Güçlü kanıt, ilk ciddi kanıt, klinik olarak önemli, doza-cevap, yüksek uyum, mekanizmayla tutarlı, latans/devamlılık gibi iddialar YASAKTIR.`;
      const retryRaw = await provider.complete(retryDiscPrompt);
      discText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const secondVal = validateSectionProvenance(discText, mode, allowedContext);
      if (!secondVal.valid && secondVal.warning) {
        discText += `\n\n> [!WARNING]\n> ${secondVal.warning}\n`;
      }
    }
  }
  if (onProgress) onProgress(mode === "projected" ? "Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar" : "Tartışma", discText);

  // 5. SONUÇ / SONUÇ VE BEKLENEN KATKI
  const conclPrompt = mode === "projected"
    ? `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik çalışma protokolünün SADECE ## Sonuç ve Beklenen Katkı bölümünü yaz.
Kurallar:
- Markdown başlığı KESİNLİKLE "## Sonuç ve Beklenen Katkı" olmalıdır ("## Sonuç" yazma).
- Yalnızca 100-150 kelime arasında kısa ve öz olmalıdır.
- TEKRAR YASAĞI: Aşağıdaki "ÖNCEKİ BÖLÜM" metninde yazılan katkı, güçlü yan ve sınırlılıkları tekrar etme. Araştırma sorusuna dönerek çalışmanın tamamlandığında hangi soruyu yanıtlayacağını ve sonucun kimin hangi kararına yarayacağını 3-5 cümlede özetle.
- Kesinlikle bu çalışmanın tamamlanmış sonuç çıkarımı yapılmamalıdır ("çalışmamız göstermiştir ki...", "etkili olduğu kanıtlanmıştır" gibi ifadeler KESİNLİKLE YASAKTIR).
- YALNIZCA planlanan çalışmanın tamamlanmasıyla elde edilmesi hedeflenen metodolojik ve klinik kazanımları anlatmalıdır.
- [Etik kurul...], [Yazılım...] gibi yer tutucuları bu bölüme YAZMA.
- "Bilgi verilmediğinden değerlendirilememektedir" gibi meta-cümleler yazma.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}

ÖNCEKİ BÖLÜM (tekrar etme):
${discText.replace(/^#{1,3}[^\n]*\n?/gm, "").slice(0, 4000)}
`
    : `
Sen USTA akademik makale asistanısın.
Aşağıdaki proje verilerini kullanarak akademik IMRAD makalesinin SADECE ## Sonuç bölümünü yaz.
- TEKRAR YASAĞI: Aşağıdaki "ÖNCEKİ BÖLÜM" (Tartışma) metnindeki karşılaştırma ve sınırlılıkları tekrar etme; yalnızca ana yanıtı ve temkinli öneriyi yaz.
Kurallar:
- Markdown başlığı "## Sonuç" olmalı.
- YALNIZCA kullanıcının sağladığı bulgularla doğrudan desteklenen temkinli bir sonuç yaz.
- "güçlü kanıt", "ilk ciddi kanıt", "klinik olarak önemli", "doza-cevap", "yüksek uyum", "mekanizmayla tutarlı", latans/devamlılık iyileşmesi gibi dayanaksız iddialar KESİNLİKLE YASAKTIR.
- Araştırma sorusuna verilen nihai yanıtı özetle, klinik ve akademik pratik için temkinli öneriler sun.
- 150-250 kelime arasında yaz.
- JSON veya kod bloğu kullanma, saf Markdown ile başla ve bitir.

${citationRules}

VERİLER:
${contextStr}

ÖNCEKİ BÖLÜM (tekrar etme):
${discText.replace(/^#{1,3}[^\n]*\n?/gm, "").slice(0, 4000)}
`;

  let conclRaw = await provider.complete(conclPrompt);
  let conclText = conclRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (mode === "projected") {
    let conclVal = validateSectionProvenance(conclText, mode, allowedContext);
    if (!conclVal.valid) {
      console.warn("PUBLISH: Sonuç ve Beklenen Katkı bölümünde kural ihlali bulundu, 1 kez yeniden üretiliyor...");
      const retryConclPrompt = `${conclPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta şu sonuç iddiaları tespit edildi: ${conclVal.issues.join(", ")}. Yalnızca planlananı 100-150 kelimede anlat.`;
      const retryRaw = await provider.complete(retryConclPrompt);
      conclText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const secondVal = validateSectionProvenance(conclText, mode, allowedContext);
      if (!secondVal.valid && secondVal.warning) {
        conclText += `\n\n> [!WARNING]\n> ${secondVal.warning}\n`;
      }
    }
  } else {
    let conclVal = validateSectionProvenance(conclText, mode, allowedContext);
    if (!conclVal.valid) {
      console.warn("PUBLISH: Sonuç bölümünde dayanaksız iddia bulundu, 1 kez yeniden üretiliyor...");
      const retryConclPrompt = `${conclPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki yanıtta şu dayanaksız/yasaklı iddialar tespit edildi: ${conclVal.issues.join(", ")}. Yalnızca verinin doğrudan desteklediği temkinli sonuç yaz.`;
      const retryRaw = await provider.complete(retryConclPrompt);
      conclText = retryRaw.content.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const secondVal = validateSectionProvenance(conclText, mode, allowedContext);
      if (!secondVal.valid && secondVal.warning) {
        conclText += `\n\n> [!WARNING]\n> ${secondVal.warning}\n`;
      }
    }
  }
  if (onProgress) onProgress(mode === "projected" ? "Sonuç ve Beklenen Katkı" : "Sonuç", conclText);

  // ÖZET ve ANAHTAR KELİMELER: diğer bölümler yazıldıktan sonra, onlarla tutarlı olacak şekilde üretilir
  const abstractHeading = "Özet";
  const abstractPrompt = `
Sen USTA akademik makale asistanısın.
Aşağıda yazılmış ${mode === "projected" ? "çalışma protokolünün" : "makalenin"} bölümlerine dayanarak SADECE ## Özet bölümünü yaz.
Kurallar:
- Markdown başlığı "## Özet" olmalı.
- Yapılandırılmış özet yaz; şu kalın alt başlıkları sırayla kullan: **Amaç:**, **Yöntem:**, ${mode === "projected" ? "**Beklenen Sonuçlar:**" : "**Bulgular:**"}, **Sonuç:**
- 200-250 kelime. Kaynak numarası ([n]) ve yer tutucu ([Öneri: ...]) KULLANMA.
- ${mode === "projected" ? "Bu bir protokoldür: sonuç bulunmuş gibi yazma, gelecek zaman kullan." : "Yalnızca metindeki bulguları özetle; yeni sayı ekleme."}
- Özetin hemen altına tek satır olarak "**Anahtar Kelimeler:** " yaz ve 3-5 anahtar kelimeyi noktalı virgülle ayır (mümkünse MeSH karşılığı olan Türkçe terimler).
- JSON veya kod bloğu kullanma.

BAŞLIK: ${buildManuscriptTitle(inputs, mode).replace(/^#\s*/, "")}

YAZILAN BÖLÜMLER:
${[introText, methodsText, resultsText, conclText].join("\n\n").slice(0, 12000)}
`;
  let abstractText = "";
  try {
    const abstractRaw = await provider.complete(abstractPrompt);
    abstractText = abstractRaw.content
      .replace(/^```(?:markdown|md)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .replace(/\s*\[\d+(?:\s*[-–,]\s*\d+)*\]/g, "")
      .replace(/\s*\[(?:Öneri|Varsayım|Bilgi):[^\]]*\]/g, "")
      .trim();
    if (!/^##\s*Özet/m.test(abstractText)) abstractText = `## ${abstractHeading}\n\n${abstractText}`;
    // Dergilerin çoğu özeti 250 kelimeyle sınırlar: uzunsa bir kez kısaltılır
    const words = abstractWordCount(abstractText);
    if (words > 260) {
      console.warn(`PUBLISH: Özet ${words} kelime (sınır 250); 1 kez kısaltılıyor...`);
      const shortRaw = await provider.complete(
        `${abstractPrompt}\n\nÖNEMLİ DÜZELTME UYARISI: Önceki özet ${words} kelimeydi. Aynı yapıyı koruyarak en fazla 230 kelimeye kısalt. Önceki özet:\n${abstractText}`
      );
      let shortText = shortRaw.content
        .replace(/^```(?:markdown|md)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .replace(/\s*\[\d+(?:\s*[-–,]\s*\d+)*\]/g, "")
        .replace(/\s*\[(?:Öneri|Varsayım|Bilgi):[^\]]*\]/g, "")
        .trim();
      if (!/^##\s*Özet/m.test(shortText)) shortText = `## ${abstractHeading}\n\n${shortText}`;
      if (abstractWordCount(shortText) < words) abstractText = shortText;
    }
  } catch (err) {
    console.warn("PUBLISH: Özet üretilemedi:", err);
  }
  if (onProgress && abstractText) onProgress(abstractHeading, abstractText);

  // Yer tutucuları ve meta-cümleleri temizle / tekilleştir
  const { cleanedMethods, cleanedOthers, checklist } = deduplicateAndCleanPlaceholders(
    methodsText,
    {
      intro: introText,
      results: resultsText,
      disc: discText,
      concl: conclText,
    },
    { interventional: /randomi[sz]e|rct|klinik_deney|deneysel/i.test(String(inputs.design?.study_design ?? "")) }
  );


  // Başlık üret
  const title = buildManuscriptTitle(inputs, mode);

  const leadingNote = mode === "projected"
    ? "*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*\n\n"
    : "";

  const body = mode === "projected"
    ? `${leadingNote}${title}\n\n${abstractText ? `${abstractText}\n\n` : ""}${cleanedOthers.intro}\n\n${cleanedMethods}\n\n${cleanedOthers.results}\n\n${cleanedOthers.disc}\n\n${cleanedOthers.concl}\n\n${checklist}`
    : `${title}\n\n${abstractText ? `${abstractText}\n\n` : ""}${cleanedOthers.intro}\n\n${cleanedMethods}\n\n${cleanedOthers.results}\n\n${cleanedOthers.disc}\n\n${cleanedOthers.concl}`;

  // 6. KAYNAKLAR: atıflar doğrulanır, ilk geçiş sırasına göre numaralandırılır; kaynakça yalnızca atıf yapılanlardan üretilir
  const citations = finalizeCitations(polishManuscript(decodeHtmlEntities(body)), verifiedPapers);

  return {
    manuscript: `${citations.text.trim()}\n\n${citations.referencesSection}`.trim(),
    citationIssues: citations.issues,
    referenceCount: citations.references.length,
    references: citations.references,
  };
}
