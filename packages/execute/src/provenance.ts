const NUM = String.raw`-?\d*\.?\d+`;
// Harf sınırı: Türkçe/Yunan harfleri de kapsasın diye \b yerine Unicode harf kontrolü kullanılır
const NOT_LETTER_BEFORE = String.raw`(?<![\p{L}\p{N}_])`;

/**
 * Metni istatistik kalıplarını aramaya uygun hâle getirir:
 * - Türkçe ondalık virgülü (4,42 / 0,001) noktaya çevrilir
 * - ≤ ≥ − ² gibi karakterler sadeleştirilir
 */
function normalizeStatText(text: string): string {
  return text
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[−–—]/g, "-")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/²/g, "2");
}

/** p değeri: p<0.001, p = .03, p≤0.05, p değeri 0.02, p-value: 0.01 */
const P_VALUE_RE = new RegExp(
  NOT_LETTER_BEFORE +
    String.raw`p\s*(?:-?\s*(?:değeri|degeri|value))?\s*(?:<=|>=|[<=>:])?\s*0?\.\d+`,
  "iu",
);

/**
 * Test istatistiği / model katsayısı: t(334)=4.42, F(2, 120)=5.1, χ2(3)=9.4, z=-2.1, U=1520, H=7.3,
 * r=0.32, ρ=0.28, OR=2.45, HR 1.85, RR, IRR, β, B, AUC, R2 ...
 */
const TEST_STAT_RE = new RegExp(
  NOT_LETTER_BEFORE +
    String.raw`(?:` +
    // tek harfli istatistikler için '=' veya ':' zorunlu (yanlış eşleşmeyi önler)
    String.raw`(?:t|F|z|Z|U|H|W|r|ρ|B|χ2|X2|chi2|ki-?kare|chi-?square|R2|AUC|Wald|rho|tau|τ)\s*(?:\(\s*[\d.,\s]{1,20}\))?\s*[:=]\s*${NUM}` +
    String.raw`|(?:OR|AOR|HR|aHR|RR|IRR|beta|β)\s*(?:\(\s*[\d.,\s]{1,20}\))?\s*[:=]?\s*${NUM}` +
    String.raw`)`,
  "u",
);

/** Etki büyüklüğü: Cohen d=0.48, Hedges g=0.3, η2=0.12, kısmi eta kare, Cramér V, ω2 */
const EFFECT_SIZE_RE = new RegExp(
  NOT_LETTER_BEFORE +
    String.raw`(?:cohen'?s?\s*d|hedges'?\s*g|glass'?\s*Δ|(?:kısmi\s+|partial\s+)?(?:η|eta|ω|omega)\s*(?:2|kare|squared|p2)|cram[eé]r'?s?\s*V|phi|φ|d|g)\s*[:=]\s*${NUM}`,
  "iu",
);

/** Güven aralığı: %95 CI 1.32-4.56, 95% CI [0.20, 0.70], güven aralığı: 1.1–2.3, %95 GA (0.4; 0.9) */
const CI_RE = new RegExp(
  String.raw`(?:(?:%\s*9[059]|9[059]\s*%)\s*)?(?:${NOT_LETTER_BEFORE}(?:CI|GA)(?![\p{L}])|güven\s*aralığ[ıi]n?)\s*[:=]?\s*[\[(]?\s*${NUM}\s*(?:[-,;]|to|ile)\s*${NUM}`,
  "iu",
);

/** Ortalama ± SS kalıpları: "ort 8.4 (SS 3.2)", "M=8.4, SD=3.2", "8.4 ± 3.2" */
const MEAN_SD_RE = new RegExp(
  String.raw`(?:` +
    NOT_LETTER_BEFORE +
    String.raw`(?:ort(?:alama)?|mean|M|x̄|medyan|median)\.?\s*[:=]?\s*${NUM}\s*[(,;]?\s*(?:SS|SD|std\.?\s*sapma|standart\s*sapma|IQR|ÇAA)\s*[:=]?\s*${NUM}` +
    String.raw`|${NUM}\s*±\s*${NUM}` +
    String.raw`)`,
  "giu",
);

/**
 * Metin, kullanıcının elde ettiği GERÇEK istatistiksel sonuçları içeriyor mu?
 *
 * Konudan ve test türünden bağımsız çalışır (t-testi, ANOVA, ki-kare, korelasyon,
 * regresyon, sağkalım, parametrik olmayan testler...) ve Türkçe ondalık virgülünü tanır.
 *
 * "Gerçek sonuç" sayılması için:
 *  1. Bir test istatistiği ya da etki büyüklüğü + p değeri veya güven aralığı, VEYA
 *  2. En az iki grup için ortalama/medyan ve yayılım ölçüsü (betimsel sonuç), VEYA
 *  3. Bir etki büyüklüğü + en az bir ortalama/SS kalıbı.
 * Plan cümleleri ("t testi kullan", "α=0.05 kabul edilecek", "d=0.5 ile güç analizi") tek başına yetmez.
 */
export function hasStatisticalResults(text?: string | null): boolean {
  if (!text || typeof text !== "string") return false;
  const trimmed = text.trim();
  if (!trimmed) return false;

  // Sayı içermeyen hiçbir metin istatistiksel sonuç olamaz
  if (!/\d/.test(trimmed)) {
    return false;
  }

  const normalized = normalizeStatText(trimmed);

  const hasTestStat = TEST_STAT_RE.test(normalized);
  const hasEffectSize = EFFECT_SIZE_RE.test(normalized);
  const hasPValue = P_VALUE_RE.test(normalized);
  const hasCI = CI_RE.test(normalized);
  const meanSdCount = (normalized.match(MEAN_SD_RE) || []).length;

  if ((hasTestStat || hasEffectSize) && (hasPValue || hasCI)) return true;
  if (meanSdCount >= 2) return true;
  if (hasEffectSize && meanSdCount >= 1) return true;
  return false;
}

export function detectDataProvenance(text?: string | null): "user_supplied" | "projected" {
  return hasStatisticalResults(text) ? "user_supplied" : "projected";
}

export function sanitizeExecuteChatContent(content: string, hasContext: boolean): string {
  let cleaned = (content || "Analiz yorumu tamamlandı.")
    .replace(/needs_review:\s*(?:true|false)/gi, "")
    .trim();

  if (hasContext) {
    cleaned = cleaned
      .replace(/(?:Önceki\s+faz\s+bağlamı\s+eksik|DESIGN\s+bağlamı\s+yok)[.,;]?\s*/gi, "")
      .trim();
  }

  return cleaned;
}

export function ensureUnitOrScaleNote(artifact: any, analysisInput: string): any {
  if (!artifact || !artifact.interpretation) return artifact;
  // %95 CI güven aralığı ifadesi birim/ölçek değildir, filtrele
  const cleanedInput = analysisInput.replace(/(?:%95|95%)\s*CI/gi, "");
  const hasUnitOrScale = /(?:ölçek|birim|skor|puan|mg|mm|cm|kg|hafta|yıl|ay|gün|saat|dakika|dk|oran|%)/i.test(cleanedInput);
  if (!hasUnitOrScale) {
    const currentNote = artifact.interpretation.clinical_note || "";
    if (!currentNote.toLowerCase().includes("ölçek birimi belirtilmedi")) {
      artifact.interpretation.clinical_note = currentNote
        ? `${currentNote} (Not: ölçek birimi belirtilmedi)`.trim()
        : "Not: ölçek birimi belirtilmedi";
    }
  }
  return artifact;
}
