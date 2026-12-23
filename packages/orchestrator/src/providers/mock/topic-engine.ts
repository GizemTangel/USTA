/**
 * USTA kural tabanlı konu motoru (0-token).
 * Türkçe araştırma fikrinden PICO bileşenlerini, çalışma desenini, sonuç tipini,
 * önerilen ölçekleri ve İngilizce PubMed sorgusunu API çağrısı yapmadan çıkarır.
 * Mock sağlayıcı ve ileride 0-token RAG modu bu motoru kullanır.
 */

export type OutcomeType = "count" | "binary" | "continuous";
export type StudyDesign = "randomize_kontrollu" | "kohort" | "kesitsel" | "vaka_kontrol" | "retrospektif";

export interface TopicAnalysis {
  raw: string;
  intervention: string;
  population: string; // yalın hâl: "yetişkinler"
  populationPhrase: string; // metindeki hâl: "yetişkinlerde"
  setting: string; // "kış aylarında"
  outcome: string;
  comparison: string;
  isInterventional: boolean;
  studyDesign: StudyDesign;
  outcomeType: OutcomeType;
  scales: string[];
  englishQuery: string;
  researchQuestion: string;
  title: string;
}

const POPULATION_STEMS = [
  "yetişkin", "erişkin", "çocuk", "ergen", "adölesan", "bebek", "yenidoğan", "yaşlı", "geriatrik",
  "kadın", "erkek", "gebe", "hamile", "anne", "öğrenci", "hasta", "birey", "çalışan", "hemşire",
  "hekim", "sporcu", "asker", "katılımcı", "diyabetli", "obez", "sigara içen", "postmenopozal",
];

const INTERVENTION_STEMS = [
  "takviye", "tedavi", "uygulama", "eğitim", "program", "müdahale", "ilaç", "egzersiz", "terapi",
  "aşı", "diyet", "destek", "danışmanlık", "rehabilitasyon", "cerrahi", "kullanımı", "protokol",
];

const RISK_FACTOR_STEMS = ["sigara", "diyabet", "obezite", "hipertansiyon", "alkol", "stres", "yaş", "cinsiyet", "sosyoekonomik", "beslenme"];
const PROCEDURE_STEMS = ["implant", "protez", "dolgu", "cerrahi", "kanal tedavisi", "ameliyat", "greft", "ortodonti"];

const PLACEBO_STEMS = ["takviye", "ilaç", "aşı", "tablet", "kapsül", "vitamin", "probiyotik"];

