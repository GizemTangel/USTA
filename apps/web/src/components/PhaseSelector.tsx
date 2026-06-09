import type { Phase } from "../types";

interface Props {
  onSelect: (phase: Phase) => void;
}

const phases = [
  {
    id: "DISCOVER" as Phase,
    num: "01",
    title: "Keşfet",
    subtitle: "Fikir → Araştırma sorusu",
    description: "Anahtar kelimelerini yapılandırılmış bir PICO sorusuna, literatür boşluğuna ve idea.md artifact'ına dönüştür.",
    tags: ["PICO", "Literatür boşluğu", "idea.md"],
    color: "#4338ca",
    colorLight: "#eef2ff",
    colorMid: "#c7d2fe",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
      </svg>
    ),
  },
  {
    id: "DESIGN" as Phase,
    num: "02",
    title: "Tasarla",
    subtitle: "Soru → Çalışma protokolü",
    description: "Örneklem büyüklüğünü hesapla, ölçek seç, anket formunu oluştur ve design.json artifact'ını üret.",
    tags: ["Örneklem", "Ölçek", "Anket"],
    color: "#0f766e",
    colorLight: "#f0fdfa",
    colorMid: "#99f6e4",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" />
      </svg>
    ),
  },
  {
    id: "EXECUTE" as Phase,
    num: "03",
    title: "Uygula",
    subtitle: "Veri → İstatistiksel yorum",
    description: "Doğru istatistiksel testi seç, OR/CI değerlerini yorumla, APA formatında rapor oluştur.",
    tags: ["Test seçimi", "OR/CI", "APA"],
    color: "#b45309",
    colorLight: "#fffbeb",
    colorMid: "#fde68a",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" />
      </svg>
    ),
  },
  {
    id: "PUBLISH" as Phase,
    num: "04",
    title: "Yayınla",
    subtitle: "Bulgular → Manuscript",
    description: "Tüm faz çıktılarını IMRAD formatında manuscript'e dönüştür, dergi önerisi al.",
    tags: ["IMRAD", "Dergi önerisi", "manuscript.md"],
    color: "#15803d",
    colorLight: "#f0fdf4",
    colorMid: "#bbf7d0",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14,2 14,8 20,8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10,9 9,9 8,9" />
      </svg>
    ),
  },
];

export function PhaseSelector({ onSelect }: Props) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f8f6]">
      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-stone-200/80">
        <div className="flex justify-between items-center px-8 py-4 max-w-6xl mx-auto">
          <div className="flex items-center gap-3">
            <span className="text-xl font-black tracking-tight text-stone-900">
              USTA<span className="text-indigo-600">.</span>
            </span>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-100 uppercase tracking-wider">
              Beta
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            {["Kılavuzlar", "Hakkımızda", "Destek"].map(l => (
              <a key={l} href="#" className="text-sm text-stone-500 hover:text-stone-900 transition-colors font-medium">{l}</a>
            ))}
          </nav>

        </div>
      </header>

      <main className="flex-grow pt-28 pb-20 px-4">
        <div className="max-w-5xl mx-auto">

          {/* Hero */}
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
              Araştırma Yaşam Döngüsü Platformu
            </div>
            <h2 className="text-4xl sm:text-5xl font-black text-stone-900 mb-4 leading-tight tracking-tight">
              Araştırmanız hangi<br />
              <span className="text-indigo-600">aşamada?</span>
            </h2>
            <p className="text-stone-500 text-lg max-w-xl mx-auto leading-relaxed">
              Fazınızı seçin. Guided conversation başlatın.<br />Her faz somut bir artifact üretmeden kapanmaz.
            </p>
          </div>


          {/* Phase pipeline indicator */}
          <div className="hidden md:flex items-center justify-center gap-0 mb-12">
            {phases.map((p, i) => (
              <div key={p.id} className="flex items-center">
                <div className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold"
                  style={{ background: p.colorLight, color: p.color }}>
                  <span className="font-black">{p.num}</span>
                  <span>{p.title}</span>
                </div>
                {i < phases.length - 1 && (
                  <div className="flex items-center">
                    <div className="w-8 h-px bg-stone-200" />
                    <svg className="text-stone-300" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <div className="w-8 h-px bg-stone-200" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Phase cards — 2 col on md, 1 col on sm */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {phases.map((p) => (
              <button
                key={p.id}
                onClick={() => onSelect(p.id)}
                className="group relative text-left bg-white border border-stone-200 rounded-2xl p-7 hover:border-stone-300 hover:shadow-xl transition-all duration-300 overflow-hidden focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                {/* Background accent */}
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                  style={{ background: `radial-gradient(ellipse at top right, ${p.colorLight} 0%, transparent 65%)` }}
                />

                {/* Top row */}
                <div className="relative flex items-start justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                      style={{ background: p.colorLight, color: p.color }}>
                      {p.icon}
                    </div>
                    <span className="text-[10px] font-black tracking-widest uppercase text-stone-400">
                      Phase {p.num}
                    </span>
                  </div>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center border border-stone-200 text-stone-300 group-hover:border-stone-400 group-hover:text-stone-600 transition-all duration-200">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </div>
                </div>

                {/* Title & subtitle */}
                <div className="relative mb-3">
                  <h3 className="text-2xl font-black text-stone-900 tracking-tight">{p.title}</h3>
                  <p className="text-sm font-medium text-stone-400 mt-0.5">{p.subtitle}</p>
                </div>

                {/* Description */}
                <p className="relative text-sm text-stone-500 leading-relaxed mb-5">{p.description}</p>

                {/* Tags */}
                <div className="relative flex flex-wrap gap-2">
                  {p.tags.map(tag => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors duration-200"
                      style={{
                        background: p.colorLight,
                        color: p.color,
                        borderColor: p.colorMid,
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {/* Bottom hint */}
          <p className="text-center text-xs text-stone-400 mt-10">
            İstediğiniz fazdan başlayabilirsiniz — önceki fazları tamamlamak zorunlu değildir.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t border-stone-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-4">
          <span className="text-xs text-stone-400">© 2025 USTA — Akademik Verimlilik Platformu</span>
          <div className="flex gap-6">
            {["Hakkımızda", "Kılavuzlar", "Destek", "Gizlilik"].map(l => (
              <a key={l} href="#" className="text-xs text-stone-500 hover:text-indigo-600 transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}