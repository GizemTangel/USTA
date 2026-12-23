import { useEffect, useState } from "react";
import { api } from "../api";

interface ProjectSummary {
  id: string;
  topic: string | null;
  current_phase: string | null;
  provider: string | null;
  created_at: string;
  updated_at: string;
  paper_count: number;
  phases: string[];
}

interface PhaseOutput {
  phase: string;
  provider: string | null;
  created_at: string;
  content: any;
}

interface ProjectDetail extends ProjectSummary {
  pubmed_query: string | null;
  outputs: PhaseOutput[];
  papers: Array<{ no: number; pmid: string | null; title: string; authors: string | null; journal: string | null; year: number | null }>;
}

const PHASE_ORDER = ["DISCOVER", "DESIGN", "EXECUTE", "PUBLISH"];

const STATUS_LABEL: Record<string, string> = {
  DISCOVER: "Soru hazır",
  DESIGN: "Tasarım tamam",
  EXECUTE: "Analiz tamam",
  PUBLISH: "Makale hazır",
};

const PHASE_LABEL: Record<string, string> = {
  DISCOVER: "Keşfet",
  DESIGN: "Tasarla",
  EXECUTE: "Uygula",
  PUBLISH: "Yayınla",
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("tr-TR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

/** Faz çıktısını okunabilir metne çevirir */
function outputText(o: PhaseOutput): string {
  const c = o.content;
  if (typeof c === "string") return c;
  if (o.phase === "PUBLISH") return String(c?.content ?? "");
  const parts: string[] = [];
  if (c?.content) parts.push(String(c.content));
  if (typeof c?.artifact === "string") parts.push(c.artifact);
  return parts.join("\n\n");
}

export function ProjectsPanel() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ProjectDetail | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = () => {
    api
      .projects()
      .then((r) => setProjects(r.data.projects ?? []))
      .catch(() => setError("Projeler yüklenemedi. Sunucunun (npm run dev) açık olduğundan emin olun."));
  };

  useEffect(load, []);

  const open = async (id: string) => {
    try {
      const r = await api.project(id);
      setSelected(r.data);
    } catch {
      setError("Proje açılamadı.");
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Bu proje kaydı listeden silinsin mi? (Diskteki output dosyaları etkilenmez.)")) return;
    try {
      await api.deleteProject(id);
      setSelected(null);
      load();
    } catch {
      setError("Proje silinemedi.");
    }
  };

  const downloadWord = async (text: string) => {
    try {
      setDownloading(true);
      const res = await api.downloadDocx(text);
      const blob = new Blob([res.data], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "manuscript.docx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(`Word indirilemedi: ${err?.message ?? err}`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section id="projeler" className="mt-16">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
        <h2 className="m-0 font-display text-[28px] font-bold tracking-tight">Projelerim</h2>
        <button onClick={load} className="text-sm font-semibold text-[#6D28D9] hover:text-[#5B21B6] px-1 py-2.5">
          Yenile
        </button>
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

      {projects === null && !error && <p className="text-sm text-stone-400">Yükleniyor…</p>}

      {projects && projects.length === 0 && (
        <p className="text-sm text-[#4B4766] bg-white rounded-[18px] p-6 shadow-[0_4px_16px_rgba(17,12,46,0.05)]">
          Henüz kayıtlı proje yok. Yukarıya bir fikir yazıp "Noktayı büyüt" dediğinde burada görünür.
        </p>
      )}

      {projects && projects.length > 0 && (
        <div className="flex flex-col gap-3">
          {projects.map((p) => {
            const done = PHASE_ORDER.filter((ph) => p.phases.includes(ph)).length;
            const last = PHASE_ORDER.filter((ph) => p.phases.includes(ph)).pop();
            return (
              <button
                key={p.id}
                onClick={() => open(p.id)}
                className="usta-card w-full text-left bg-white rounded-[18px] px-5 py-4 flex flex-wrap items-center justify-between gap-3.5 shadow-[0_4px_16px_rgba(17,12,46,0.05)] cursor-pointer"
              >
                <span className="min-w-0 flex flex-col gap-1">
                  <span className="text-base font-semibold truncate">{p.topic || "(konu yok)"}</span>
                  <span className="text-[13px] text-[#6B6787]">
                    {formatDate(p.updated_at)} · {p.paper_count} doğrulanmış kaynak{p.provider ? ` · ${p.provider}` : ""}
                  </span>
                </span>
                <span className="flex items-center gap-[7px]" aria-label={`4 adımın ${done}'i tamamlandı`}>
                  {PHASE_ORDER.map((ph, i) => {
                    const size = 8 + i * 4;
                    const isDone = p.phases.includes(ph);
                    return (
                      <span
                        key={ph}
                        title={PHASE_LABEL[ph]}
                        className="rounded-full box-border"
                        style={{
                          width: size,
                          height: size,
                          background: isDone ? "#7C3AED" : "transparent",
                          border: isDone ? "none" : "2px solid #D9D6E8",
                          boxShadow: isDone && ph === "PUBLISH" ? "0 0 0 3px #FDBA74" : undefined,
                        }}
                      />
                    );
                  })}
                  {last && (
                    <span
                      className={`ml-1 text-[13px] font-semibold px-2.5 py-1.5 rounded-full ${
                        last === "PUBLISH" ? "text-[#C2410C] bg-[#FFF1E7]" : "text-[#6D28D9] bg-[#F1EBFF]"
                      }`}
                    >
                      {STATUS_LABEL[last]}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h4 className="font-display text-xl font-bold text-[#14112B]">{selected.topic || "(konu yok)"}</h4>
                <p className="text-xs text-stone-400 mt-1">
                  Oluşturulma: {formatDate(selected.created_at)}
                  {selected.pubmed_query ? ` · PubMed sorgusu: ${selected.pubmed_query}` : ""}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-stone-400 hover:text-stone-700 text-xl leading-none">
                ×
              </button>
            </div>

            {selected.outputs.map((o) => {
              const text = outputText(o);
              return (
                <details key={o.phase} className="mb-3 border border-stone-200 rounded-xl" open={o.phase === "PUBLISH"}>
                  <summary className="cursor-pointer px-4 py-3 font-semibold text-stone-800">
                    {PHASE_LABEL[o.phase] ?? o.phase} <span className="text-xs font-normal text-stone-400">· {formatDate(o.created_at)}</span>
                  </summary>
                  <div className="px-4 pb-4">
                    <pre className="whitespace-pre-wrap text-sm text-stone-700 font-sans leading-relaxed">{text || "(metin yok)"}</pre>
                    {o.phase === "PUBLISH" && text && (
                      <button
                        onClick={() => downloadWord(text)}
                        disabled={downloading}
                        className="mt-3 px-4 py-2 rounded-lg bg-[#7C3AED] text-white text-sm font-semibold hover:bg-[#6D28D9] disabled:opacity-50"
                      >
                        {downloading ? "Hazırlanıyor…" : "Word olarak indir"}
                      </button>
                    )}
                  </div>
                </details>
              );
            })}

            {selected.papers.length > 0 && (
              <details className="mb-3 border border-stone-200 rounded-xl">
                <summary className="cursor-pointer px-4 py-3 font-semibold text-stone-800">Kaynaklar ({selected.papers.length})</summary>
                <ol className="px-8 pb-4 list-decimal text-sm text-stone-700 space-y-1">
                  {selected.papers.map((p) => (
                    <li key={p.no}>
                      {p.authors ? `${p.authors}. ` : ""}
                      {p.title}
                      {p.journal ? `. ${p.journal}` : ""}
                      {p.year ? ` (${p.year})` : ""}
                      {p.pmid ? ` · PMID ${p.pmid}` : ""}
                    </li>
                  ))}
                </ol>
              </details>
            )}

            <div className="flex justify-end mt-4">
              <button onClick={() => remove(selected.id)} className="text-xs font-semibold text-red-600 hover:text-red-800">
                Kaydı sil
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
