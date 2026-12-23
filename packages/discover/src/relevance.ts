/**
 * PubMed sonuçlarını araştırma sorusuyla ilgisine göre süzer ve sıralar.
 * PubMed'in "relevance" sıralaması MeSH eşleşmeleri yüzünden konu dışı kayıtları (ör. tüberküloz
 * mevsimselliği) üst sıralara taşıyabildiğinden, sorgudaki her kavram grubunun başlık/özette
 * gerçekten geçip geçmediği kontrol edilir; derleme ve RCT gibi güçlü kanıtlar öne alınır.
 */

export interface RankablePaper {
  title: string;
  abstract?: string;
  publication_types?: string[];
}

/** "(a OR b) AND c AND (d)" → [["a","b"],["c"],["d"]] (yalnızca üst düzey AND'ler bölünür) */
export function parseQueryConcepts(query: string): string[][] {
  const groups: string[] = [];
  let depth = 0;
  let current = "";
  const tokens = query.split(/(\(|\)|\s+AND\s+)/i);
  for (const tok of tokens) {
    if (tok === undefined) continue;
    if (tok === "(") depth++;
    if (tok === ")") depth = Math.max(0, depth - 1);
    if (/^\s+AND\s+$/i.test(tok) && depth === 0) {
      groups.push(current);
      current = "";
      continue;
    }
    current += tok;
  }
  groups.push(current);

  return groups
    .map((g) =>
      g
        .replace(/\[[^\]]*\]/g, " ") // [tiab], [MeSH Terms]
        .replace(/[()"]/g, " ")
        .split(/\s+OR\s+|\s+AND\s+/i)
        .map((t) => t.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase())
        .filter((t) => t.length > 1 && !/^not$/i.test(t))
    )
    .filter((g) => g.length > 0);
}

/**
 * Popülasyon grubu: terimlerin tamamı bir "kişi" ismiyle biter (en fazla 3 niteleyici kelimeyle).
 * Konuya özgü liste yoktur: "adults", "nursing students", "orthodontic patients", "older women" vb.
 * Bu gruplar özette geçmeyebileceği için zorunlu tutulmaz, yalnızca puana katkı verir.
 */
const PERSON_NOUN =
  /^(?:[a-z0-9'’-]+\s+){0,3}(?:humans?|people|persons?|individuals?|adults?|children|child|adolescents?|youths?|teenagers?|infants?|newborns?|neonates?|toddlers?|elderly|aged|women|men|girls|boys|mothers|fathers|parents|families|caregivers|patients?|subjects|participants|volunteers|students?|pupils|learners|teachers|nurses|physicians|clinicians|workers|employees|athletes|residents|veterans|population|pregnan\w*)$/i;

export function isPopulationGroup(group: string[]): boolean {
  return group.every((t) => PERSON_NOUN.test(t.trim().replace(/\s+/g, " ")));
}

const STOP = new Set(["of", "the", "and", "in", "on", "for", "with", "to", "a", "an", "or", "by", "at", "as", "based", "related", "associated"]);

/** İngiliz/Amerikan yazım farklarını ve tireleri sadeleştirir */
export function normalizeText(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/our\b/g, "or")
    .replace(/our(?=[a-z])/g, "or") // behaviour(al) → behavior(al)
    .replace(/paedi/g, "pedi")
    .replace(/aemi/g, "emi") // anaemia → anemia
    .replace(/[-‐–/]/g, " ")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")} `;
}

/** Metni cümlelere böler (başlık ayrı bir cümle sayılır); normalleştirmeden ÖNCE çağrılmalı */
function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?;:])\s+(?=[A-Z0-9(])|\n+/)
    .map((s) => normalizeText(s))
    .filter((s) => s.trim().length > 0);
}

function contentWords(term: string): string[] {
  return normalizeText(term).trim().split(" ").filter((w) => w && !STOP.has(w));
}

