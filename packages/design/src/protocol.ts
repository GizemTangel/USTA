/**
 * Protokol ayrıntıları (SPIRIT/TIDieR alanları). Model tarafından üretilir, kodda tutarlılık sağlanır:
 * randomizasyon, körleme, müdahale ve kontrol alanları yalnızca randomize kontrollü desende anlamlıdır.
 */
export interface StudyProtocol {
  primary_outcome_measure?: string | null;
  secondary_outcomes?: string[];
  timepoints?: string[];
  recruitment?: string | null;
  randomization?: { method?: string; allocation_concealment?: string; stratification?: string | null } | null;
  blinding?: string | null;
  intervention?: {
    content?: string;
    provider?: string;
    mode?: string;
    setting?: string;
    dose?: string;
    adherence?: string;
  } | null;
  control?: string | null;
}

const asText = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const asList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean).slice(0, 8) : [];

export function normalizeProtocol(raw: unknown, studyDesign: unknown): StudyProtocol | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, any>;
  const isRct = String(studyDesign ?? "").toLowerCase() === "randomize_kontrollu";
  const out: StudyProtocol = {
    primary_outcome_measure: asText(p.primary_outcome_measure),
    secondary_outcomes: asList(p.secondary_outcomes),
    timepoints: asList(p.timepoints),
    recruitment: asText(p.recruitment),
    randomization: null,
    blinding: null,
    intervention: null,
    control: null,
  };
  if (isRct) {
    const r = p.randomization && typeof p.randomization === "object" ? p.randomization : null;
    out.randomization = r
      ? {
          method: asText(r.method) ?? "[Öneri: bilgisayarla üretilmiş blok randomizasyon]",
          allocation_concealment: asText(r.allocation_concealment) ?? "[Öneri: sıralı numaralandırılmış opak zarflar]",
          stratification: asText(r.stratification),
        }
      : {
          method: "[Öneri: bilgisayarla üretilmiş blok randomizasyon]",
          allocation_concealment: "[Öneri: sıralı numaralandırılmış opak zarflar]",
          stratification: null,
        };
    out.blinding = asText(p.blinding) ?? "[Öneri: sonuç değerlendirici ve analizci körlemesi]";
    const i = p.intervention && typeof p.intervention === "object" ? p.intervention : {};
    out.intervention = {
      content: asText(i.content) ?? "[Öneri: müdahale içeriği tanımlanmalı]",
      provider: asText(i.provider) ?? "[Öneri: uygulayıcı ve eğitimi tanımlanmalı]",
      mode: asText(i.mode) ?? "[Öneri: uygulama biçimi tanımlanmalı]",
      setting: asText(i.setting) ?? "[Öneri: uygulama yeri tanımlanmalı]",
      dose: asText(i.dose) ?? "[Öneri: süre, sıklık ve seans sayısı tanımlanmalı]",
      adherence: asText(i.adherence) ?? "[Öneri: katılım kaydı ile uyum izlenmeli]",
    };
    out.control = asText(p.control) ?? "[Öneri: olağan bakım]";
  }
  if (out.timepoints!.length === 0) {
    out.timepoints = isRct
      ? ["Başlangıç (T0)", "[Öneri: müdahale sonu (T1)]", "[Öneri: izlem (T2)]"]
      : String(studyDesign ?? "").toLowerCase() === "kesitsel"
        ? ["Tek ölçüm (veri toplama anı)"]
        : ["Başlangıç (T0)", "[Öneri: izlem zamanları]"];
  }
  return out;
}
