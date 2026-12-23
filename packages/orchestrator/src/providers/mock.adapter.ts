import { AIProvider, AIResponse } from "./types";
import {
  analyzeTopic,
  buildEnglishQuery,
  detectOutcomeType,
  recommendScales,
  recommendTest,
  titleCase,
} from "./mock/topic-engine";
import { buildEvidenceTableFromPapers } from "../utils/evidence";

/**
 * Mock (çevrimdışı) sağlayıcı — API anahtarı olmadan uçtan uca demo için.
 * Kural tabanlı konu motoru (topic-engine) ile kullanıcının konusundan PICO, desen, ölçek,
 * istatistik planı ve makale bölümlerini üretir. Sayısal sonuç UYDURMAZ: kullanıcı veri
 * girmediyse yalnızca analiz planı yazar. Kaynaklar yalnızca sisteme verilen gerçek PubMed
 * listesinden [n] ile atıflanır.
 */

interface Pico {
  P: string;
  I: string;
  C: string;
  O: string;
}

interface ReferenceItem {
  no: number;
  title: string;
  year?: number;
  citation?: string;
}

const DESIGN_LABEL: Record<string, string> = {
  randomize_kontrollu: "randomize kontrollü",
  kohort: "kohort",
  kesitsel: "kesitsel",
  vaka_kontrol: "vaka-kontrol",
  retrospektif: "retrospektif",
};

function json(obj: unknown): AIResponse {
  return { content: JSON.stringify(obj) };
}

function lowerFirst(text: string): string {
  if (text.length > 1 && /\p{Lu}/u.test(text[0]) && /\p{Ll}/u.test(text[1])) {
    return text.charAt(0).toLocaleLowerCase("tr-TR") + text.slice(1);
  }
  return text;
}

/** Prompt içindeki ilk dengeli JSON nesnesini (belirtilen işaretten sonra) çözer */
/** Güç analizini kullanılan yönteme göre (IRR / oranlar / Cohen d) Türkçe cümleye çevirir */
export function describePowerAnalysis(pa: any, n: number): string {
  const per = pa?.per_group ?? Math.ceil(n / 2);
  const a = pa?.assumptions ?? {};
  const note = pa?.note ?? "";
  if (pa?.method === "negative_binomial_rates") {
    return `Birincil sonuç bir sayım değişkeni olduğundan örneklem büyüklüğü ${pa?.method_label ?? "negatif binom modeline dayalı hız oranı yaklaşımıyla"} yöntemiyle hesaplanmıştır: kontrol grubunda kişi başına ${a.control_mean} olay, hedef insidans hızı oranı (IRR) ${a.rate_ratio}, aşırı yayılım parametresi k=${a.dispersion_k}, α=0.05 ve %80 güç varsayımıyla grup başına ${per}, toplam ${n} katılımcı gerekmektedir (%10 kayıp payı dahil). ${note}`;
  }
  if (pa?.method === "two_proportions") {
    return `Örneklem büyüklüğü iki oranın karşılaştırılmasına göre, kontrol grubunda %${Math.round((a.p_control ?? 0) * 100)} ve müdahale grubunda %${Math.round((a.p_intervention ?? 0) * 100)} olay oranı, α=0.05 ve %80 güç varsayımıyla grup başına ${per}, toplam ${n} katılımcı olarak hesaplanmıştır (%10 kayıp payı dahil). ${note}`;
  }
  return `Örneklem büyüklüğü normal yaklaşımla, Cohen d=${a.cohen_d ?? pa?.effect_size ?? 0.5}, α=0.05 ve %80 güç varsayımıyla grup başına ${per}, toplam ${n} katılımcı olarak hesaplanmıştır (%10 kayıp payı dahil). ${note}`;
}

