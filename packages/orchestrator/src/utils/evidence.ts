/**
 * Kanıt tablosunu modele yazdırmak yerine gerçek (PubMed) makale künyeleri ve özetlerinden
 * deterministik olarak üretir. Böylece "Doe et al. (2023)" gibi uydurma çalışmalar oluşmaz.
 */
import { CitableWork, isVerifiedWork } from "./citation";

export interface EvidenceRow {
  study: string;
  sampleSize: number | null;
  design: string;
  independentVariables: string[];
  dependentVariable: string;
  finding: string;
  pmid?: string;
  doi?: string;
  source: "pubmed";
}

interface PaperLike extends CitableWork {
  abstract?: string;
  publication_types?: string[];
}

/** Önce PubMed yayın türüne, sonra başlığa, en son özete bakarak deseni belirler */
export function inferStudyDesign(paper: { title: string; abstract?: string; publication_types?: string[] }): string {
  const fromTypes = (paper.publication_types ?? []).join(" | ").toLowerCase();
  if (/meta-analysis/.test(fromTypes)) return "meta-analiz";
  if (/systematic review/.test(fromTypes)) return "sistematik derleme";
  if (/randomized controlled trial/.test(fromTypes)) return "randomize kontrollü";
  if (/practice guideline|guideline|consensus/.test(fromTypes)) return "kılavuz / uzlaşı raporu";
  if (/\breview\b/.test(fromTypes)) return "derleme";
  const fromTitle = inferDesignFromText(paper.title);
  if (fromTitle !== "belirtilmemiş") return fromTitle;
  if (/clinical trial/.test(fromTypes)) return "klinik çalışma";
  if (/observational study/.test(fromTypes)) return "gözlemsel";
  // Özetteki "RCT'ler gereklidir" gibi öneri cümleleri desen sanılmasın
  const abstractClaims = (paper.abstract ?? "")
    .split(/(?<=\.)\s+/)
    .filter((x) => !/warranted|needed|required|future|should|further/i.test(x))
    .join(" ");
  return inferDesignFromText(abstractClaims);
}

export function inferDesignFromText(text: string): string {
  const t = text.toLowerCase();
  if (/meta-analys|meta analys/.test(t)) return "meta-analiz";
  if (/systematic review/.test(t)) return "sistematik derleme";
  if (/randomi[sz]ed|randomly assigned|placebo-controlled/.test(t)) return "randomize kontrollü";
  if (/guideline|consensus statement/.test(t)) return "kılavuz / uzlaşı raporu";
  if (/\breview\b/.test(t)) return "derleme";
  if (/cohort|prospective|longitudinal/.test(t)) return "kohort";
  if (/case-control|case control/.test(t)) return "vaka-kontrol";
  if (/cross-sectional|nhanes|survey/.test(t)) return "kesitsel";
  if (/retrospective/.test(t)) return "retrospektif";
  return "belirtilmemiş";
}

export function extractSampleSize(abstract?: string): number | null {
  if (!abstract) return null;
  const toN = (x: string) => parseInt(x.replace(/,/g, ""), 10);
  const valid = (n: number) => n > 1 && n < 10_000_000;
  // Sayı + en fazla 4 niteleyici + kişi ismi ("65 intensive care nurses", "3100 ICU nurses").
  // Aynı cümlede birden çok grup sayılmışsa ("992 physicians and 3100 nurses") toplanır.
  const PERSON = "(?:participants|patients|subjects|adults|adolescents|children|infants|neonates|newborns|individuals|persons|people|women|men|mothers|fathers|parents|nurses|physicians|doctors|dentists|pharmacists|midwives|clinicians|students|pupils|teachers|workers|employees|residents|volunteers|respondents|caregivers|athletes|smokers|survivors|users|veterans|elderly|older adults|healthcare workers|cases|controls|pairs|dyads|families|households)";
  const re = new RegExp(`\\b(\\d[\\d,]{1,8})\\s+(?:(?!(?:years?|months?|weeks?|days?|hours?|old|aged|times)\\b)[A-Za-z-]+\\s+){0,4}?${PERSON}\\b`, "gi");
  for (const sentence of abstract.split(/(?<=[.;])\s+/)) {
    const nums = Array.from(sentence.matchAll(re), (m) => toN(m[1])).filter(valid);
    if (nums.length) return nums.length > 1 && /\band\b/i.test(sentence) ? nums.reduce((a, b) => a + b, 0) : nums[0];
  }
  // Kişi değil yayın/kayıt sayan ifadeler ("a total of 298 abstracts", "69 cross-sectional studies") örneklem değildir
  const NOT_PEOPLE = String.raw`(?!\s+(?:[A-Za-z-]+\s+){0,3}(?:studies|study|articles?|abstracts?|records?|trials?|papers?|publications?|reports?|RCTs?|reviews?|items?|questions?|sites?|centers?|centres?|hospitals?|schools?|countries|databases?)\b)`;
  const total = abstract.match(new RegExp(String.raw`\b(?:a total of|totally|overall,?)\s+([\d,]{2,9})\b` + NOT_PEOPLE, "i"));
  if (total && valid(toN(total[1]))) return toN(total[1]);
  const eq = abstract.match(new RegExp(String.raw`\b(?:n\s*=\s*)([\d,]{2,9})\b` + NOT_PEOPLE, "i"));
  if (eq && valid(toN(eq[1]))) return toN(eq[1]);
  return null;
}

