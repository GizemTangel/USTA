export interface PowerAnalysisInput {
  /** Cohen's d (iki grup ortalama farkı / ortak standart sapma) */
  effectSize: number;
  /** Birinci tip hata (çift yönlü), örn. 0.05 */
  alpha: number;
  /** Test gücü (1 - β), örn. 0.80 */
  power: number;
  /** Grup sayısı: 1 (tek örneklem / eşleştirilmiş) veya 2 (bağımsız iki grup). Varsayılan: 2 */
  groups?: 1 | 2;
  /** Beklenen kayıp (drop-out) oranı, örn. 0.10. Varsayılan: 0 */
  dropoutRate?: number;
}

export interface PowerAnalysisResult {
  perGroup: number;
  total: number;
  zAlpha: number;
  zBeta: number;
}

/**
 * Standart normal dağılımın ters kümülatif fonksiyonu (Acklam yaklaşımı, hata < 1.2e-9).
 */
export function inverseNormalCdf(p: number): number {
  if (p <= 0 || p >= 1) throw new RangeError("p 0 ile 1 arasında olmalıdır.");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number, r: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

/**
 * Normal yaklaşımla örneklem büyüklüğü hesabı (ortalama karşılaştırması):
 * - İki bağımsız grup: n/grup = 2 · ((z₁₋α/₂ + z₁₋β) / d)²
 * - Tek örneklem / eşleştirilmiş: n = ((z₁₋α/₂ + z₁₋β) / d)²
 * Kayıp oranı verilirse n / (1 - kayıp) ile yukarı yuvarlanır.
 */
export function powerAnalysis(input: PowerAnalysisInput): PowerAnalysisResult {
  const { effectSize, alpha, power, groups = 2, dropoutRate = 0 } = input;
  if (!(effectSize > 0)) throw new RangeError("effectSize pozitif olmalıdır.");
  if (!(alpha > 0 && alpha < 1)) throw new RangeError("alpha 0 ile 1 arasında olmalıdır.");
  if (!(power > 0 && power < 1)) throw new RangeError("power 0 ile 1 arasında olmalıdır.");
  if (!(dropoutRate >= 0 && dropoutRate < 1)) throw new RangeError("dropoutRate 0 ile 1 arasında olmalıdır.");

  const zAlpha = inverseNormalCdf(1 - alpha / 2);
  const zBeta = inverseNormalCdf(power);
  const base = Math.pow((zAlpha + zBeta) / effectSize, 2);
  const raw = groups === 2 ? 2 * base : base;
  const perGroup = Math.ceil(raw / (1 - dropoutRate));

  return { perGroup, total: perGroup * groups, zAlpha, zBeta };
}

/**
 * Geriye dönük uyumlu kısa yol: toplam örneklem büyüklüğünü döndürür.
 */
export function calculateSampleSize(input: PowerAnalysisInput): number {
  return powerAnalysis(input).total;
}

export interface CountPowerInput {
  /** Kontrol grubunda takip süresince kişi başına beklenen olay sayısı (ör. 1.5 epizot) */
  controlMean: number;
  /** Hedeflenen insidans hızı oranı (IRR), ör. 0.75 = %25 azalma */
  rateRatio: number;
  /** Negatif binom aşırı yayılım parametresi k (Var = μ + kμ²); 0 → Poisson */
  dispersion?: number;
  alpha: number;
  power: number;
  dropoutRate?: number;
}

/**
 * Sayım sonuçları (epizot sayısı vb.) için iki grup örneklem hesabı
 * (negatif binom, Keene ve ark. 2007 / Zhu ve Lakkis 2014 yaklaşımı):
 * n/grup = (z₁₋α/₂ + z₁₋β)² · (1/μ₀ + 1/μ₁ + 2k) / ln(IRR)²
 */
export function powerAnalysisCount(input: CountPowerInput): PowerAnalysisResult {
  const { controlMean, rateRatio, dispersion = 0, alpha, power, dropoutRate = 0 } = input;
  if (!(controlMean > 0)) throw new RangeError("controlMean pozitif olmalıdır.");
  if (!(rateRatio > 0) || rateRatio === 1) throw new RangeError("rateRatio pozitif ve 1'den farklı olmalıdır.");
  const zAlpha = inverseNormalCdf(1 - alpha / 2);
  const zBeta = inverseNormalCdf(power);
  const mu1 = controlMean * rateRatio;
  const raw = (Math.pow(zAlpha + zBeta, 2) * (1 / controlMean + 1 / mu1 + 2 * dispersion)) / Math.pow(Math.log(rateRatio), 2);
  const perGroup = Math.ceil(Math.ceil(raw) / (1 - dropoutRate));
  return { perGroup, total: perGroup * 2, zAlpha, zBeta };
}

export interface ProportionPowerInput {
  /** Kontrol grubunda beklenen oran, ör. 0.40 */
  p0: number;
  /** Müdahale grubunda beklenen oran, ör. 0.30 */
  p1: number;
  alpha: number;
  power: number;
  dropoutRate?: number;
}

/** İki oran karşılaştırması için örneklem hesabı (ikili sonuçlar) */
export function powerAnalysisProportions(input: ProportionPowerInput): PowerAnalysisResult {
  const { p0, p1, alpha, power, dropoutRate = 0 } = input;
  if (!(p0 > 0 && p0 < 1 && p1 > 0 && p1 < 1) || p0 === p1) throw new RangeError("p0 ve p1 0-1 arasında ve farklı olmalıdır.");
  const zAlpha = inverseNormalCdf(1 - alpha / 2);
  const zBeta = inverseNormalCdf(power);
  const pBar = (p0 + p1) / 2;
  const num = zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(p0 * (1 - p0) + p1 * (1 - p1));
  const raw = Math.pow(num, 2) / Math.pow(p0 - p1, 2);
  const perGroup = Math.ceil(Math.ceil(raw) / (1 - dropoutRate));
  return { perGroup, total: perGroup * 2, zAlpha, zBeta };
}

export interface PowerAnalysisRecord {
  method: "negative_binomial_rates" | "two_proportions" | "two_means";
  /** Metinde kullanılacak Türkçe yöntem adı (ham kimlik metne yazılmamalı) */
  method_label: string;
  outcome_type: "count" | "binary" | "continuous";
  alpha: number;
  /** Çok kollu tasarımda her ikili karşılaştırma için Bonferroni düzeltilmiş α */
  alpha_per_comparison: number;
  power: number;
  dropout_rate: number;
  groups: number;
  assumptions: Record<string, number>;
  per_group: number;
  total: number;
  note: string;
}

const METHOD_LABELS: Record<PowerAnalysisRecord["method"], string> = {
  negative_binomial_rates: "negatif binom modeline dayalı olay hızı oranı (IRR) karşılaştırması",
  two_proportions: "iki oranın karşılaştırılması",
  two_means: "iki ortalamanın karşılaştırılması (Cohen d)",
};

/** Modelin (ör. Claude) önerdiği güç analizi girdileri; sayılar kodda doğrulanır ve hesap kodda yapılır */
export interface PowerSpec {
  primary_outcome?: string;
  outcome_type?: string;
  arms?: number;
  assumptions?: Record<string, unknown>;
  /** Varsayımın dayanağı: kanıt tablosundaki çalışma (ör. "Hejazi ve ark. 2025") veya "genel öneri" */
  basis?: string;
  /** Beklenen kayıp (takipten çıkma) oranı, 0-0.4 */
  dropout_rate?: number;
}

const OUTCOME_TYPES = ["count", "binary", "continuous"] as const;
export type OutcomeKind = (typeof OUTCOME_TYPES)[number];

export function normalizeOutcomeType(v: unknown): OutcomeKind | null {
  const s = String(v ?? "").toLowerCase().trim();
  if ((OUTCOME_TYPES as readonly string[]).includes(s)) return s as OutcomeKind;
  if (/sürekli|continuous|numeric|sayısal ölçüm/.test(s)) return "continuous";
  if (/ikili|binary|dichotom|oran/.test(s)) return "binary";
  if (/sayım|count|rate|olay hızı/.test(s)) return "count";
  return null;
}

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Model varsayımlarını doğrular; makul aralık dışındaysa null döner (varsayılanlar kullanılır) */
export function validateAssumptions(type: OutcomeKind, a: Record<string, unknown> | undefined): Record<string, number> | null {
  if (!a) return null;
  if (type === "continuous") {
    const md = num(a.mean_difference), sd = num(a.sd);
    if (md !== null && sd !== null && sd > 0) {
      const d = Math.abs(md) / sd;
      if (d >= 0.1 && d <= 2) return { mean_difference: Math.abs(md), sd, cohen_d: Number(d.toFixed(3)) };
    }
    const d = num(a.cohen_d);
    if (d !== null && Math.abs(d) >= 0.1 && Math.abs(d) <= 2) return { cohen_d: Math.abs(d) };
    return null;
  }
  if (type === "binary") {
    let p0 = num(a.p_control), p1 = num(a.p_intervention);
    if (p0 !== null && p0 > 1) p0 /= 100;
    if (p1 !== null && p1 > 1) p1 /= 100;
    if (p0 !== null && p1 !== null && p0 > 0 && p0 < 1 && p1 > 0 && p1 < 1 && Math.abs(p0 - p1) >= 0.02) return { p_control: p0, p_intervention: p1 };
    return null;
  }
  const mu = num(a.control_mean), irr = num(a.rate_ratio), k = num(a.dispersion_k) ?? 0.5;
  if (mu !== null && irr !== null && mu > 0 && irr > 0.1 && irr < 10 && Math.abs(irr - 1) >= 0.05 && k >= 0 && k <= 5)
    return { control_mean: mu, rate_ratio: irr, dispersion_k: k };
  return null;
}

/**
 * Sonuç değişkeninin türüne uygun yöntemle (sayım → IRR, ikili → oranlar, sürekli → ortalama farkı)
 * güç analizi üretir. Model geçerli varsayımlar verdiyse (ör. literatürden ortalama fark ve SS)
 * bunlar kullanılır; yoksa açıkça "[Öneri]" olarak işaretlenen genel varsayılanlar kullanılır.
 * Kol sayısı 2'den fazlaysa α Bonferroni ile bölünür ve toplam = kol başına n × kol sayısı.
 */
export function recommendPowerAnalysis(
  outcomeType: OutcomeKind,
  arms = 2,
  spec: { assumptions?: Record<string, unknown>; basis?: string; primary_outcome?: string; dropout_rate?: unknown } = {}
): PowerAnalysisRecord & { primary_outcome?: string; assumption_source: "model" | "default"; basis?: string } {
  const groups = Math.max(2, Math.round(arms));
  const alpha = 0.05;
  const alphaPer = groups > 2 ? alpha / (groups - 1) : alpha;
  const power = 0.8;
  // Kayıp payı: model gerekçeli bir oran verdiyse (%0-40) o kullanılır, yoksa %10
  const specDropout = Number(spec.dropout_rate);
  const dropout = Number.isFinite(specDropout) && specDropout >= 0 && specDropout <= 0.4 ? specDropout : 0.1;
  const given = validateAssumptions(outcomeType, spec.assumptions);
  const basis = given && spec.basis ? String(spec.basis).trim().replace(/[.\s]+$/, "") : undefined;
  const source = given ? ("model" as const) : ("default" as const);
  const armNote =
    groups > 2
      ? ` ${groups} kollu tasarımda ana müdahale kolu ${groups - 1} karşılaştırma koluyla ayrı ayrı karşılaştırılacağından α=${alphaPer.toFixed(3)} (Bonferroni) kullanılmıştır.`
      : "";
  const sourceNote = given
    ? basis ? ` Dayanak: ${basis}.` : ""
    : " Bu değerler genel varsayılandır; pilot veri veya literatürle güncellenmelidir.";
  const base = (method: PowerAnalysisRecord["method"], type: OutcomeKind, a: Record<string, number>, perGroup: number, note: string) => ({
    method,
    method_label: METHOD_LABELS[method],
    outcome_type: type,
    ...(spec.primary_outcome ? { primary_outcome: String(spec.primary_outcome) } : {}),
    alpha,
    alpha_per_comparison: Number(alphaPer.toFixed(4)),
    power,
    dropout_rate: dropout,
    groups,
    assumptions: a,
    assumption_source: source,
    ...(basis ? { basis } : {}),
    per_group: perGroup,
    total: perGroup * groups,
    note: `[Öneri: ${note}${sourceNote}${armNote}]`,
  });

  if (outcomeType === "count") {
    const a = given ?? { control_mean: 1.5, rate_ratio: 0.75, dispersion_k: 0.5 };
    const r = powerAnalysisCount({ controlMean: a.control_mean, rateRatio: a.rate_ratio, dispersion: a.dispersion_k, alpha: alphaPer, power, dropoutRate: dropout });
    return base("negative_binomial_rates", "count", a, r.perGroup, `kontrol grubunda kişi başına ${a.control_mean} olay, hedef IRR=${a.rate_ratio} ve aşırı yayılım k=${a.dispersion_k} varsayılmıştır.`);
  }
  if (outcomeType === "binary") {
    const a = given ?? { p_control: 0.4, p_intervention: 0.3 };
    const r = powerAnalysisProportions({ p0: a.p_control, p1: a.p_intervention, alpha: alphaPer, power, dropoutRate: dropout });
    return base("two_proportions", "binary", a, r.perGroup, `kontrol grubunda %${+(a.p_control * 100).toFixed(1)}, müdahale grubunda %${+(a.p_intervention * 100).toFixed(1)} oran varsayılmıştır.`);
  }
  const a = given ?? { cohen_d: 0.5 };
  const r = powerAnalysis({ effectSize: a.cohen_d, alpha: alphaPer, power, dropoutRate: dropout });
  const desc = a.mean_difference !== undefined
    ? `gruplar arası ${a.mean_difference} birimlik ortalama fark ve SS=${a.sd} (Cohen d=${a.cohen_d}) varsayılmıştır.`
    : `Cohen d=${a.cohen_d} etki büyüklüğü varsayılmıştır.`;
  return base("two_means", "continuous", a, r.perGroup, desc);
}