/** Kelime kökü: çoğul/sıfat eklerini atar (behaviors/behavioral → behavior, infections → infection) */
function stem(w: string): string {
  if (w.length <= 4) return w;
  return w.replace(/(ies|es|s|al|ally|ly|ion|ions|ing|ed)$/, "") || w;
}

/** Kelime metinde var mı? Kısa kelimeler (≤3, sayı, kısaltma) tam eşleşmeli; uzunlar kök önekine göre */
function hasWord(word: string, tokens: string[]): boolean {
  if (word.length <= 3 || /^\d+$/.test(word)) return tokens.includes(word);
  const base = stem(word);
  return tokens.some((t) => t.startsWith(base) && t.length - base.length <= 6);
}

function escapeRe(w: string): string {
  return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function phraseIn(words: string[], sentence: string): boolean {
  const parts = words.map((w) => (w.length <= 3 || /^\d+$/.test(w) ? escapeRe(w) : `${escapeRe(stem(w))}[a-z]{0,6}`));
  return new RegExp(`\\b${parts.join("(?:\\s+[a-z0-9']+){0,1}\\s+")}\\b`).test(sentence);
}

/**
 * Bir terimin bir metindeki eşleşme derecesi [0,1]:
 *  - ifade olarak geçiyorsa 1,
 *  - tüm içerik kelimeleri AYNI cümlede geçiyorsa 0.85 ("hospitalization for heart failure"),
 *  - aksi halde tek bir cümlede bulunan kelimelerin oranı (kelimeler farklı cümlelere dağılmışsa
 *    eşleşme sayılmaz: "challenging procedures ... behavior analysis" ≠ "challenging behavior").
 */
export function termScore(term: string, sentences: string[]): number {
  const words = contentWords(term);
  if (words.length === 0) return 0;
  let best = 0;
  for (const s of sentences) {
    if (phraseIn(words, s)) return 1;
    const tokens = s.trim().split(" ");
    const found = words.filter((w) => hasWord(w, tokens)).length;
    const score = found === words.length ? (words.length === 1 ? 1 : 0.85) : found / words.length;
    if (score > best) best = score;
  }
  return best;
}

function groupScore(group: string[], sentences: string[]): number {
  return Math.max(0, ...group.map((t) => termScore(t, sentences)));
}

/** Bir kavram grubunun "eşleşti" sayılması için gereken en düşük derece */
export const MATCH_THRESHOLD = 0.6;

const DESIGN_BOOST: Array<[RegExp, number]> = [
  [/meta-analys|meta analys/i, 1.5],
  [/systematic review/i, 1.3],
  [/randomi[sz]ed controlled trial|randomi[sz]ed|placebo-controlled/i, 1.2],
  [/clinical trial/i, 0.6],
  [/cohort|prospective/i, 0.4],
];

/**
 * Başlıkta, sorguda olmayan özel bir hasta grubu tanımlanıyor mu? ("... in patients with chronic heart
 * failure", "... in chronic obstructive pulmonary disease"). Konu listesi kullanılmaz; kişi ismi + "with"
 * kalıbı ve tıbbi adlandırmanın genel son ekleri (disease/disorder/syndrome/failure...) aranır.
 * Bu çalışmalar elenmez (arka plan olarak değerlidir) ama popülasyonu eşleşen çalışmaların gerisine düşer.
 */
export function titlePopulationMismatch(title: string, concepts: string[][]): boolean {
  const t = normalizeText(title);
  const qualifiers: string[] = [];
  const withRe = /\b(?:patients|people|persons|individuals|adults|children|adolescents|women|men|subjects|survivors)\s+with\s+((?:[a-z0-9']+\s+){0,5}?[a-z0-9']+)(?=\s+(?:a|an|the|and|in|at|during|before|after|who|receiving|undergoing)\b|\s*$)/g;
  for (const m of t.matchAll(withRe)) qualifiers.push(m[1]);
  const dxRe = /\b(?:in|with|after|following)\s+((?:[a-z0-9']+\s+){0,4}(?:disease|diseases|disorder|disorders|syndrome|failure|insufficiency|deficiency|injury|cancer|carcinoma))\b/g;
  for (const m of t.matchAll(dxRe)) qualifiers.push(m[1]);
  if (qualifiers.length === 0) return false;
  const queryText = normalizeText(concepts.flat().join(" "));
  const queryTokens = queryText.trim().split(" ");
  // Niteleyicinin ayırt edici (genel olmayan) kelimelerinden hiçbiri sorguda geçmiyorsa uyumsuzdur
  const GENERIC = new Set(["chronic", "acute", "disease", "diseases", "disorder", "disorders", "syndrome", "failure", "severe", "mild", "moderate", "stable", "type", "early", "late", "primary", "secondary"]);
  return qualifiers.some((q) => {
    const words = contentWords(q).filter((w) => !GENERIC.has(w));
    if (words.length === 0) return false;
    return !words.some((w) => hasWord(w, queryTokens));
  });
}

export interface ScoredPaper<T> {
  paper: T;
  score: number;
  groupScores: number[];
  matchedGroups: number;
  totalGroups: number;
  /** Başlık, sorguda olmayan özel bir hasta grubunu tanımlıyor */
  populationMismatch: boolean;
  /** Popülasyon dışındaki tüm kavram grupları eşleşti */
  coreMatched: boolean;
}

export function scorePaper<T extends RankablePaper>(paper: T, concepts: string[][]): ScoredPaper<T> {
  const titleSentences = splitSentences(paper.title);
  const allSentences = [...titleSentences, ...splitSentences(paper.abstract ?? "")];

  let score = 0;
  const groupScores: number[] = [];
  for (const group of concepts) {
    const inTitle = groupScore(group, titleSentences);
    const inText = Math.max(inTitle, groupScore(group, allSentences));
    groupScores.push(inText);
    // başlıkta geçen kavram iki kat ağırlıklı; eşik altı kısmi eşleşmeler puan getirmez
    score += inTitle >= MATCH_THRESHOLD ? 2 * inTitle : inText >= MATCH_THRESHOLD ? inText : 0;
  }

  const typeText = `${(paper.publication_types ?? []).join(" ")} ${paper.title}`;
  for (const [re, boost] of DESIGN_BOOST) {
    if (re.test(typeText)) {
      score += boost;
      break;
    }
  }
  if (!paper.abstract) score -= 1;
  const populationMismatch = titlePopulationMismatch(paper.title, concepts);
  if (populationMismatch) score -= 2;

  const matched = groupScores.map((g) => g >= MATCH_THRESHOLD);
  const core = concepts.map((g, i) => ({ i, pop: isPopulationGroup(g) })).filter((c) => !c.pop).map((c) => c.i);
  const coreMatched = core.every((i) => matched[i]);
  return {
    paper,
    score,
    groupScores,
    matchedGroups: matched.filter(Boolean).length,
    totalGroups: concepts.length,
    coreMatched,
    populationMismatch,
  };
}

/**
 * Konuyla ilgili kayıtları döndürür. Konuya özgü kural yoktur; her sorgu için aynı ölçüt işler:
 * popülasyon dışındaki tüm kavram grupları başlık/özette, cümle düzeyinde ve en az
 * MATCH_THRESHOLD derecesinde geçmelidir. Kalanlar puana (başlık eşleşmesi + kanıt düzeyi) göre sıralanır.
 * Az sonuç kalırsa literature-gap alternatif bir sorguyla yeniden arar.
 */
export function rankByRelevance<T extends RankablePaper>(papers: T[], query: string, limit = 8): T[] {
  const concepts = parseQueryConcepts(query);
  if (concepts.length === 0) return papers.slice(0, limit);
  return papers
    .map((p) => scorePaper(p, concepts))
    .filter((s) => s.coreMatched)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.paper);
}