/**
 * Özetten çalışmanın bulgusunu bildiren cümleyi seçer. Öncelik: sonuç (CONCLUSION) bölümü, sonra
 * bulgular (RESULTS/FINDINGS). Öneri/uygulama cümleleri ("Policymakers could use...", "... should be
 * supported", "PRACTICE IMPLICATIONS") bulgu değildir ve atlanır.
 */
export function extractKeyFinding(abstract?: string): string {
  if (!abstract) return "Özet mevcut değil; bulgu tam metinden doğrulanmalıdır.";
  const clean = abstract.replace(/\s*(?:Copyright|©)[^]*$/i, "").trim();
  const splitSentences = (t: string) => t.split(/(?<=\.)\s+(?=[A-Z])/).map((x) => x.trim()).filter(Boolean);
  const section = (labels: string) =>
    clean.match(new RegExp(String.raw`(?:^|\s)(?:${labels})\s*:\s*([^]*?)(?=\s+[A-Z][A-Z ]{3,}:|$)`))?.[1] ?? "";
  const RECOMMENDATION =
    /\b(?:should|could use|needs? to|must be|recommend\w*|policy ?makers?|implications?|further (?:research|studies|investigation)|future (?:research|studies)|warranted|are needed|is needed)\b/i;
  const FINDING_VERB =
    /\b(?:associat\w*|correlat\w*|influenc\w*|predict\w*|effect\w*|increas\w*|decreas\w*|reduc\w*|improv\w*|higher|lower|greater|significant\w*|odds|risk|we found|found that|showed?|revealed?|was related|were related)\b/i;
  const isFinding = (x: string) => !RECOMMENDATION.test(x) && !/^(?:we (?:aimed|investigated|examined)|the (?:aim|objective|purpose))/i.test(x);

  const conclusion = splitSentences(section("CONCLUSIONS?|INTERPRETATION"));
  const results = splitSentences(section("RESULTS?|FINDINGS"));
  let sentence =
    conclusion.find((x) => isFinding(x) && x.split(/\s+/).length >= 6) ??
    results.find((x) => isFinding(x) && FINDING_VERB.test(x)) ??
    results.find(isFinding);
  if (!sentence) {
    // Yapılandırılmamış özet: sonuç bildiren cümleyi, yoksa son uygun cümleyi al (ilk cümle genelde amaçtır)
    const sentences = splitSentences(clean.replace(/\b[A-Z][A-Z ]{3,}:\s*/g, ""));
    sentence =
      sentences.find((x) => isFinding(x) && /\b(?:we (?:found|conclude)|conclud|suggest|indicat|demonstrat|reduc|associated|no (?:significant )?(?:effect|difference|association))/i.test(x)) ??
      [...sentences].reverse().find(isFinding) ??
      conclusion[0] ??
      sentences[sentences.length - 1] ??
      clean;
  }
  return sentence.length > 320 ? `${sentence.slice(0, 317)}…` : sentence;
}

const DESIGN_SEGMENT = /\b(randomi[sz]ed|controlled trial|trial|meta-analys|systematic review|review|cohort|study|cross-sectional|protocol|guideline)\b/i;

