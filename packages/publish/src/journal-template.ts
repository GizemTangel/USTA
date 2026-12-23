import type { AIProvider, CitableWork } from "@nokta/orchestrator";
import { formatReferenceList, NUMERIC_CITATION_REGEX } from "./citation-manager";

/**
 * Dergi şablon motoru (İP 4).
 *
 * Model her şablonda doğrulanmış kaynaklara [n] biçiminde atıf yapar; bu sayede atıf doğrulaması
 * (uydurma/aralık dışı atıfların temizlenmesi) şablondan bağımsız ve tek yerde kalır. Seçilen şablon
 * üretimden SONRA deterministik olarak uygulanır:
 *  - Vancouver: numaralı atıf, Vancouver/ICMJE kaynakçası (varsayılan, tıp dergileri).
 *  - APA 7: metin içi yazar-yıl atıfı ("(Yılmaz vd., 2021)"), alfabetik APA 7 kaynakçası.
 *  - IEEE: numaralı atıf, numaralı bölüm başlıkları, IEEE kaynakçası.
 * Ayrıca şablonun kelime kotası ve üslup notu üretim istemlerine otomatik aktarılır.
 */

export type JournalStyle = "vancouver" | "apa7" | "ieee";

export interface JournalTemplate {
  id: JournalStyle;
  label: string;
  description: string;
  /** İstemlerdeki "X-Y kelime" aralıklarının çarpanı */
  wordFactor: number;
  /** İstemlere eklenen üslup notu */
  styleNote: string;
}

export const JOURNAL_TEMPLATES: Record<JournalStyle, JournalTemplate> = {
  vancouver: {
    id: "vancouver",
    label: "Vancouver (tıp dergileri: Lancet, BMJ, Nature tarzı)",
    description: "Numaralı atıf, katı kelime sınırı, klinik öncelikli ton.",
    wordFactor: 1,
    styleNote:
      "Hedef dergi biçimi Vancouver/ICMJE'dir (tıp dergileri). Kısa, doğrudan ve klinik öncelikli bir dil kullan; kelime sınırını aşma.",
  },
  apa7: {
    id: "apa7",
    label: "APA 7 (sosyal bilimler, psikoloji, eğitim, hemşirelik)",
    description: "Yazar-yıl atıfı, alfabetik kaynakça, kuramsal çerçeveye daha geniş yer.",
    wordFactor: 1.15,
    styleNote:
      "Hedef dergi biçimi APA 7'dir (sosyal ve davranış bilimleri). Kuramsal çerçeveye ve kavram tanımlarına biraz daha geniş yer ver; edilgen yerine mümkün olduğunca açık ve akıcı bir akademik dil kullan.",
  },
  ieee: {
    id: "ieee",
    label: "IEEE (biyomedikal mühendislik, teknik dergiler)",
    description: "Numaralı atıf ve bölüm başlıkları, kısa teknik anlatım.",
    wordFactor: 0.85,
    styleNote:
      "Hedef dergi biçimi IEEE'dir (teknik/biyomühendislik). Kısa, teknik ve ölçülebilir ifadeler kullan; yöntem ayrıntılarını (ölçüm araçları, parametreler, analiz adımları) net yaz.",
  },
};

export function resolveJournalStyle(value: unknown): JournalStyle {
  return value === "apa7" || value === "ieee" ? value : "vancouver";
}

/** "300-500 kelime" → şablon çarpanıyla ölçeklenmiş aralık (10'a yuvarlanır) */
export function scaleWordRanges(prompt: string, factor: number): string {
  if (factor === 1) return prompt;
  const round = (n: number) => Math.max(10, Math.round((n * factor) / 10) * 10);
  return prompt.replace(/(\d{2,4})\s*[-–]\s*(\d{2,4})(\s*kelime)/g, (_m, a: string, b: string, tail: string) => {
    return `${round(Number(a))}-${round(Number(b))}${tail}`;
  });
}

/** Sağlayıcıyı sarar: her isteme şablonun kelime kotası ve üslup notu uygulanır */
export function withJournalStyle(provider: AIProvider, style: JournalStyle): AIProvider {
  const t = JOURNAL_TEMPLATES[style];
  if (style === "vancouver") return provider;
  return {
    name: provider.name,
    complete: (prompt: string) =>
      provider.complete(
        `${scaleWordRanges(prompt, t.wordFactor)}\n\nDERGİ ŞABLONU: ${t.styleNote} Atıfları yine yalnızca [n] biçiminde yap; biçim dönüşümünü sistem yapacaktır.`
      ),
  };
}

