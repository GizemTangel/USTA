import { useState } from "react";
import type { Phase } from "../types";
import { ProjectsPanel } from "./ProjectsPanel";
import { PROVIDERS } from "../providers";
import UstaMascot from "./UstaMascot";

interface Props {
  onSelect: (phase: Phase, topic?: string) => void;
  provider: string;
  onProviderChange: (provider: string) => void;
}

/** Dört adım: nokta her adımda biraz daha büyür (küçük fikir → makale) */
const steps: { id: Phase; num: number; title: string; heading: string; text: string; dot: number }[] = [
  { id: "DISCOVER", num: 1, title: "Keşfet", heading: "Fikirden araştırma sorusuna", text: "PICO'yu kurar, PubMed'de literatür boşluğunu arar.", dot: 10 },
  { id: "DESIGN", num: 2, title: "Tasarla", heading: "Desen ve örneklem", text: "Güç analiziyle örneklemi hesaplar, protokolü kurar.", dot: 18 },
  { id: "EXECUTE", num: 3, title: "Uygula", heading: "Analiz ve yorum", text: "Doğru testi seçer; veri yoksa analiz planı yazar.", dot: 26 },
  { id: "PUBLISH", num: 4, title: "Yayınla", heading: "Makale taslağı", text: "Bölüm bölüm yazar; Vancouver, APA 7 veya IEEE ile Word'e aktarır.", dot: 32 },
];

/** Büyüme yolu: merkezdeki noktadan dört adıma kıvrılan yol (SVG koordinatları merkeze göre) */
const GROWTH_PATH =
  "M0,0 C-30,10 -60,6 -66,-24 C-74,-80 -10,-118 39,-108 C110,-94 166,-20 146,53 C126,128 20,170 -122,146";

/**
 * Noktanın büyümesini anlatan animasyon: merkez nokta kalp gibi atıp dalga yayar,
 * bir ışık büyüme yolu boyunca ilerler ve geçtiği her adımın noktasını parlatır.
 * Gecikmeler, ışığın yol üzerindeki noktalara varış anlarına göre hesaplanmıştır.
 */
function DotHero() {
  const waveStyle = (orange = false, delay = 0): React.CSSProperties => ({
    left: 30,
    top: 20,
    width: 400,
    height: 400,
    animationDelay: `${delay}s`,
    background: orange
      ? "radial-gradient(circle, rgba(251,146,60,0) 55%, rgba(251,146,60,0.16) 68%, rgba(251,146,60,0) 72%)"
      : "radial-gradient(circle, rgba(167,139,250,0) 55%, rgba(167,139,250,0.22) 68%, rgba(167,139,250,0) 72%)",
    border: orange ? "1.5px solid rgba(253,186,116,0.45)" : "1.5px solid rgba(196,181,253,0.55)",
  });
  const stepDots = [
    { left: 159, top: 191, size: 10, color: "#C4B5FD", delay: 0.56, label: "Keşfet", lx: 112, ly: 210 },
    { left: 262, top: 105, size: 14, color: "#B9A5FC", delay: 1.64, label: "Tasarla", lx: 284, ly: 92 },
    { left: 367, top: 264, size: 18, color: "#A78BFA", delay: 3.13, label: "Uygula", lx: 392, ly: 266 },
  ];
  return (
    <div aria-hidden="true" className="usta-hero relative" style={{ flex: "1 1 420px", minWidth: 0, height: 440 }}>
      <div className="absolute" style={{ left: "50%", top: "50%", width: 460, height: 440, margin: "-220px 0 0 -230px" }}>
        {[0, 1.5, 3].map((d) => (
          <div key={d} className="usta-wave absolute rounded-full" style={waveStyle(false, d)} />
        ))}
        <div className="usta-wave absolute rounded-full" style={waveStyle(true, 4.5)} />

        <svg width="460" height="440" viewBox="-230 -220 460 440" className="absolute inset-0" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="usta-yol" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#C4B5FD" />
              <stop offset="1" stopColor="#FB923C" />
            </linearGradient>
          </defs>
          <path d={GROWTH_PATH} fill="none" stroke="rgba(196,181,253,0.28)" strokeWidth="1.5" strokeDasharray="3 7" />
          <path
            className="usta-flow"
            pathLength={100}
            d={GROWTH_PATH}
            fill="none"
            stroke="url(#usta-yol)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="14 200"
            strokeDashoffset="14"
          />
        </svg>

        <div className="absolute rounded-full" style={{ left: 182, top: 172, width: 96, height: 96, background: "radial-gradient(circle, rgba(167,139,250,0.55) 0%, rgba(14,11,36,0) 70%)" }} />
        <div
          className="usta-heart absolute rounded-full"
          style={{ left: 216, top: 206, width: 28, height: 28, background: "radial-gradient(circle at 35% 35%, #FFFFFF 0%, #DDD6FE 25%, #A78BFA 70%)", boxShadow: "0 0 34px 10px rgba(167,139,250,0.7)" }}
        />

        {stepDots.map((s) => (
          <div key={s.label}>
            <div className="usta-lit absolute rounded-full" style={{ left: s.left, top: s.top, width: s.size, height: s.size, background: s.color, animationDelay: `${s.delay}s` }} />
            <span className="absolute text-xs font-semibold text-[#DDD6FE]" style={{ left: s.lx, top: s.ly }}>{s.label}</span>
          </div>
        ))}
        <div className="usta-litson absolute rounded-full" style={{ left: 96, top: 354, width: 24, height: 24, background: "#FB923C", animationDelay: "5.26s" }} />
        <span className="absolute text-[13px] font-bold text-[#FDBA74]" style={{ left: 40, top: 388 }}>Yayınla · makale</span>
      </div>
    </div>
  );
}