/**
 * Popülasyonu tarif eden başlık parçaları değişken değildir. Konuya özgü liste yerine genel kalıp:
 * en fazla 3 niteleyici kelime + bir kişi/grup adı (children, adults, patients, nurses, students...),
 * ardından isteğe bağlı "with/aged/in ..." ("school-aged autistic children", "older adults with diabetes").
 */
const POPULATION_SEGMENT =
  /^(?:[\w'’-]+\s+){0,3}(?:children|child|adults?|adolescents?|youth|infants?|newborns?|neonates?|toddlers?|women|men|mothers|fathers|patients|subjects|individuals|people|persons|elderly|students|pupils|teachers|nurses|physicians|workers|employees|families|parents|caregivers|participants|athletes|volunteers|residents|population|veterans)\b(?:\s+(?:with|aged|in|of|from|undergoing)\b.*)?$/i;

/**
 * Tek başına bir tanı/durum adı ("Autism spectrum disorder (ASD)", "Type 2 diabetes mellitus",
 * "chronic kidney disease") popülasyonu tanımlar, sonuç değişkeni değildir. Konuya özgü liste yerine
 * tıbbi adlandırmanın genel son ekleri kullanılır.
 */
const DIAGNOSIS_ONLY =
  /^(?:[\w'’-]+\s+){0,4}(?:disorders?|disease|syndrome|disabilit(?:y|ies)|mellitus|deficiency|impairment)(?:\s*\([^)]*\))?$/i;

/** Başlıktaki popülasyon/bağlam ekini ("in older adults with ...", "among ...") ve desen ekini atar */
function trimTail(x: string): string {
  return x
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+(?:a|an)?\s*(?:systematic review|meta-analys\w*|randomi[sz]ed controlled trial|network meta-analys\w*|cohort study|cross-sectional study|pilot study|protocol)\b.*$/i, "")
    .replace(/\s+(?:in|among|for)\s+(?:(?:[\w'’-]+\s+){0,4})(?:children|adults?|adolescents?|patients|people|individuals|women|men|elderly|students|nurses|infants|participants|subjects|population)\b.*$/i, "")
    .replace(/\s+in\s+(?:(?:[\w'’-]+\s+){0,4})(?:disorders?|disease|syndrome|failure|deficiency)\b.*$/i, "")
    .replace(/[,;:\s]+$/, "")
    .trim();
}

function cleanVar(x: string): string {
  return trimTail(x).replace(/^(?:a|an|the)\s+/i, "").trim();
}

/**
 * Makalenin kendi başlığından bağımsız (müdahale/maruziyet) ve bağımlı (sonuç) değişkeni çıkarır.
 * Yalnızca İngilizce bilimsel başlıkların genel kalıpları tanınır; kalıp yoksa tahmin yapılmaz
 * (boş döner, tablo "özete bakınız" gösterir). Claude kullanılırken değişkenler zaten özetten çıkarılır.
 *  - "(Differential) effect(s)/efficacy/effectiveness/impact of X on/for Y"
 *  - "X and (the) risk of Y"
 *  - "X reduces/improves/lowers/increases/prevents Y"
 *  - "X for Y" (Y bir tanı adıysa sonuç belirsiz kalır)
 *  - "Treatment/management/prevention of X"
 */
export function extractStudyVariables(title: string): { independent: string[]; dependent: string } {
  const parts = title
    .replace(/[.?]\s*$/, "")
    .split(/\s*:\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  for (const part of parts) {
    const r = matchTitlePattern(part);
    if (r) return r;
  }
  return { independent: [], dependent: "" };
}

const DANGLING = /\b(?:at|to|in|of|for|with|a|an|the|and|or|on|by)$/i;

function matchTitlePattern(main: string): { independent: string[]; dependent: string } | null {
  const ok = (x: string) => x.length > 2 && !DESIGN_SEGMENT.test(x) && !POPULATION_SEGMENT.test(x);
  const dep = (y: string) => {
    let v = cleanVar(y).replace(/^(?:improving|reducing|preventing|increasing|decreasing|enhancing|promoting|the)\s+/i, "");
    // Sonucun sonundaki bağlam eki ("... in type 2 diabetes") sonuç değildir; "reduction in X" gibi ifadeler korunur
    if (!/^(?:change|reduction|increase|improvement|decline|decrease)s?\s+in\b/i.test(v)) v = v.replace(/\s+in\s+(?:[\w'’-]+\s*){1,5}$/i, "").trim();
    return ok(v) && !DIAGNOSIS_ONLY.test(v) ? v : "";
  };
  const indep = (x: string) => {
    const v = cleanVar(x);
    // "Comparative analysis of ...", "Evaluation of ..." bir müdahale değil, çalışmanın kendisidir
    if (/^(?:comparative|comparison|analysis|evaluation|assessment|investigation|overview|update)\b/i.test(v)) return [];
    return ok(v) && !DANGLING.test(v) && v.split(/\s+/).length <= 12 ? [v] : [];
  };
  const result = (x: string, y: string | null) => {
    const i = indep(x);
    if (i.length === 0) return null;
    return { independent: i, dependent: y === null ? "" : dep(y) };
  };

  let m = main.match(/^(?:[\w-]+\s+)?(?:effects?|efficacy|effectiveness|impact|influence|benefits?)\s+of\s+(.+?)\s+(?:on|for|in\s+(?:reducing|improving|preventing|increasing|decreasing|enhancing|promoting))\s+(.+)$/i);
  if (m) return result(m[1], m[2]);

  m = main.match(/^(.+?)\s+and\s+(?:the\s+)?risk\s+of\s+(.+)$/i);
  if (m) return result(m[1], m[2]);

  m = main.match(/^(.+?)\s+(?:reduces?|improves?|lowers?|increases?|prevents?|decreases?)\s+(.+)$/i);
  if (m && !DANGLING.test(m[1])) return result(m[1], m[2]);

  m = main.match(/^(treatment|management|prevention)\s+of\s+(.+)$/i);
  if (m) return { independent: [m[1]], dependent: dep(m[2]) };

  m = main.match(/^(.+?)\s+(?:for|to prevent|to reduce|to improve)\s+(.+)$/i);
  if (m) return result(m[1], m[2]);

  m = main.match(/^(?:[\w-]+\s+)?(?:effects?|efficacy|effectiveness|impact)\s+of\s+(.+)$/i);
  if (m) return result(m[1], null);

  return null;
}

export interface ModelStudyVariables {
  pmid?: string | number;
  independent?: string[] | string;
  dependent?: string;
}

const UNKNOWN = "özette belirtilmedi (özete bakınız)";

export function buildEvidenceTableFromPapers(
  papers: PaperLike[] | null | undefined,
  _vars: { independent?: string[]; dependent?: string } = {},
  max = 6,
  modelVariables?: ModelStudyVariables[] | null
): EvidenceRow[] {
  const byPmid = new Map<string, ModelStudyVariables>();
  for (const v of Array.isArray(modelVariables) ? modelVariables : []) {
    if (v && v.pmid !== undefined) byPmid.set(String(v.pmid).trim(), v);
  }
  return (papers || [])
    .filter(isVerifiedWork)
    .slice(0, max)
    .map((p) => {
      const fromModel = p.pmid ? byPmid.get(String(p.pmid)) : undefined;
      const heuristic = extractStudyVariables(p.title);
      const modelIndep = fromModel
        ? (Array.isArray(fromModel.independent) ? fromModel.independent : [fromModel.independent ?? ""]).map((x) => String(x).trim()).filter(Boolean)
        : [];
      const modelDep = fromModel ? String(fromModel.dependent ?? "").trim() : "";
      const independent = fromModel ? modelIndep : heuristic.independent;
      const dependent = fromModel ? modelDep : heuristic.dependent;
      const first = (p.authors?.[0] || "Anonim").replace(/\s+[A-Z]{1,3}$/, "");
      const etal = (p.authors?.length ?? 0) > 1 ? " ve ark." : "";
      return {
        study: `${first}${etal} (${p.year ?? "t.y."})`,
        sampleSize: extractSampleSize(p.abstract),
        design: inferStudyDesign(p),
        // Satırlar projenin değil, her çalışmanın kendi değişkenlerini gösterir
        independentVariables: independent.length ? independent : [UNKNOWN],
        dependentVariable: dependent || UNKNOWN,
        finding: extractKeyFinding(p.abstract),
        pmid: p.pmid,
        doi: p.doi,
        source: "pubmed" as const,
      };
    });
}
