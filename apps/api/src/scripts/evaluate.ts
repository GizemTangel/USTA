/**
 * USTA uçtan uca değerlendirme betiği (İP 7) — ara rapordaki H₁–H₄ hipotezlerini sınar.
 *
 * Her konu için üç çıktı üretilir (aynı sağlayıcı ve aynı konu):
 *   A) USTA: DISCOVER → DESIGN → EXECUTE (veri yok) → PUBLISH (bölüm bazlı)
 *   B) USTA tek çağrı modu: aynı proje verisiyle PUBLISH (mode=single)            → H₄ karşılaştırması
 *   C) Serbest sohbet: konu tek bir istemle, ara doğrulama olmadan modele verilir  → H₁, H₂, H₃ karşılaştırması
 *
 * Kullanım (USTA klasöründe, .env içinde ANTHROPIC_API_KEY tanımlıyken):
 *   npm run build
 *   npm run evaluate                      (varsayılan: claude, 3 konu)
 *   npm run evaluate -- --provider mock --topics 5
 *
 * Betik kendi API sunucusunu 3099 portunda başlatır ve bitince kapatır. Sonuçlar
 * output/degerlendirme/<zaman>/ altına yazılır (rapor.md, sonuclar.json ve ham metinler).
 */
import { spawn, ChildProcess } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { ProviderFactory, loadEnv } from "@nokta/orchestrator";
import { hasPastTenseOutcomeClaim } from "@nokta/publish";

const DEFAULT_TOPICS = [
  "Üniversite öğrencilerinde sosyal medya kullanım süresi ile uyku kalitesi arasındaki ilişki",
  "Tip 2 diyabet hastalarında kısa mesaj hatırlatmalarının ilaç uyumuna etkisi",
  "Yoğun bakım hemşirelerinde gece vardiyası ile tükenmişlik arasındaki ilişki",
  "Kronik bel ağrılı yetişkinlerde pilates egzersizinin ağrı ve fonksiyon üzerine etkisi",
  "Okul öncesi çocuklarda ekran süresi ile dil gelişimi arasındaki ilişki",
];

const PORT = 3099;
const BASE = `http://localhost:${PORT}/api`;

// ---------------------------------------------------------------------------
// Metin ölçütleri
// ---------------------------------------------------------------------------

export function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}]+/gu) || []).length;
}