// ---------------------------------------------------------------------------
// Yazar adları
// ---------------------------------------------------------------------------

interface AuthorName {
  surname: string;
  initials: string[]; // ["J", "A"]
}

/** "Smith JA" / "Smith, J. A." / "van der Berg J" → { surname, initials } */
export function parseAuthor(raw: string): AuthorName {
  const s = raw.replace(/\./g, " ").replace(/,/g, " ").replace(/\s+/g, " ").trim();
  const tokens = s.split(" ");
  const last = tokens[tokens.length - 1] ?? "";
  if (tokens.length > 1 && /^[A-ZÇĞİÖŞÜ]{1,3}$/.test(last)) {
    return { surname: tokens.slice(0, -1).join(" "), initials: last.split("") };
  }
  // Baş harf yoksa (ör. kurum yazar) tamamı soyadı sayılır
  return { surname: s, initials: [] };
}

function surnameOf(work: CitableWork): string {
  const first = work.authors?.[0];
  return first ? parseAuthor(first).surname : work.title.split(/\s+/).slice(0, 3).join(" ");
}

function cleanTitle(title: string): string {
  return title.trim().replace(/[.\s]+$/, "");
}

function cleanDoi(doi?: string): string | undefined {
  return doi ? doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim() : undefined;
}

function journalName(work: CitableWork): string {
  return (work.journal || work.journal_abbrev || "").trim().replace(/\.$/, "");
}

// ---------------------------------------------------------------------------
// APA 7
// ---------------------------------------------------------------------------

/** Türkçe metin için APA 7 metin içi atıf: (Yılmaz, 2020), (Yılmaz ve Kaya, 2020), (Yılmaz vd., 2020) */
export function apaInText(work: CitableWork): string {
  const names = (work.authors || []).map((a) => parseAuthor(a).surname).filter(Boolean);
  const year = work.year ?? "t.y.";
  if (names.length === 0) return `${surnameOf(work)}, ${year}`;
  if (names.length === 1) return `${names[0]}, ${year}`;
  if (names.length === 2) return `${names[0]} ve ${names[1]}, ${year}`;
  return `${names[0]} vd., ${year}`;
}