/** Türkçe → İngilizce (MeSH uyumlu) terim sözlüğü; uzun ifadeler önce eşleşir */
const TERM_DICTIONARY: Array<[string, string]> = [
  ["üst solunum yolu enfeksiyon", "upper respiratory tract infections"],
  ["alt solunum yolu enfeksiyon", "lower respiratory tract infections"],
  ["solunum yolu enfeksiyon", "respiratory tract infections"],
  ["d vitamini", "vitamin D"],
  ["uygulamalı davranış analiz", "applied behavior analysis"],
  ["erken yoğun davranışsal", "early intensive behavioral intervention"],
  ["problem davranış", "problem behavior"],
  ["davranış sorun", "problem behavior"],
  ["otizm", "autism"],
  ["dikkat eksikliği", "ADHD"],
  ["ebeveyn eğitim", "parent training"],
  ["bilişsel davranışçı", "cognitive behavioral therapy"],
  ["c vitamini", "vitamin C"],
  ["b12 vitamini", "vitamin B12"],
  ["omega-3", "omega-3 fatty acids"],
  ["dental implant", "dental implants"],
  ["implant", "dental implants"],
  ["periodont", "periodontitis"],
  ["diş çürüğü", "dental caries"],
  ["ağız sağlığı", "oral health"],
  ["tip 2 diyabet", "type 2 diabetes mellitus"],
  ["diyabet", "diabetes mellitus"],
  ["hipertansiyon", "hypertension"],
  ["obezite", "obesity"],
  ["sigara", "smoking"],
  ["anksiyete", "anxiety"],
  ["kaygı", "anxiety"],
  ["depresyon", "depression"],
  ["uyku", "sleep"],
  ["ağrı", "pain"],
  ["egzersiz", "exercise"],
  ["fiziksel aktivite", "physical activity"],
  ["probiyotik", "probiotics"],
  ["covid", "COVID-19"],
  ["grip", "influenza"],
  ["aşı", "vaccination"],
  ["takviye", "supplementation"],
  ["gebe", "pregnant women"],
  ["hamile", "pregnant women"],
  ["yenidoğan", "infant, newborn"],
  ["çocuk", "child"],
  ["ergen", "adolescent"],
  ["yaşlı", "aged"],
  ["yetişkin", "adults"],
  ["erişkin", "adults"],
  ["kış", "~winter"], // "~" = bağlam terimi; sorguyu daraltmamak için kullanılmaz
  ["yaşam kalitesi", "quality of life"],
  ["astım", "asthma"],
  ["kanser", "neoplasms"],
  ["inme", "stroke"],
  ["kalp yetmezliği", "heart failure"],
  ["böbrek", "kidney diseases"],
  ["otizm", "autism spectrum disorder"],
  ["demans", "dementia"],
  ["alzheimer", "Alzheimer disease"],
  ["yapay zeka", "artificial intelligence"],
  ["mobil uygulama", "mobile applications"],
  ["hemşirelik", "nursing"],
  ["emzirme", "breast feeding"],
  ["anemi", "anemia"],
  ["ishal", "diarrhea"],
  ["kabızlık", "constipation"],
  ["migren", "migraine"],
  ["osteoporoz", "osteoporosis"],
  ["demir", "iron"],
];

/** Konuya göre geçerli ölçekler (Türkçe geçerlik-güvenirliği yapılmış olanlar öncelikli) */
const SCALE_RULES: Array<[RegExp, string[]]> = [
  [/solunum yolu|enfeksiyon|soğuk algınlığı|grip/i, ["WURSS-21 (Wisconsin Üst Solunum Yolu Semptom Anketi)"]],
  [/implant|diş|ağız|oral|periodont/i, ["OHIP-14 (Ağız Sağlığı Etki Profili)"]],
  [/anksiyete|kaygı/i, ["GAD-7 (Yaygın Anksiyete Bozukluğu Ölçeği)"]],
  [/depresyon/i, ["PHQ-9 (Hasta Sağlık Anketi)"]],
  [/uyku/i, ["PUKİ (Pittsburgh Uyku Kalitesi İndeksi)"]],
  [/ağrı/i, ["VAS (Görsel Analog Skala)"]],
  [/yaşam kalitesi/i, ["SF-36 (Kısa Form-36)"]],
  [/fiziksel aktivite|egzersiz/i, ["IPAQ (Uluslararası Fiziksel Aktivite Anketi)"]],
];