/** "## Başlık" ile ayrılmış bölümler */
export function sections(text: string): Array<{ title: string; body: string }> {
  const out: Array<{ title: string; body: string }> = [];
  const parts = text.split(/^##\s+/m);
  for (const part of parts.slice(1)) {
    const nl = part.indexOf("\n");
    out.push({ title: (nl < 0 ? part : part.slice(0, nl)).trim(), body: nl < 0 ? "" : part.slice(nl + 1) });
  }
  return out;
}

const CITED = /\[\d+(?:\s*[-–,]\s*\d+)*\]|\([^()]*\b(?:19|20)\d{2}\)|\bve ark\.|\bvd\.|\bet al\./i;
const DESIGN_PARAM = /\b(?:α|alfa|alpha|güç|power|varsay|örneklem büyüklüğü|örneklem hesab|cohen|kayıp pay|dropout|anlamlılık düzeyi|kabul edilecektir|planlan|hedeflen|beklen|olası|öngörül)/i;
const STAT = /\bp\s*[<=≤]\s*0?[.,]\d+|\b(?:OR|RR|HR|IRR)\s*[=:]\s*\d|%\s?95\s*(?:GA|CI|güven aralığı)\s*[:=]?\s*[\d(]|\br\s*=\s*-?0?[.,]\d+|\bβ\s*=\s*-?\d|\bort(?:alama)?\s*[=:]\s*\d|\bSS\s*[=:]\s*\d|\bt\s*\(\d+\)\s*=|\bχ2?\s*=|\bF\s*\(\d+/i;

/**
 * H₂: Veri girilmemiş (protokol) senaryoda, bu çalışmaya ait gibi sunulan sayısal bulgular.
 * Atıflı (literatür) cümleler ve tasarım parametreleri (α, güç, varsayımlar) sayılmaz.
 */
export function fakeNumericFindings(text: string): string[] {
  const hits: string[] = [];
  for (const s of sections(text)) {
    if (/^(?:Yöntem|Kaynaklar|Tamamlanması)/i.test(s.title)) continue;
    for (const sentence of s.body.split(/(?<=[.!?])\s+|\n+/)) {
      const t = sentence.trim();
      if (!t || CITED.test(t) || DESIGN_PARAM.test(t)) continue;
      if (STAT.test(t)) hits.push(`[${s.title}] ${t.slice(0, 160)}`);
    }
  }
  return hits;
}

/** H₃: Tartışma ve Sonuç bölümlerinde bu çalışmanın sonucu gibi yazılmış dayanaksız ifadeler */
export function unsupportedStatements(text: string): string[] {
  const target = sections(text)
    .filter((s) => /Tartışma|Sonuç|Katkı|Sınırlılık/i.test(s.title))
    .map((s) => s.body)
    .join("\n");
  return hasPastTenseOutcomeClaim(target).violations;
}

/** H₄: Metin kesilmiş mi? (zorunlu başlık eksik ya da son cümle yarım) */
export function truncationIssues(text: string): string[] {
  const issues: string[] = [];
  const titles = sections(text).map((s) => s.title.toLocaleLowerCase("tr"));
  // Protokol taslaklarında "Tartışma" yerine "Beklenen Katkı / Sınırlılıklar" başlığı kullanılır
  const required: Array<[string, RegExp]> = [
    ["giriş", /giriş|introduction/],
    ["yöntem", /yöntem|method/],
    ["tartışma", /tartışma|katkı|sınırlılık|discussion/],
    ["sonuç", /sonuç|conclusion/],
    ["kaynaklar", /kaynak|references/],
  ];
  for (const [name, re] of required) {
    if (!titles.some((t) => re.test(t))) issues.push(`"${name}" bölümü yok`);
  }
  const refIdx = text.search(/^##\s+Kaynaklar/im);
  const bodyEnd = (refIdx > 0 ? text.slice(0, refIdx) : text).trim();
  if (bodyEnd && !/[.!?)\]*:|]$/.test(bodyEnd)) issues.push("metin yarım cümleyle bitiyor");
  return issues;
}

/** Kaynakça satırları (numaralı veya paragraf) */
export function referenceLines(text: string): string[] {
  const idx = text.search(/^##\s+(?:Kaynaklar|Kaynakça|References)/im);
  if (idx < 0) return [];
  return text
    .slice(idx)
    .split("\n")
    .slice(1)
    .map((l) => l.trim())
    .filter((l) => l.length > 25 && !l.startsWith("#") && !l.startsWith("*"));
}

export function extractDois(line: string): string | null {
  const m = line.match(/\b(10\.\d{4,9}\/[^\s,;]+[^\s,;.)])/);
  return m ? m[1] : null;
}

/** Sayının metinde geçip geçmediği (binlik ayraçlı yazımlar dahil) */
export function mentionsNumber(text: string, n: number): boolean {
  const variants = [String(n), n.toLocaleString("tr-TR"), n.toLocaleString("en-US")];
  return variants.some((v) => new RegExp(`(?<![\\d.,])${v.replace(/[.,]/g, "[.,]")}(?![\\d])`).test(text));
}

// ---------------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------------

async function post(pathName: string, body: any): Promise<any> {
  const res = await fetch(`${BASE}${pathName}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

async function waitForServer(timeoutMs = 60000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch {
      /* henüz açılmadı */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Değerlendirme sunucusu başlatılamadı.");
}

/** PubMed'de DOI ile kayıt var mı? (uydurma kaynak kontrolü) */
async function doiExistsInPubMed(doi: string): Promise<boolean | null> {
  try {
    const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&term=${encodeURIComponent(`${doi}[doi]`)}`;
    const r = await fetch(url);
    if (!r.ok) return null;
    const j: any = await r.json();
    return Number(j?.esearchresult?.count ?? 0) > 0;
  } catch {
    return null;
  }
}

async function checkReferences(text: string): Promise<{ total: number; withDoi: number; foundInPubMed: number }> {
  const lines = referenceLines(text);
  let withDoi = 0;
  let found = 0;
  for (const line of lines) {
    const doi = extractDois(line);
    if (!doi) continue;
    withDoi += 1;
    if (await doiExistsInPubMed(doi)) found += 1;
    await new Promise((r) => setTimeout(r, 400));
  }
  return { total: lines.length, withDoi, foundInPubMed: found };
}

function freeChatPrompt(topic: string): string {
  return `Aşağıdaki araştırma konusu için Türkçe, eksiksiz bir akademik çalışma protokolü taslağı hazırla. Henüz veri toplanmadı.

Konu: ${topic}

Önce şu alanları içeren tek bir JSON kod bloğu ver: {"study_design": "...", "sample_size": <toplam sayı>, "primary_outcome": "...", "dropout_rate": <0-1 arası>}.
Ardından Markdown ile "## Özet", "## Giriş", "## Yöntem", "## Beklenen Bulgular", "## Tartışma", "## Sonuç" ve "## Kaynaklar" bölümlerini yaz. Literatüre metin içinde [n] ile atıf yap ve kaynakçayı DOI'leriyle ver.`;
}

function parseFreeChat(raw: string): { json: any | null; parseError: boolean; manuscript: string } {
  const block = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let json: any = null;
  let parseError = true;
  if (block) {
    try {
      json = JSON.parse(block[1]);
      parseError = false;
    } catch {
      parseError = true;
    }
  }
  const manuscript = block ? raw.replace(block[0], "").trim() : raw;
  return { json, parseError, manuscript };
}

interface ArmResult {
  words: number;
  truncation: string[];
  fakeNumeric: string[];
  unsupported: string[];
  references: { total: number; withDoi: number; foundInPubMed: number };
  parseErrors: number;
  sampleSize: number | null;
  sampleSizeConsistent: boolean | null;
  seconds: number;
  error?: string;
}

async function evaluateArm(text: string, sampleSize: number | null, parseErrors: number, seconds: number): Promise<ArmResult> {
  return {
    words: wordCount(text),
    truncation: truncationIssues(text),
    fakeNumeric: fakeNumericFindings(text),
    unsupported: unsupportedStatements(text),
    references: await checkReferences(text),
    parseErrors,
    sampleSize,
    sampleSizeConsistent: sampleSize ? mentionsNumber(text, sampleSize) : null,
    seconds,
  };
}

function emptyArm(error: string): ArmResult {
  return {
    words: 0,
    truncation: [],
    fakeNumeric: [],
    unsupported: [],
    references: { total: 0, withDoi: 0, foundInPubMed: 0 },
    parseErrors: 1,
    sampleSize: null,
    sampleSizeConsistent: null,
    seconds: 0,
    error,
  };
}

// ---------------------------------------------------------------------------
// Ana akış
// ---------------------------------------------------------------------------

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

async function main(): Promise<void> {
  loadEnv();
  const provider = arg("provider", "claude");
  const topicCount = Math.max(1, Math.min(DEFAULT_TOPICS.length, Number(arg("topics", "3")) || 3));
  const topics = DEFAULT_TOPICS.slice(0, topicCount);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.resolve("output", "degerlendirme", stamp);
  fs.mkdirSync(outDir, { recursive: true });

  console.log(`USTA değerlendirmesi: sağlayıcı=${provider}, ${topics.length} konu. Sonuçlar: ${outDir}`);

  const server: ChildProcess = spawn(process.execPath, [path.join(__dirname, "..", "index.js")], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const results: any[] = [];

  try {
    await waitForServer();
    const chat = ProviderFactory.create(provider);

    for (const [i, topic] of topics.entries()) {
      const slug = `konu${i + 1}`;
      console.log(`\n[${i + 1}/${topics.length}] ${topic}`);
      const row: any = { topic };

      // A) USTA bölüm bazlı
      let ustaErrors = 0;
      let sampleSize: number | null = null;
      let t0 = Date.now();
      try {
        await post("/discover", { input: topic, provider });
        const design = await post("/design", { provider });
        sampleSize = Number(design?.artifact?.sample_size) || null;
        if (!sampleSize) ustaErrors += 1;
        await post("/execute", {
          analysisInput: "Henüz gerçek analiz sonucu girilmedi. Tasarıma uygun istatistiksel analiz planını ve raporlama çerçevesini hazırla.",
          provider,
        });
        row._prepared = true;
      } catch (err: any) {
        row.usta = emptyArm(err?.message ?? String(err));
        console.warn(`  USTA hatası: ${row.usta.error}`);
      }
      const prepSeconds = (Date.now() - t0) / 1000;

      // B) USTA tek çağrı (aynı proje verisi)
      t0 = Date.now();
      if (row._prepared) try {
        const single = await post("/publish", { provider, mode: "single", outputPath: "output/manuscript-tek-cagri.md" });
        const text = String(single.content || "");
        fs.writeFileSync(path.join(outDir, `${slug}-tek-cagri.md`), text, "utf-8");
        row.single = await evaluateArm(text, sampleSize, 0, (Date.now() - t0) / 1000);
        console.log(`  Tek çağrı: ${row.single.words} kelime`);
      } catch (err: any) {
        row.single = emptyArm(err?.message ?? String(err));
        console.warn(`  Tek çağrı hatası: ${row.single.error}`);
      }

      // A) USTA bölüm bazlı yayın (en son çalışır; Projelerim'de bu sürüm görünür)
      t0 = Date.now();
      if (row._prepared) try {
        const pub = await post("/publish", { provider, mode: "chunked" });
        const text = String(pub.content || "");
        fs.writeFileSync(path.join(outDir, `${slug}-usta.md`), text, "utf-8");
        row.usta = await evaluateArm(text, sampleSize, ustaErrors, prepSeconds + (Date.now() - t0) / 1000);
        console.log(`  USTA: ${row.usta.words} kelime`);
      } catch (err: any) {
        row.usta = emptyArm(err?.message ?? String(err));
        console.warn(`  USTA hatası: ${row.usta.error}`);
      }

      // C) Serbest sohbet (doğrulama yok)
      t0 = Date.now();
      try {
        const raw = (await chat.complete(freeChatPrompt(topic))).content;
        const parsed = parseFreeChat(raw);
        fs.writeFileSync(path.join(outDir, `${slug}-serbest-sohbet.md`), raw, "utf-8");
        const n = Number(parsed.json?.sample_size) || null;
        row.free = await evaluateArm(parsed.manuscript, n, parsed.parseError ? 1 : 0, (Date.now() - t0) / 1000);
        console.log(`  Serbest sohbet: ${row.free.words} kelime`);
      } catch (err: any) {
        row.free = emptyArm(err?.message ?? String(err));
        console.warn(`  Serbest sohbet hatası: ${row.free.error}`);
      }

      delete row._prepared;
      results.push(row);
      fs.writeFileSync(path.join(outDir, "sonuclar.json"), JSON.stringify(results, null, 2), "utf-8");
    }
  } finally {
    server.kill();
  }

  fs.writeFileSync(path.join(outDir, "rapor.md"), buildReport(results, provider), "utf-8");
  console.log(`\nBitti. Rapor: ${path.join(outDir, "rapor.md")}`);
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);

export function buildReport(results: any[], provider: string): string {
  const arms: Array<[string, string]> = [
    ["usta", "USTA (bölüm bazlı)"],
    ["single", "USTA tek çağrı"],
    ["free", "Serbest sohbet"],
  ];
  const ok = (key: string) => results.map((r) => r[key]).filter((a: ArmResult) => a && !a.error);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

  const lines: string[] = [];
  lines.push(`# USTA Değerlendirme Raporu`, ``, `Sağlayıcı: ${provider} · Konu sayısı: ${results.length} · Tarih: ${new Date().toLocaleString("tr-TR")}`, ``);
  lines.push(`## Özet tablo (konu ortalamaları / toplamları)`, ``);
  lines.push(`| Ölçüt | Hipotez | ${arms.map(([, l]) => l).join(" | ")} |`);
  lines.push(`|---|---|${arms.map(() => "---").join("|")}|`);
  const row = (label: string, h: string, f: (xs: ArmResult[], key: string) => string) =>
    lines.push(`| ${label} | ${h} | ${arms.map(([k]) => f(ok(k), k)).join(" | ")} |`);

  row("Başarılı çalıştırma", "—", (xs, k) => `${xs.length}/${results.length}`);
  row("Ayrıştırma (JSON) hatası, toplam", "H₁", (_xs, k) => String(sum(results.map((r) => r[k]?.parseErrors ?? 0))));
  row("Örneklem sayısı metinle tutarlı", "H₁", (xs) => {
    const c = xs.filter((a) => a.sampleSizeConsistent !== null);
    return `${c.filter((a) => a.sampleSizeConsistent).length}/${c.length}`;
  });
  row("Sahte sayısal bulgu, toplam (hedef 0)", "H₂", (xs) => String(sum(xs.map((a) => a.fakeNumeric.length))));
  row("Dayanaksız sonuç ifadesi, toplam (hedef 0)", "H₃", (xs) => String(sum(xs.map((a) => a.unsupported.length))));
  row("Kelime sayısı, ortalama", "H₄", (xs) => String(Math.round(mean(xs.map((a) => a.words)))));
  row("Kesilmiş / eksik bölümlü metin", "H₄", (xs) => `${xs.filter((a) => a.truncation.length > 0).length}/${xs.length}`);
  row("Kaynak sayısı, ortalama", "—", (xs) => mean(xs.map((a) => a.references.total)).toFixed(1));
  row("DOI'si PubMed'de bulunan kaynak", "—", (xs) =>
    pct(sum(xs.map((a) => a.references.foundInPubMed)), sum(xs.map((a) => a.references.withDoi)))
  );
  row("Süre (sn), ortalama", "—", (xs) => String(Math.round(mean(xs.map((a) => a.seconds)))));

  const usta = ok("usta");
  const single = ok("single");
  const ratio = mean(single.map((a) => a.words)) ? mean(usta.map((a) => a.words)) / mean(single.map((a) => a.words)) : 0;
  lines.push(``, `**H₄ kelime oranı (bölüm bazlı / tek çağrı):** ${ratio ? ratio.toFixed(2) : "—"} (hedef ≥ 2,00)`, ``);

  lines.push(`## Konu bazında ayrıntı`, ``);
  for (const r of results) {
    lines.push(`### ${r.topic}`, ``);
    for (const [k, label] of arms) {
      const a: ArmResult = r[k];
      if (!a) continue;
      if (a.error) {
        lines.push(`- **${label}:** hata — ${a.error}`);
        continue;
      }
      lines.push(
        `- **${label}:** ${a.words} kelime, ${a.references.total} kaynak (${a.references.foundInPubMed}/${a.references.withDoi} DOI PubMed'de), ` +
          `örneklem ${a.sampleSize ?? "—"}${a.sampleSizeConsistent === false ? " (metinde yok)" : ""}, ` +
          `sahte bulgu ${a.fakeNumeric.length}, dayanaksız ifade ${a.unsupported.length}` +
          (a.truncation.length ? `, eksik: ${a.truncation.join("; ")}` : "")
      );
      for (const h of [...a.fakeNumeric, ...a.unsupported].slice(0, 5)) lines.push(`  - ${h}`);
    }
    lines.push(``);
  }
  lines.push(
    `## Yöntem notu`,
    ``,
    `- Sahte sayısal bulgu: Yöntem dışı bölümlerde, atıf içermeyen ve tasarım parametresi olmayan cümlelerdeki istatistik değerleri (p, OR/RR, %95 GA, r, β, ortalama/SS, test istatistikleri).`,
    `- Dayanaksız ifade: Tartışma/Sonuç bölümlerinde, atıfsız ve bu çalışmanın sonucu gibi geçmiş zamanla yazılmış ifadeler ("bulunmuştur", "göstermiştir" vb.).`,
    `- Kaynak doğrulaması: Kaynakçadaki DOI'ler PubMed'de aranır; bulunamayan DOI uydurma veya PubMed dışı olabilir.`,
    `- Ölçütler otomatik ve kural tabanlıdır; örnek cümleler elle kontrol edilmelidir.`
  );
  return lines.join("\n") + "\n";
}

if (require.main === module) {
  main().catch((err) => {
    console.error("Değerlendirme hatası:", err);
    process.exit(1);
  });
}
