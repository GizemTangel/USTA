/**
 * Adım çıktılarını (tasarım, analiz raporu, fikir metni) ham JSON yerine okunabilir bir kart olarak gösterir.
 * Bilinen alanlar özetlenir; bilinmeyen yapılar için genel anahtar–değer görünümü kullanılır.
 * Ham veri her zaman "Tüm ayrıntılar" altında erişilebilir kalır.
 */

const KEY_LABELS: Record<string, string> = {
  title: "Başlık",
  study_design: "Desen",
  sample_size: "Örneklem",
  comparison: "Karşılaştırma",
  selected_scales: "Ölçekler",
  inclusion_criteria: "Dahil etme ölçütleri",
  exclusion_criteria: "Dışlama ölçütleri",
  recommended_test: "Önerilen test",
  test_label: "İstatistiksel test",
  rationale: "Gerekçe",
  primary_finding: "Ana bulgu",
  data_provenance: "Veri kaynağı",
  research_question: "Araştırma sorusu",
  hypothesis: "Hipotez",
};

/** Güç analizi varsayımlarının okunabilir kısaltmaları */
const ASSUMPTION_LABELS: Record<string, string> = {
  cohen_d: "d",
  cohen_f: "f",
  cohen_h: "h",
  cohen_w: "w",
  mean_difference: "fark",
  sd: "SS",
  std_dev: "SS",
  p1: "oran 1",
  p2: "oran 2",
  odds_ratio: "OR",
  hazard_ratio: "HR",
  correlation: "r",
  r: "r",
  icc: "ICC",
  p_control: "kontrol oranı",
  p_intervention: "müdahale oranı",
  control_mean: "kontrol ort.",
  rate_ratio: "oran oranı",
  dispersion_k: "k",
};

function humanize(v: string): string {
  const s = v.replace(/_/g, " ").trim();
  return s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1);
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#F1EBFF] rounded-xl px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
      <span className="text-[11px] text-[#6D28D9]">{label}</span>
      <span className="text-sm font-semibold text-[#14112B] break-words">{value}</span>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-[13px] leading-relaxed text-[#3F3B5C]">
      <span className="font-semibold text-[#14112B]">{label}: </span>
      {children}
    </div>
  );
}

function DesignSummary({ d }: { d: any }) {
  const pa = d.power_analysis ?? {};
  const total = pa.total ?? d.sample_size;
  const perGroup = pa.per_group;
  const groups = pa.groups;
  const sample =
    total != null
      ? `${total}${perGroup && groups && groups > 1 ? ` (${Array(groups).fill(perGroup).join(" + ")})` : ""}`
      : "—";
  const power = pa.power != null ? `%${Math.round(pa.power * 100)} güç` : "";
  const effect = pa.assumptions
    ? Object.entries(pa.assumptions)
        .filter(([, v]) => typeof v === "number")
        .map(([k, v]) => `${ASSUMPTION_LABELS[k] ?? humanize(k)} = ${String(v).replace(".", ",")}`)
        .join(", ")
    : "";
  const pico = d.pico && typeof d.pico === "object" ? d.pico : null;
  return (
    <div className="flex flex-col gap-3">
      {d.title && <p className="text-sm font-semibold text-[#14112B] m-0">{d.title}</p>}
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
        {d.study_design && <Chip label="Desen" value={humanize(String(d.study_design))} />}
        <Chip label="Örneklem" value={sample} />
        {(effect || power) && <Chip label="Güç analizi" value={[effect, power].filter(Boolean).join(" · ")} />}
      </div>
      {pico && (
        <div className="flex flex-col gap-1">
          {(["P", "I", "C", "O"] as const).map((k) =>
            pico[k] ? (
              <Row key={k} label={k}>
                {String(pico[k])}
              </Row>
            ) : null
          )}
        </div>
      )}
      {Array.isArray(d.selected_scales) && d.selected_scales.length > 0 && (
        <Row label="Ölçekler">{d.selected_scales.join(", ")}</Row>
      )}
    </div>
  );
}

function AnalysisSummary({ a }: { a: any }) {
  const finding = a.interpretation?.primary_finding;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
        <Chip label="İstatistiksel test" value={String(a.test_label || humanize(String(a.recommended_test)))} />
        {a.data_provenance && (
          <Chip label="Veri" value={a.data_provenance === "projected" ? "Plan (gerçek veri yok)" : "Gerçek veri"} />
        )}
      </div>
      {a.rationale && <Row label="Gerekçe">{String(a.rationale)}</Row>}
      {finding && <Row label="Ana bulgu">{String(finding)}</Row>}
    </div>
  );
}

function GenericSummary({ o }: { o: Record<string, any> }) {
  const rows = Object.entries(o).filter(
    ([, v]) => v != null && v !== "" && (typeof v !== "object" || (Array.isArray(v) && v.every((x) => typeof x !== "object")))
  );
  if (rows.length === 0) return <p className="text-[13px] text-[#6B6787] m-0">Ayrıntılar aşağıda.</p>;
  return (
    <div className="flex flex-col gap-1">
      {rows.slice(0, 8).map(([k, v]) => (
        <Row key={k} label={KEY_LABELS[k] ?? humanize(k)}>
          {Array.isArray(v) ? v.join(", ") : String(v)}
        </Row>
      ))}
    </div>
  );
}

export function ArtifactSummary({ artifact }: { artifact: unknown }) {
  if (typeof artifact === "string") {
    return <div className="text-[13px] leading-relaxed text-[#3F3B5C] whitespace-pre-wrap max-h-72 overflow-y-auto">{artifact}</div>;
  }
  if (!artifact || typeof artifact !== "object") return null;
  const o = artifact as Record<string, any>;
  const body =
    "power_analysis" in o || "study_design" in o ? (
      <DesignSummary d={o} />
    ) : "recommended_test" in o || "test_label" in o ? (
      <AnalysisSummary a={o} />
    ) : (
      <GenericSummary o={o} />
    );
  return (
    <div className="flex flex-col gap-3">
      {body}
      <details className="text-xs">
        <summary className="cursor-pointer text-[#6B6787] hover:text-[#14112B] select-none">Tüm ayrıntılar</summary>
        <pre className="mt-2 p-3 bg-[#F6F5FB] rounded-lg text-[11px] text-[#4B4766] overflow-x-auto max-h-60 overflow-y-auto whitespace-pre-wrap font-mono leading-relaxed">
          {JSON.stringify(o, null, 2)}
        </pre>
      </details>
    </div>
  );
}