function extractJsonAfter(prompt: string, marker: string): any | null {
  const at = prompt.indexOf(marker);
  if (at < 0) return null;
  const start = prompt.indexOf("{", at + marker.length);
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  for (let i = start; i < prompt.length; i++) {
    const ch = prompt[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(prompt.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function parsePicoFromMarkdown(md: string): Pico | null {
  const get = (k: string) => md.match(new RegExp(`^\\s*-\\s*${k}\\s*:\\s*(.+)$`, "m"))?.[1]?.trim();
  const P = get("P"), I = get("I"), C = get("C"), O = get("O");
  return P && I && O ? { P, I, C: C || "Karşılaştırma grubu", O } : null;
}

function cite(refs: ReferenceItem[], ...nums: number[]): string {
  const valid = nums.filter((n) => n >= 1 && n <= refs.length);
  return valid.length ? ` [${valid.join(", ")}]` : "";
}

/** Normal yaklaşımla iki grup için örneklem (d=0.5, α=0.05, güç=0.80, %10 kayıp) */
function defaultPowerAnalysis(groups: 1 | 2) {
  const zAlpha = 1.959964, zBeta = 0.841621, d = 0.5, dropout = 0.1;
  const base = Math.pow((zAlpha + zBeta) / d, 2);
  const perGroup = Math.ceil((groups === 2 ? 2 * base : base) / (1 - dropout));
  return {
    effect_size: d,
    alpha: 0.05,
    power: 0.8,
    dropout_rate: dropout,
    groups,
    per_group: perGroup,
    total: perGroup * groups,
    note: "[Öneri: orta düzey etki büyüklüğü (Cohen d=0.5) varsayılmıştır; pilot veri veya literatürdeki etki büyüklüğü ile güncellenmelidir]",
  };
}

export class MockAdapter implements AIProvider {
  readonly name = "mock";
  private model: string;

  constructor(model = "mock-model") {
    this.model = model;
  }

  async complete(prompt: string): Promise<AIResponse> {
    if (prompt.includes('"pubmed_query"')) return this.pubmedQuery(prompt);

    if (/SADECE ## Özet bölümünü yaz/.test(prompt)) return { content: this.abstract(prompt) };
    const section = prompt.match(/SADECE ## (.+?) bölümünü yaz/);
    if (section) return { content: this.section(prompt, section[1].trim()) };

    const lower = prompt.toLowerCase();
    if (lower.includes("publish fazı asistanı")) return { content: this.fullManuscript(prompt) };
    if (lower.includes("execute fazı asistanı") || lower.includes("analiz girdisi:")) return this.execute(prompt);
    if (lower.includes("design fazı asistanı") || lower.includes("idea.md içeriği:")) return this.design(prompt);
    return this.discover(prompt);
  }

  // ---------------------------------------------------------------- DISCOVER
  private pubmedQuery(prompt: string): AIResponse {
    const idea = prompt.match(/Araştırma fikri:\s*"([\s\S]*?)"\s*$/m)?.[1] ?? prompt.match(/Araştırma fikri:\s*"([^"]*)"/)?.[1] ?? "";
    return json({ pubmed_query: buildEnglishQuery(idea) });
  }

  private discover(prompt: string): AIResponse {
    const input = prompt.match(/Kullanıcı girdisi:\s*"([\s\S]*?)"\s*\n/)?.[1]?.trim()
      ?? prompt.match(/^(?:DISCOVER|input):\s*(.+)$/im)?.[1]?.trim()
      ?? "akademik araştırma konusu";
    const t = analyzeTopic(input);

    const total = Number(prompt.match(/toplam (\d+) kayıt/)?.[1] ?? 0);
    // Listeleme prompt'a JSON.stringify ile girdiği için satır sonları "\n" olarak kaçışlı gelebilir
    const refCount = (prompt.match(/(?:^|\n|\\n)\[(\d+)\] /g) || []).length;
    const pLine = t.setting ? `${t.population} (${t.setting})` : t.population;
    const ctxPhrase = [t.populationPhrase, t.setting].filter(Boolean).join(" ");

    let gap: string;
    if (refCount > 0) {
      const all = Array.from({ length: Math.min(refCount, 3) }, (_, i) => i + 1);
      gap =
        `PubMed taramasında konuyla ilişkili ${total} kayıt bulunmuş olup alandaki çalışmalar arasında derleme ve klinik çalışmalar yer almaktadır [${all.join(", ")}]. ` +
        `Ancak ${ctxPhrase ? `${ctxPhrase} ` : ""}${lowerFirst(t.intervention)} ile ${lowerFirst(t.outcome)} arasındaki ilişkiye dair bulguların; doz/uygulama süresi, sonuç tanımları ve popülasyon özellikleri açısından heterojen olabileceği değerlendirilmektedir. ` +
        `Bu nedenle standart bir protokolle yürütülecek, sonuç tanımı açık bir çalışmaya gereksinim olduğu düşünülmektedir.`;
    } else {
      gap =
        `Bu oturumda doğrulanmış bir literatür taraması sonucu bulunmadığından literatür boşluğu bir ön hipotez olarak yazılmıştır. ` +
        `${capitalizeTr(lowerFirst(t.intervention))} ile ${lowerFirst(t.outcome)} arasındaki ilişkinin ${ctxPhrase || "hedef popülasyonda"} yeterince incelenmemiş olabileceği değerlendirilmektedir; bu varsayım PubMed taramasıyla doğrulanmalıdır.`;
    }

    const artifact =
      `## Araştırma Sorusu\n${t.researchQuestion}\n\n` +
      `## PICO\n- P: ${pLine}\n- I: ${t.intervention}\n- C: ${t.comparison}\n- O: ${t.outcome}\n\n` +
      `## Literatür Boşluğu\n${gap}`;

    return json({
      content: "Araştırma sorun ve PICO hazır. Literatür boşluğunu aşağıda görebilirsin.",
      choices: ["Araştırma sorusunu onayla", "PICO'yu düzenle", "DESIGN fazına geç"],
      concept_decomposition: [t.intervention, t.population, t.outcome].filter(Boolean),
      socratic_questions: [
        `${t.outcome} nasıl ve hangi süre boyunca ölçülecek?`,
        t.isInterventional
          ? `${t.intervention} için doz/uygulama protokolü ve uyum nasıl izlenecek?`
          : `${t.intervention} maruziyeti hangi ölçütle sınıflandırılacak?`,
      ],
      artifact,
    });
  }

  // ---------------------------------------------------------------- DESIGN
  private design(prompt: string): AIResponse {
    const ideaMd = prompt.split("idea.md içeriği:")[1] ?? prompt;
    const rq = ideaMd.match(/## Araştırma Sorusu\s*\n+([^\n]+)/)?.[1]?.trim() ?? "";
    const pico = parsePicoFromMarkdown(ideaMd) ?? (() => {
      const t = analyzeTopic(rq || "araştırma konusu");
      return { P: t.population, I: t.intervention, C: t.comparison, O: t.outcome };
    })();

    const interventional = /takviye|tedavi|uygulama|eğitim|program|müdahale|ilaç|egzersiz|terapi|aşı|kullanım|plasebo/i.test(`${pico.I} ${pico.C}`);
    const studyDesign = interventional ? "randomize_kontrollu" : "kesitsel";
    const power = defaultPowerAnalysis(2);
    const memory = extractJsonAfter(prompt, "[Previous Phase Context from project-memory.json]:");
    const evidence = buildEvidenceTableFromPapers(memory?.seed_papers, { independent: [pico.I], dependent: pico.O });
    const scales = recommendScales(`${pico.I} ${pico.O} ${rq}`);

    const artifact = {
      title: `${titleCase(`${pico.I} ve ${lowerFirst(pico.O)}`)}: ${titleCase(DESIGN_LABEL[studyDesign])} Çalışma`,
      study_design: studyDesign,
      sample_size: power.total,
      power_analysis: power,
      variables: { dependent: pico.O, independent: [pico.I] },
      comparison: pico.C,
      selected_scales: scales,
      survey_url: null,
      pico,
      inclusion_criteria: [
        `${pico.P} tanımına uyan bireyler`,
        "Çalışmaya katılmayı yazılı onamla kabul eden bireyler",
        /çocuk|ergen|bebek/i.test(pico.P) ? "[Öneri: yaş aralığı, örn. 2-12 yaş]" : "[Öneri: yaş aralığı, örn. 18-65 yaş]",
      ],
      exclusion_criteria: [
        interventional ? `Son 3 ay içinde benzer bir müdahale almış olanlar [Öneri: süre doğrulanmalı]` : "Sonuç değişkenini etkileyebilecek eşlik eden ciddi hastalığı olanlar",
        /çocuk|ergen|bebek|erkek/i.test(pico.P) ? "Müdahaleye katılımı engelleyen ağır eşlik eden tıbbi durum" : "Gebelik veya emzirme dönemi [Öneri: konuya göre değerlendirilmeli]",
      ],
      evidence_table: evidence,
      manuscript_outline: [
        { title: "Giriş", subsections: ["Arka plan", "Literatür boşluğu", "Amaç ve hipotez"], suggestedWordCount: 300 },
        { title: "Yöntem", subsections: [`Çalışma deseni (${DESIGN_LABEL[studyDesign]})`, "Katılımcılar ve örneklem", "Ölçüm araçları", "İstatistiksel analiz planı"], suggestedWordCount: 400 },
        { title: "Bulgular / Analiz Planı", subsections: ["Tanımlayıcı istatistikler", "Birincil sonuç analizi"], suggestedWordCount: 400 },
        { title: "Tartışma", subsections: ["Literatürle karşılaştırma", "Sınırlılıklar"], suggestedWordCount: 400 },
      ],
    };

    return json({
      content: "Çalışma tasarımı oluşturuldu.",
      choices: ["Tasarımı onayla", "Örneklemi düzenle", "EXECUTE fazına geç"],
      ethics_warning: true,
      artifact,
    });
  }

  // ---------------------------------------------------------------- EXECUTE
  private execute(prompt: string): AIResponse {
    const design = extractJsonAfter(prompt, "ÖNCEKİ FAZ BAĞLAMI:") ?? {};
    const analysisInput = (prompt.split("ANALİZ GİRDİSİ:")[1] ?? "").split("Yanıtını SADECE")[0].trim();
    const outcome: string = design?.variables?.dependent ?? design?.pico?.O ?? "birincil sonuç";
    const exposure: string = design?.variables?.independent?.[0] ?? design?.pico?.I ?? "ana değişken";
    const interventional = design?.study_design === "randomize_kontrollu";
    const rec = recommendTest(detectOutcomeType(outcome), interventional);

    const hasStats = /(?:\b(?:OR|HR|RR|IRR|beta)\b|β)\s*[:=]?\s*-?\d/i.test(analysisInput) && /p\s*[<=>]\s*0?\.\d|CI|GA/i.test(analysisInput);

    const interpretation = hasStats
      ? {
          primary_finding: `Kullanıcının bildirdiği sonuç: ${analysisInput.replace(/\s+/g, " ").slice(0, 300)}`,
          secondary_findings: [],
          clinical_note: `Bulgu, ${lowerFirst(exposure)} ile ${lowerFirst(outcome)} arasındaki ilişki açısından değerlendirilmeli; klinik önem etki büyüklüğü ve güven aralığı genişliği ile birlikte yorumlanmalıdır.`,
        }
      : {
          primary_finding: `Analiz planı: ${lowerFirst(outcome)}, ${interventional ? "müdahale ve kontrol grupları" : "maruziyet grupları"} arasında ${rec.label} ile karşılaştırılacaktır.`,
          secondary_findings: [
            "Karıştırıcı değişkenler (yaş, cinsiyet, başlangıç durumu) modele kovaryat olarak eklenecektir.",
            interventional ? "Birincil analiz tedavi niyetine göre (ITT), duyarlılık analizi protokole uygun (PP) popülasyonda yapılacaktır." : "Eksik veriler için çoklu atama (multiple imputation) değerlendirilecektir.",
          ],
          clinical_note: "Gerçek analiz verisi girilmediği için sayısal bulgu üretilmemiştir.",
        };

    return json({
      content: hasStats ? "Analiz yorumu tamamlandı." : "Analiz planı oluşturuldu.",
      choices: ["Raporu onayla", "Yorumu düzenle", "PUBLISH fazına geç"],
      needs_review: !hasStats,
      artifact: {
        recommended_test: rec.test,
        test_label: rec.label,
        rationale: rec.rationale,
        interpretation,
      },
    });
  }

  // ---------------------------------------------------------------- PUBLISH
  private publishData(prompt: string) {
    const data = extractJsonAfter(prompt, "VERİLER:") ?? {};
    const design = data.design ?? {};
    const pico: Pico = design.pico ?? parsePicoFromMarkdown(data.idea ?? "") ?? { P: "hedef popülasyon", I: "ana değişken", C: "karşılaştırma grubu", O: "birincil sonuç" };
    const refs: ReferenceItem[] = data.references ?? [];
    const projected = (data.dataProvenance ?? "projected") === "projected";
    return { data, design, pico, refs, projected, analysis: data.analysis ?? {} };
  }

  private section(prompt: string, heading: string): string {
    const { design, pico, refs, projected, analysis } = this.publishData(prompt);
    const I = lowerFirst(pico.I), O = lowerFirst(pico.O), P = lowerFirst(pico.P), C = lowerFirst(pico.C);
    const designLabel = DESIGN_LABEL[design.study_design] ?? "planlanan";
    const n = design.power_analysis?.total ?? design.sample_size;
    const scales: string[] = design.selected_scales ?? [];
    const test = analysis.test_label ?? analysis.recommended_test ?? "uygun istatistiksel test";
    const refTitle = (k: number) => (refs[k - 1] ? `"${refs[k - 1].title}"` : "");
    let body: string;

    if (/^Giriş/.test(heading)) {
      body =
        `${capitalizeTr(O)}, ${P} için önemli bir sağlık sorunudur ve bireysel ile toplumsal yükü nedeniyle önleyici yaklaşımlar araştırılmaktadır${cite(refs, 1)}. ` +
        `${capitalizeTr(I)}, bu bağlamda üzerinde durulan yaklaşımlardan biridir${cite(refs, 2)}.` +
        (refs.length >= 3 ? `\n\nKonuya ilişkin literatürde ${refTitle(3)} başlıklı çalışma da dahil olmak üzere farklı desenlerde çalışmalar bulunmaktadır${cite(refs, 3)}. ` : "\n\n") +
        `Ancak mevcut kanıtların popülasyon, uygulama protokolü ve sonuç tanımları açısından heterojen olduğu değerlendirilmektedir${cite(refs, 4)}.\n\n` +
        (projected
          ? `Bu çalışmanın amacı, ${P} grubunda ${I} uygulamasının ${C} ile karşılaştırıldığında ${O} üzerindeki etkisini değerlendirmektir. Hipotez, ${I} uygulanan grupta ${O} açısından kontrol grubuna göre anlamlı bir fark gözleneceği yönündedir.`
          : `Bu çalışmanın amacı, ${P} grubunda ${I} ile ${O} arasındaki ilişkiyi değerlendirmektir.`);
    } else if (/^Yöntem/.test(heading)) {
      const tense = projected ? { plan: "planlanmıştır", will: "edilecektir", be: "olacaktır" } : { plan: "yürütülmüştür", will: "edilmiştir", be: "olmuştur" };
      body =
        `### Çalışma Deseni\nBu araştırmanın ${designLabel} desende yürütülmesi ${projected ? "planlanmıştır" : "sağlanmıştır"}. [Etik kurul onay no/tarihi: ...]\n\n` +
        `### Katılımcılar\nÇalışma popülasyonunu ${P} oluşturacaktır. Dahil etme ölçütleri: ${(design.inclusion_criteria ?? []).join("; ") || "[Öneri: tanımlanmalı]"}. Dışlama ölçütleri: ${(design.exclusion_criteria ?? []).join("; ") || "[Öneri: tanımlanmalı]"}.\n\n` +
        `### Örneklem Büyüklüğü\n` +
        (n ? describePowerAnalysis(design.power_analysis, n) : `[Güç hesabı: ...]`) +
        `\n\n### Müdahale ve Karşılaştırma\n${capitalizeTr(I)} grubu ile ${C} karşılaştırılacaktır. [Ürün markası: ...]\n\n` +
        `### Ölçümler\nBirincil sonuç değişkeni ${O} olarak tanımlanmıştır.${scales.length ? ` Değerlendirmede ${scales.join(", ")} kullanılacaktır.` : ""}\n\n` +
        `### İstatistiksel Analiz\nVerilerin analizinde ${test} kullanılacaktır. Anlamlılık düzeyi p<0.05 olarak kabul edilecektir. [Yazılım: ...]`;
      if (!projected) body = body.replace(/edilecektir/g, tense.will).replace(/kullanılacaktır/g, "kullanılmıştır").replace(/oluşturacaktır/g, "oluşturmuştur").replace(/karşılaştırılacaktır/g, "karşılaştırılmıştır");
    } else if (/^Beklenen Bulgular/.test(heading)) {
      body =
        `Birincil analizde ${O}, ${I} ve kontrol grupları arasında ${test} ile karşılaştırılacaktır. Katılımcıların başlangıç özellikleri Tablo 1'de sunulacaktır.\n\n` +
        `**Tablo 1.** Katılımcıların başlangıç özellikleri (şablon)\n\n` +
        `| Değişken | ${capitalizeTr(I)} grubu | Kontrol grubu |\n|---|---|---|\n| Yaş (yıl) | — | — |\n| Cinsiyet (kadın) | — | — |\n| ${capitalizeTr(O)} (başlangıç) | — | — |\n\n` +
        `İkincil analizlerde yaş ve cinsiyete göre alt grup analizleri yapılması planlanmaktadır.`;
    } else if (/^Bulgular/.test(heading)) {
      body = `${analysis.interpretation?.primary_finding ?? "Birincil analiz sonuçları analiz raporunda sunulmuştur."}\n\n### Bildirilmeyen Veriler\n- Katılımcıların başlangıç özellikleri: Kullanıcı tarafından veri girilmedi`;
    } else if (/^Beklenen Katkı/.test(heading)) {
      body =
        `Bu protokolün, ${P} grubunda ${I} uygulamasının ${O} üzerindeki etkisine ilişkin kanıtlara katkı sağlaması beklenmektedir${cite(refs, 1, 2)}. Sonuçların klinik uygulamada önleyici stratejilerin planlanmasına ışık tutabileceği öngörülmektedir.\n\n` +
        `**Olası sınırlılıklar:** Katılımcı uyumu, takip kayıpları ve ${O} ölçümünün öz bildirime dayanması sonuçları etkileyebilir.\n\n` +
        `**Alternatif açıklamalar:** Gözlenebilecek bir fark, ${I} yerine mevsimsel değişkenlik, başlangıç düzeylerindeki farklılıklar veya ölçülmemiş karıştırıcılarla açıklanabilir; bu olasılıklar randomizasyon ve kovaryat düzeltmesiyle ele alınacaktır.`;
    } else if (/^Tartışma/.test(heading)) {
      body =
        `Bu çalışmada elde edilen bulgu, literatürdeki çalışmalarla birlikte temkinli biçimde değerlendirilmelidir${cite(refs, 1, 2)}.\n\n` +
        `**Alternatif açıklamalar:** Gözlenen ilişki ölçülmemiş karıştırıcılar veya seçim yanlılığı ile açıklanabilir.\n\n**Sınırlılıklar:** Örneklem ve ölçüm yöntemine bağlı sınırlılıklar sonuçların genellenebilirliğini etkileyebilir.`;
    } else if (/^Sonuç/.test(heading)) {
      body = projected
        ? `Bu protokolün tamamlanmasıyla ${P} grubunda ${I} uygulamasının ${O} üzerindeki etkisine yönelik metodolojik olarak sağlam bir kanıt elde edilmesi hedeflenmektedir. Elde edilecek bulguların klinik karar verme süreçlerine katkı sağlaması beklenmektedir.`
        : `Kullanıcının bildirdiği bulgular, ${I} ile ${O} arasındaki ilişkiye dair temkinli bir yanıt sunmaktadır; sonuçların daha geniş örneklemlerde doğrulanması önerilir.`;
    } else {
      body = "Bu bölüm için içerik üretilemedi.";
    }
    return `## ${heading}\n\n${body}`;
  }

  /** Yazılmış bölümlerden yapılandırılmış özet ve anahtar kelimeler (kural tabanlı) */
  private abstract(prompt: string): string {
    const text = prompt.split("YAZILAN BÖLÜMLER:")[1] ?? "";
    const plain = text.replace(/\[[^\]]*\]/g, "").replace(/\*\*/g, "");
    const sentences = plain.split(/(?<=[.!?])\s+/).map((x) => x.replace(/^#+.*\n+/gm, "").trim()).filter(Boolean);
    const find = (re: RegExp) => sentences.find((x) => re.test(x)) ?? "";
    const aim = find(/amacı/);
    const designS = find(/desende yürütülmesi|desende planlan/);
    const sampleS = find(/toplam \d+ katılımcı/);
    const analysisS = find(/analizinde .* kullanılacaktır|ile karşılaştırılacaktır/);
    const conclS = find(/hedeflenmektedir|beklenmektedir/);
    const projected = /Beklenen Sonuçlar/.test(prompt);
    const title = prompt.match(/BAŞLIK:\s*(.+)/)?.[1] ?? "";
    const titleTerms = title
      .split(":")[0]
      .split(/\s+(?:ve|ile)\s+/i)
      .map((k) => k.trim())
      .filter((k) => k.length > 2 && k.length < 60);
    const keywords = [...titleTerms, /randomize/i.test(designS) ? "Randomize kontrollü çalışma" : "", "Çalışma protokolü"].filter(Boolean);
    return [
      "## Özet",
      "",
      `**Amaç:** ${aim || "Çalışmanın amacı tanımlanmalıdır."}`,
      "",
      `**Yöntem:** ${[designS, sampleS].filter(Boolean).join(" ")}`,
      "",
      `${projected ? "**Beklenen Sonuçlar:**" : "**Bulgular:**"} ${analysisS}`,
      "",
      `**Sonuç:** ${conclS}`,
      "",
      `**Anahtar Kelimeler:** ${Array.from(new Set(keywords)).join("; ")}`,
    ].join("\n");
  }

  /** Tek çağrılı (single) PUBLISH modu */
  private fullManuscript(prompt: string): string {
    const projected = prompt.includes("veri içermeyen bir çalışma protokolü");
    const headings = projected
      ? ["Giriş", "Yöntem", "Beklenen Bulgular ve Analiz Planı", "Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar", "Sonuç ve Beklenen Katkı"]
      : ["Giriş", "Yöntem", "Bulgular", "Tartışma", "Sonuç"];
    const ctxPrompt = prompt.replace("VERİLER:", "VERİLER_RAW:");
    const memory = extractJsonAfter(prompt, "1. Proje Belleği (project-memory.json):") ?? {};
    const refs = (() => {
      const at = prompt.indexOf("0. Doğrulanmış kaynaklar (references):");
      if (at < 0) return [];
      const start = prompt.indexOf("[", at);
      const end = prompt.indexOf("\n\n1. Proje Belleği", start);
      try { return JSON.parse(prompt.slice(start, end)); } catch { return []; }
    })();
    const analysis = extractJsonAfter(prompt, "2. Analiz Raporu:") ?? {};
    const synthetic = `VERİLER:\n${JSON.stringify({ idea: "", design: memory.design ?? {}, analysis, references: refs, dataProvenance: projected ? "projected" : "user_supplied" })}`;
    void ctxPrompt;
    const lead = projected ? "*Bu metin veri içermeyen bir çalışma protokolü taslağıdır.*\n\n" : "";
    return lead + headings.map((h) => this.section(synthetic, h)).join("\n\n");
  }
}

function capitalizeTr(text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase("tr-TR") + text.slice(1) : text;
}