function normalize(text: string): string {
  return text.replace(/["“”]/g, "").replace(/\s+/g, " ").replace(/[?.!]+$/, "").trim();
}

function lower(text: string): string {
  return text.toLocaleLowerCase("tr-TR");
}

function capitalize(text: string): string {
  if (!text) return text;
  return text.charAt(0).toLocaleUpperCase("tr-TR") + text.slice(1);
}

/** Cümle içinde kullanım: "Probiyotik kullanımı" → "probiyotik kullanımı"; "D vitamini" korunur */
function inSentence(text: string): string {
  if (text.length > 1 && /\p{Lu}/u.test(text[0]) && /\p{Ll}/u.test(text[1])) {
    return text.charAt(0).toLocaleLowerCase("tr-TR") + text.slice(1);
  }
  return text;
}

/** Başlık biçimi: her kelimenin ilk harfi büyük ("ve", "ile" gibi bağlaçlar hariç) */
export function titleCase(text: string): string {
  const minor = new Set(["ve", "ile", "veya", "ya", "da", "de", "ki", "bir", "mi", "mı"]);
  return text
    .split(" ")
    .map((w, i) => (i > 0 && minor.has(lower(w)) ? lower(w) : capitalize(w)))
    .join(" ");
}

const VOWELS = "aeıioöuüAEIİOÖUÜ";

/** "takviyesinin" → "takviyesi", "sigaranın" → "sigara", "egzersizin" → "egzersiz" */
export function stripGenitive(word: string): string {
  const m = word.match(/^(.*?)(n[ıiuü]n|[ıiuü]n)$/i);
  if (!m) return word;
  const stem = m[1];
  if (m[2].length === 3 && stem && VOWELS.includes(stem[stem.length - 1])) return stem;
  if (m[2].length === 2 && stem && !VOWELS.includes(stem[stem.length - 1])) return stem;
  return word;
}

/** "yetişkinlerde" → "yetişkinler" */
export function stripLocative(word: string): string {
  return word.replace(/(n?d[ae]|n?t[ae])$/i, "");
}

function isLocative(word: string): boolean {
  return /(d[ae]|t[ae])$/i.test(word) && word.length > 3 && !/^(ve|ile|de|da)$/i.test(word);
}

function isGenitive(word: string): boolean {
  return /(n[ıiuü]n|[ıiuü]n)$/i.test(word) && stripGenitive(word) !== word;
}

function containsStem(text: string, stems: string[]): boolean {
  const l = lower(text);
  return stems.some((s) => l.includes(s));
}

export function buildEnglishQuery(text: string): string {
  const l = lower(text);
  const found: Array<{ idx: number; term: string }> = [];
  const used: Array<[number, number]> = [];
  for (const [tr, en] of TERM_DICTIONARY) {
    const idx = l.indexOf(tr);
    if (idx < 0) continue;
    const end = idx + tr.length;
    if (used.some(([a, b]) => idx < b && end > a)) continue; // daha uzun eşleşmenin içinde
    used.push([idx, end]);
    if (!found.some((f) => f.term === en)) found.push({ idx, term: en });
  }
  if (found.length === 0) {
    // sözlükte yoksa anlamlı kelimeleri olduğu gibi kullan
    return l
      .split(/[,\s]+/)
      .filter((w) => w.length > 3)
      .slice(0, 5)
      .join(" ");
  }
  return found
    .filter((f) => !f.term.startsWith("~"))
    .sort((a, b) => a.idx - b.idx)
    .map((f) => (f.term.includes(" ") || f.term.includes(",") ? `(${f.term})` : f.term))
    .join(" AND ");
}

/**
 * Sonuç değişkeninin ölçüm düzeyini belirler (konu sözlüğü kullanmaz, yalnızca ölçüm biçimini anlatan
 * genel ifadelere bakar). Metinde "birincil" sonuç belirtilmişse yalnızca o kısım değerlendirilir.
 *  - sayım: kişi başına olay sayısı/sıklığı (epizot, atak, kaç kez)
 *  - ikili: bir olayın olup olmaması / bir eşiğe ulaşma (oranı, görülme, gelişme, başarı, ölüm, nüks...)
 *  - sürekli: diğer tüm ölçümler (puan, düzey, basınç, süre, değer...) — en sık ölçüm düzeyi olduğu için varsayılan
 */
export function detectOutcomeType(outcome: string): OutcomeType {
  let l = lower(outcome);
  const primary = l.match(/birincil(?:\s+sonuç)?(?:\s+olarak)?[:\s]+([^;.]+)/);
  if (primary) l = primary[1];
  else l = l.split(/;|ikincil/)[0];
  // Ölçek/puan ve fizyolojik/biyokimyasal düzeyler süreklidir, sıklık sözcüğü geçse bile
  if (/ölçe[kğ]|puan|skor|score|checklist|anket|envanter|şiddet|düzey|seviye|değer|basın[çc]|ortalama|süre(?:si)?\b|miktar|konsantrasyon|indeks/.test(l)) return "continuous";
  if (/sıklı|sayısı|epizo[dt]|atak|kaç kez|olay hızı/.test(l)) return "count";
  if (/oranı|yüzdesi|görülme|gelişme|gelişimi|insidans|prevalans|ölüm|mortalite|nüks|remisyon|var\s*\/\s*yok|evet\s*\/\s*hayır|ulaşma|riski\b/.test(l)) return "binary";
  return "continuous";
}

/** Tasarım metninden kol (grup) sayısını çıkarır: "üç kollu", "3-arm" vb. Varsayılan 2. */
export function detectArmCount(text: string): number {
  const l = lower(text);
  if (/dört kollu|4 kollu|four[- ]arm|4[- ]arm/.test(l)) return 4;
  if (/üç kollu|3 kollu|three[- ]arm|3[- ]arm|üç gruplu|3 gruplu/.test(l)) return 3;
  return 2;
}

export function recommendScales(text: string): string[] {
  for (const [re, scales] of SCALE_RULES) if (re.test(text)) return scales;
  return [];
}

function designLabel(design: StudyDesign): string {
  return {
    randomize_kontrollu: "Randomize Kontrollü Çalışma",
    kohort: "Kohort Çalışması",
    kesitsel: "Kesitsel Çalışma",
    vaka_kontrol: "Vaka-Kontrol Çalışması",
    retrospektif: "Retrospektif Çalışma",
  }[design];
}

export function analyzeTopic(input: string): TopicAnalysis {
  const raw = normalize(input);
  let intervention = "";
  let outcome = "";
  let population = "";
  let populationPhrase = "";
  let settingWords: string[] = [];

  // Kalıp 1: "<P/bağlam>-da <I>-nin <O> üzerine/üzerindeki etkisi" veya "<I>-nin <O>-ya etkisi" (yönelme hâli)
  const effectOn = raw.match(/^(.+?)\s+(?:üzerindeki|üzerine|üzerinde|üstündeki)\s+(?:etkisi|etkileri|etkinliği|rolü)$/i);
  const effectDative = effectOn ? null : raw.match(/^(.+?[ae])\s+(?:etkisi|etkileri|etkinliği|katkısı)$/i);
  const effect = effectOn ?? effectDative;
  // Kalıp 2: "<I> ile <O> arasındaki ilişki" / "<I> ve <O> ilişkisi"
  const relation = raw.match(/^(.+?)\s+(?:ile|ve)\s+(.+?)\s+(?:arasındaki ilişki|ilişkisi|arasındaki bağlantı)$/i);

  if (effect) {
    const words = effect[1].split(" ");
    if (effectDative) words[words.length - 1] = words[words.length - 1].replace(/(?:n|y)?[ae]$/i, "");
    // Tamlayan eki: ünlüden sonra "-nın/-nin" güçlü işarettir; ünsüzden sonra "-ın/-in" belirsizdir
    // (ör. "klorheksidin" bir kelimenin kendisidir). Önce güçlü olanların sonuncusu, yoksa ilk belirsiz olan alınır.
    const strong = (w: string) => /[aeıioöuü]n[ıiuü]n$/i.test(w);
    const candidates = words.map((w, i) => ({ w, i })).filter(({ w, i }) => i < words.length - 1 && isGenitive(w));
    const strongOnes = candidates.filter((c) => strong(c.w));
    const pick = strongOnes.length ? strongOnes[strongOnes.length - 1] : candidates[0];
    const gi = pick ? pick.i : -1;
    // Tamlayandan önceki son lokatif kelimeye kadar olan kısım bağlam/popülasyondur ("Yaşlı bireylerde")
    let lastLoc = -1;
    words.forEach((w, i) => { if (isLocative(w) && (gi < 0 || i < gi)) lastLoc = i; });
    const context = words.slice(0, lastLoc + 1);
    let rest: string[];
    if (gi >= 0) {
      intervention = [...words.slice(lastLoc + 1, gi), stripGenitive(words[gi])].join(" ");
      rest = words.slice(gi + 1);
    } else {
      const body = words.slice(lastLoc + 1);
      intervention = body.slice(0, Math.max(1, Math.min(2, body.length - 1))).join(" ");
      rest = body.slice(Math.max(1, Math.min(2, body.length - 1)));
    }
    // Sonuç öbeğinin başındaki tamlayan bir kişi grubuysa popülasyondur ("öğrencilerin akademik başarısı")
    if (rest.length > 1 && isGenitive(rest[0]) && containsStem(rest[0], POPULATION_STEMS)) {
      population = stripGenitive(rest[0]);
      populationPhrase = `${stripGenitive(rest[0])}de`.replace(/([aıou][^aeıioöuü]*)de$/i, "$1da");
      rest = rest.slice(1);
    }
    // Sonuç öbeğinin içindeki lokatif kişi grubu da popülasyondur ("... yetişkinlerde üst solunum yolu ...")
    const restPop = rest.findIndex((w) => isLocative(w) && containsStem(w, POPULATION_STEMS));
    if (restPop >= 0 && rest.length > 1 && !population) {
      populationPhrase = rest[restPop];
      population = stripLocative(rest[restPop]);
      rest = rest.filter((_, i) => i !== restPop);
    }
    outcome = rest.join(" ");
    if (context.length) {
      let popIdx = -1;
      context.forEach((w, i) => { if (containsStem(w, POPULATION_STEMS)) popIdx = i; });
      if (popIdx >= 0 && !population) {
        populationPhrase = context.slice(0, popIdx + 1).join(" ");
        population = [...context.slice(0, popIdx), stripLocative(context[popIdx])].join(" ");
        settingWords = context.slice(popIdx + 1);
      } else {
        settingWords = context;
      }
    }
  } else if (relation) {
    intervention = relation[1];
    outcome = relation[2];
  } else {
    // Anahtar kelime listesi: "diyabet, implant, sigara"
    let parts = raw.split(/\s*,\s*/).filter(Boolean);
    if (parts.length < 2) parts = raw.split(/\s+(?:ve|ile)\s+/i).filter(Boolean);
    if (parts.length >= 2) {
      const pop = parts.find((p) => containsStem(p, POPULATION_STEMS));
      if (pop) population = pop;
      const candidates = parts.filter((p) => p !== pop);
      // Risk faktörü olmayan terim sonuç değişkenidir; işlem/cihaz terimleri "başarısı" ile sonuçlandırılır
      const outcomeTerm = [...candidates].reverse().find((p) => !containsStem(p, RISK_FACTOR_STEMS)) ?? candidates[candidates.length - 1];
      const exposures = candidates.filter((p) => p !== outcomeTerm);
      intervention = exposures.length > 1 ? `${exposures.slice(0, -1).join(", ")} ve ${exposures[exposures.length - 1]}` : exposures[0] ?? outcomeTerm;
      outcome = containsStem(outcomeTerm, PROCEDURE_STEMS) && !/başarı|sonuç|oranı/i.test(outcomeTerm) ? `${outcomeTerm} başarısı` : outcomeTerm;
    } else {
      intervention = raw;
      outcome = "birincil sonuç değişkeni [Öneri: tanımlanmalı]";
    }
  }

  // Lokatif bir popülasyon başka yerde geçiyorsa yakala
  if (!population) {
    const w = raw.split(" ").find((x) => isLocative(x) && containsStem(x, POPULATION_STEMS));
    if (w) { populationPhrase = w; population = stripLocative(w); }
  }
  if (!population) population = "hedef popülasyon [Öneri: yaş aralığı ve dahil etme ölçütleri tanımlanmalı]";
  if (!populationPhrase) populationPhrase = "";

  const setting = settingWords.join(" ");
  const isInterventional = containsStem(intervention, INTERVENTION_STEMS);
  const placebo = containsStem(intervention, PLACEBO_STEMS);
  const comparison = isInterventional
    ? placebo
      ? "Plasebo alan grup"
      : "Standart bakım / rutin uygulama alan grup"
    : `${capitalize(intervention)} maruziyeti olmayan grup`;
  const studyDesign: StudyDesign = isInterventional ? "randomize_kontrollu" : "kesitsel";
  const outcomeType = detectOutcomeType(outcome);
  const scales = recommendScales(raw);
  const englishQuery = buildEnglishQuery(raw);

  const lead = [populationPhrase, setting].filter(Boolean).join(" ");
  const subject = lead ? `${lead} ${inSentence(intervention)}` : intervention;
  const researchQuestion = isInterventional
    ? `${capitalize(subject)}, ${lower(comparison.replace(/ alan grup$/, ""))} ile karşılaştırıldığında ${inSentence(outcome)} üzerinde anlamlı bir etki göstermekte midir?`
    : `${capitalize(subject)} ile ${inSentence(outcome)} arasında anlamlı bir ilişki var mıdır?`;

  // Başlık: kalıplı cümlelerde kullanıcının kendi ifadesi, anahtar kelimelerde PICO'dan kurulur
  const titleBase = effect || relation ? raw : `${subject} ile ${inSentence(outcome)} İlişkisi`;
  const title = `${titleCase(titleBase)}: ${designLabel(studyDesign)} Protokolü`;

  return {
    raw,
    intervention: capitalize(intervention),
    population: capitalize(population),
    populationPhrase,
    setting,
    outcome: capitalize(outcome),
    comparison,
    isInterventional,
    studyDesign,
    outcomeType,
    scales,
    englishQuery,
    researchQuestion,
    title,
  };
}

/** İstatistik test önerisi (sonuç tipi + desen) */
export function recommendTest(outcomeType: OutcomeType, interventional: boolean): { test: string; label: string; rationale: string } {
  if (outcomeType === "count") {
    return {
      test: "poisson_regression",
      label: "Poisson (aşırı yayılım varsa negatif binom) regresyon",
      rationale: "Sonuç değişkeni bir sayım (olay sıklığı) olduğu için gruplar arası oran karşılaştırması Poisson regresyonla, aşırı yayılım (overdispersion) saptanırsa negatif binom regresyonla yapılmalıdır; sonuç oran oranı (IRR) ve %95 güven aralığı ile raporlanır.",
    };
  }
  if (outcomeType === "continuous") {
    return interventional
      ? { test: "ancova", label: "ANCOVA (başlangıç değerine göre düzeltilmiş)", rationale: "Sürekli sonuç değişkeninin gruplar arası karşılaştırmasında başlangıç değerine göre düzeltilmiş ANCOVA önerilir; normallik sağlanmazsa Mann-Whitney U kullanılır." }
      : { test: "independent_t_test", label: "Bağımsız örneklem t-testi / doğrusal regresyon", rationale: "Sürekli sonuç değişkeni için gruplar arası karşılaştırma t-testi ile, karıştırıcılara göre düzeltme doğrusal regresyonla yapılır; normallik sağlanmazsa Mann-Whitney U kullanılır." };
  }
  return {
    test: "binary_logistic_regression",
    label: "Ki-kare testi ve ikili lojistik regresyon",
    rationale: "İkili sonuç değişkeni için gruplar arası oranlar ki-kare testi ile karşılaştırılır; karıştırıcılara göre düzeltilmiş etki büyüklüğü ikili lojistik regresyonla (OR, %95 GA) hesaplanır.",
  };
}