export function formatApaReference(work: CitableWork): string {
  const authors = (work.authors || []).map(parseAuthor);
  const fmt = (a: AuthorName) => (a.initials.length ? `${a.surname}, ${a.initials.map((i) => `${i}.`).join(" ")}` : a.surname);
  let authorStr = "";
  if (authors.length === 1) authorStr = fmt(authors[0]);
  else if (authors.length > 1 && authors.length <= 20)
    authorStr = `${authors.slice(0, -1).map(fmt).join(", ")}, & ${fmt(authors[authors.length - 1])}`;
  else if (authors.length > 20) authorStr = `${authors.slice(0, 19).map(fmt).join(", ")}, ... ${fmt(authors[authors.length - 1])}`;

  const parts: string[] = [];
  const year = `(${work.year ?? "t.y."}).`;
  parts.push(authorStr ? `${authorStr.replace(/\.$/, "")}. ${year}` : `${cleanTitle(work.title)}. ${year}`);
  if (authorStr) parts.push(`${cleanTitle(work.title)}.`);
  const journal = journalName(work);
  if (journal) {
    let src = `*${journal}*`;
    if (work.volume) src += `, *${work.volume}*`;
    if (work.issue) src += `(${work.issue})`;
    if (work.pages) src += `, ${work.pages.replace(/-/g, "–")}`;
    parts.push(`${src}.`);
  }
  const doi = cleanDoi(work.doi);
  if (doi) parts.push(`https://doi.org/${doi}`);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// IEEE
// ---------------------------------------------------------------------------

export function formatIeeeReference(work: CitableWork, no: number): string {
  const authors = (work.authors || []).map(parseAuthor);
  const fmt = (a: AuthorName) => (a.initials.length ? `${a.initials.map((i) => `${i}.`).join(" ")} ${a.surname}` : a.surname);
  let authorStr = "";
  if (authors.length > 6) authorStr = `${fmt(authors[0])} et al.`;
  else if (authors.length === 1) authorStr = fmt(authors[0]);
  else if (authors.length === 2) authorStr = `${fmt(authors[0])} and ${fmt(authors[1])}`;
  else if (authors.length > 2) authorStr = `${authors.slice(0, -1).map(fmt).join(", ")}, and ${fmt(authors[authors.length - 1])}`;

  const bits: string[] = [];
  if (authorStr) bits.push(authorStr);
  bits.push(`"${cleanTitle(work.title)},"`);
  const journal = journalName(work);
  const pub: string[] = [];
  if (journal) pub.push(`*${journal}*`);
  if (work.volume) pub.push(`vol. ${work.volume}`);
  if (work.issue) pub.push(`no. ${work.issue}`);
  if (work.pages) pub.push(`pp. ${work.pages.replace(/-/g, "–")}`);
  if (work.year) pub.push(String(work.year));
  const doi = cleanDoi(work.doi);
  if (doi) pub.push(`doi: ${doi}`);
  const head = bits.join(", ").replace(/,"$/, ',"');
  return `[${no}] ${head} ${pub.join(", ")}.`.replace(/\s+/g, " ").replace(/\.\.$/, ".");
}

// ---------------------------------------------------------------------------
// Uygulama
// ---------------------------------------------------------------------------

const REF_HEADING = /\n##\s*Kaynaklar\s*\n[\s\S]*$/;

function expand(group: string): number[] {
  const out: number[] = [];
  for (const part of group.split(",")) {
    const [a, b] = part.split(/[-–]/).map((x) => parseInt(x.trim(), 10));
    if (!isNaN(a) && !isNaN(b) && b >= a && b - a < 50) for (let n = a; n <= b; n++) out.push(n);
    else if (!isNaN(a)) out.push(a);
  }
  return out;
}

/** IEEE: üst düzey bölüm başlıklarını numaralandırır (Özet, Kaynaklar ve tamamlanacak bilgiler hariç) */
function numberIeeeHeadings(text: string): string {
  let n = 0;
  return text.replace(/^##\s+(?!\d+\.\s)(.+)$/gm, (line, title: string) => {
    if (/^(Özet|Abstract|Kaynaklar|Tamamlanması Gereken Bilgiler)\b/i.test(title.trim())) return line;
    n += 1;
    return `## ${n}. ${title.trim()}`;
  });
}

/**
 * Üretilmiş (Vancouver numaralı) makaleye seçilen dergi şablonunu uygular.
 * @param references Metindeki [n] numaralarının sırasıyla karşılık geldiği kaynaklar (finalizeCitations çıktısı)
 */
export function applyJournalTemplate(manuscript: string, references: CitableWork[], style: JournalStyle): string {
  if (style === "vancouver") return manuscript;

  const body = manuscript.replace(REF_HEADING, "").trimEnd();
  const hasRefSection = REF_HEADING.test(manuscript);

  if (style === "ieee") {
    const list =
      references.length > 0
        ? `## Kaynaklar\n\n${references.map((r, i) => formatIeeeReference(r, i + 1)).join("\n\n")}\n`
        : formatReferenceList([]);
    return `${numberIeeeHeadings(body)}\n\n${hasRefSection || references.length ? list : ""}`.trim();
  }

  // APA 7
  let text = body.replace(NUMERIC_CITATION_REGEX, (match: string, group: string, offset: number, whole: string) => {
    const works = expand(group)
      .map((n) => references[n - 1])
      .filter((w): w is CitableWork => Boolean(w));
    if (works.length === 0) return match;
    // Anlatı atfı: "Hjetland ve ark. [3]" → "Hjetland vd. (2021)"
    if (works.length === 1) {
      const before = whole.slice(Math.max(0, offset - 60), offset);
      const surname = surnameOf(works[0]);
      const narrative = before.match(/([\p{L}'’-]+)(\s+(?:ve ark\.|ve arkadaşları|vd\.|et al\.))?\s*$/u);
      if (narrative && narrative[1].toLocaleLowerCase("tr") === surname.toLocaleLowerCase("tr")) {
        return `(${works[0].year ?? "t.y."})`;
      }
    }
    const sorted = [...works].sort((a, b) => apaInText(a).localeCompare(apaInText(b), "tr"));
    return `(${sorted.map(apaInText).join("; ")})`;
  });
  text = text.replace(/\s+ve ark\.\s+\((\d{4}|t\.y\.)\)/g, " vd. ($1)");

  const sortedRefs = [...references].sort((a, b) => formatApaReference(a).localeCompare(formatApaReference(b), "tr"));
  const list =
    sortedRefs.length > 0 ? `## Kaynaklar\n\n${sortedRefs.map(formatApaReference).join("\n\n")}\n` : formatReferenceList([]);
  return `${text}\n\n${hasRefSection || references.length ? list : ""}`.trim();
}