export function PhaseSelector({ onSelect, provider, onProviderChange }: Props) {
  const [topic, setTopic] = useState("");

  const start = (e?: React.FormEvent) => {
    e?.preventDefault();
    const t = topic.trim();
    onSelect("DISCOVER", t || undefined);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5FB] text-[#14112B]">
      {/* ── Koyu giriş alanı ── */}
      <div className="relative overflow-hidden bg-[#0E0B24] text-white">
        <div aria-hidden="true" className="absolute rounded-full" style={{ right: -120, top: -140, width: 720, height: 720, background: "radial-gradient(circle, rgba(124,58,237,0.35) 0%, rgba(14,11,36,0) 65%)" }} />
        <div aria-hidden="true" className="absolute rounded-full" style={{ left: -200, bottom: -260, width: 620, height: 620, background: "radial-gradient(circle, rgba(251,146,60,0.16) 0%, rgba(14,11,36,0) 65%)" }} />

        <header className="relative max-w-[1200px] mx-auto px-8 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-3.5">
            <span className="font-display text-[28px] font-bold tracking-tight">
              USTA<span className="text-[#FB923C]">.</span>
            </span>
            <span className="hidden sm:inline text-[13px] text-[#C4BFE6]">Uzmanlık Sürecinde Tez Asistanı</span>
          </div>
          <nav aria-label="Ana menü" className="flex flex-wrap items-center gap-1.5">
            <a href="#projeler" className="text-sm font-medium text-[#E4E1F7] hover:text-white px-3.5 py-2.5 rounded-[10px]">Projelerim</a>
            <a href="#adimlar" className="text-sm font-medium text-[#E4E1F7] hover:text-white px-3.5 py-2.5 rounded-[10px]">Nasıl çalışır</a>
            <label className="flex items-center gap-2 text-[13px] text-[#C4BFE6] bg-white/[0.08] border border-white/[0.14] rounded-xl px-3 py-2.5">
              Model
              <select
                value={provider}
                onChange={(e) => onProviderChange(e.target.value)}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value} className="text-[#14112B]">{p.label}</option>
                ))}
              </select>
            </label>
          </nav>
        </header>

        <section className="relative max-w-[1200px] mx-auto px-8 pt-14 pb-24 flex flex-wrap items-center gap-12">
          <div className="flex flex-col gap-5" style={{ flex: "999 1 540px", minWidth: 0 }}>
            <span className="self-start flex items-center gap-2 text-[13px] font-semibold text-[#E9E5FF] bg-[#A78BFA]/[0.16] border border-[#A78BFA]/[0.35] px-3.5 py-1.5 rounded-full">
              <span className="w-[7px] h-[7px] rounded-full bg-[#FB923C]" />
              Bir noktadan makaleye
            </span>
            <h1 className="m-0 font-display text-5xl sm:text-[68px] leading-[1.02] tracking-[-2.2px] font-bold">
              Araştırmanda<br />hangi <span className="usta-grad">noktadasın?</span>
            </h1>
            <p className="m-0 text-lg leading-relaxed text-[#C9C4E8] max-w-[560px] sm:max-w-[720px] sm:pr-[170px]">
              Nokta kadar küçük bir fikirle başla ya da kaldığın adımdan devam et. USTA onu PubMed'de doğrulanmış
              kaynaklarla bir tasarıma, analiz planına ve yayına hazır bir makale taslağına büyütsün.
            </p>
            <div className="relative mt-1.5 sm:mt-8">
            <UstaMascot
              variant="full"
              size={190}
              className="usta-home-mascot absolute right-2 z-0 pointer-events-none"
            />
            <form onSubmit={start} className="relative z-10 bg-white rounded-[18px] p-2 flex flex-wrap gap-2 shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
              <label htmlFor="konu" className="sr-only">Araştırma konusu</label>
              <input
                id="konu"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Fikrini yaz: örn. SMS hatırlatmaları ve ilaç uyumu"
                className="flex-1 min-w-0 basis-[300px] border-none outline-none text-base p-3.5 text-[#14112B] bg-transparent"
              />
              <button type="submit" className="min-h-[50px] rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[15px] font-semibold px-6 cursor-pointer transition-colors">
                Noktayı büyüt →
              </button>
            </form>
            </div>
          </div>
          <DotHero />
        </section>
      </div>

      <main className="flex-grow w-full max-w-[1200px] mx-auto px-8 pb-10">
        {/* ── Adım kartları ── */}
        <section id="adimlar" className="-mt-12 relative">
          <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))" }}>
            {steps.map((s) => (
              <button
                key={s.id}
                onClick={() => onSelect(s.id)}
                className="usta-card text-left bg-white rounded-[20px] p-6 flex flex-col gap-3 shadow-[0_10px_30px_rgba(17,12,46,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] cursor-pointer"
              >
                <span className="w-12 h-12 rounded-[14px] bg-[#F1EBFF] flex items-center justify-center">
                  <span
                    className="usta-cdot rounded-full bg-[#7C3AED]"
                    style={{ width: s.dot, height: s.dot, boxShadow: s.id === "PUBLISH" ? "0 0 0 4px #FDBA74" : undefined }}
                  />
                </span>
                <span className="text-xs font-bold tracking-[1px] text-[#6D28D9]">{s.num} · {s.title.toLocaleUpperCase("tr-TR")}</span>
                <span className="font-display text-[21px] font-semibold">{s.heading}</span>
                <span className="text-sm leading-relaxed text-[#4B4766]">{s.text}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-[13px] text-[#6B6787]">
            İstediğin adımdan başlayabilirsin; önceki adımları tamamlamak zorunlu değil.
          </p>
        </section>

        <ProjectsPanel />
      </main>

      <footer className="mt-14 bg-[#0E0B24] text-[#C4BFE6]">
        <div className="max-w-[1200px] mx-auto px-8 py-6 flex flex-wrap justify-between gap-3 text-[13px]">
          <span>
            <b className="text-white">USTA<span className="text-[#FB923C]">.</span></b> Uzmanlık Sürecinde Tez Asistanı
          </span>
          <span>Çıktılar araştırmacı onayı gerektiren taslaklardır.</span>
        </div>
      </footer>
    </div>
  );
}
