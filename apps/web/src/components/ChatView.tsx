import { useState, useRef, useEffect } from "react";
import type { Phase, Message } from "../types";
import { api } from "../api";

interface Props {
  phase: Phase;
  onBack: () => void;
  onPhaseChange: (phase: Phase) => void;
}

const phaseConfig: Record<Phase, { color: string; colorLight: string; colorMid: string; label: string; artifact: string }> = {
  DISCOVER: { color: "#4338ca", colorLight: "#eef2ff", colorMid: "#c7d2fe", label: "Keşfet", artifact: "idea.md" },
  DESIGN:   { color: "#0f766e", colorLight: "#f0fdfa", colorMid: "#99f6e4", label: "Tasarla", artifact: "design.json" },
  EXECUTE:  { color: "#b45309", colorLight: "#fffbeb", colorMid: "#fde68a", label: "Uygula", artifact: "analysis-report.json" },
  PUBLISH:  { color: "#15803d", colorLight: "#f0fdf4", colorMid: "#bbf7d0", label: "Yayınla", artifact: "manuscript.md" },
};

const phases: Phase[] = ["DISCOVER", "DESIGN", "EXECUTE", "PUBLISH"];

const welcomeMessages: Record<Phase, string> = {
  DISCOVER: "Hoş geldiniz. Araştırmak istediğiniz konuyu veya anahtar kelimeleri yazın. Örnek: \"diyabet ve implant başarı oranı\"",
  DESIGN:   "DESIGN fazına hoş geldiniz. idea.md içeriğinizi yapıştırın, çalışma protokolünüzü birlikte oluşturalım.",
  EXECUTE:  "EXECUTE fazına hoş geldiniz. Analiz sonuçlarınızı yapıştırın, istatistiksel yorumu birlikte yapalım.",
  PUBLISH:  "PUBLISH fazına hoş geldiniz. Tüm faz çıktılarınızı girin, IMRAD manuscript taslağını oluşturalım.",
};

function generateId() {
  return Math.random().toString(36).slice(2);
}

function PhaseIcon({ phase }: { phase: Phase }) {
  if (phase === "DISCOVER") return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
    </svg>
  );
  if (phase === "DESIGN") return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" />
    </svg>
  );
  if (phase === "EXECUTE") return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" />
    </svg>
  );
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14,2 14,8 20,8" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function CircleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14,2 14,8 20,8" />
    </svg>
  );
}

export function ChatView({ phase, onBack, onPhaseChange }: Props) {
  const cfg = phaseConfig[phase];
  const currentIdx = phases.indexOf(phase);

  const [messages, setMessages] = useState<Message[]>([{
    id: generateId(),
    role: "nokta",
    content: welcomeMessages[phase],
    timestamp: new Date(),
  }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [artifacts, setArtifacts] = useState<Record<string, string | object>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>("mock");
  const [manuscriptText, setManuscriptText] = useState<string>("");
  const [isPreviewDark, setIsPreviewDark] = useState<boolean>(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    setInput("");

    const userMsg: Message = { id: generateId(), role: "user", content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      let response: any;
      if (phase === "DISCOVER") response = (await api.discover(text, selectedProvider)).data;
      else if (phase === "DESIGN") response = (await api.design(text, selectedProvider)).data;
      else if (phase === "EXECUTE") response = (await api.execute(text, undefined, selectedProvider)).data;
      else {
        const parts = text.split("---");
        response = (await api.publish(parts[0] || text, parts[1] || "", parts[2] || "", selectedProvider)).data;
      }

      if (response.artifact) {
        setArtifacts(prev => ({ ...prev, [phase]: response.artifact }));
      }

      if (phase === "PUBLISH" && response.content) {
        setManuscriptText(response.content);
      }

      const nektaMsg: Message = {
  id: generateId(),
  role: "nokta",
  content: response.content || "İşlem tamamlandı.",
  choices: response.choices,
  artifact: response.artifact,
  artifactLabel: phaseConfig[phase].artifact,
  ethics_warning: response.ethics_warning,
  needs_review: response.needs_review,
  timestamp: new Date(),
};
      setMessages(prev => [...prev, nektaMsg]);
    } catch (err: any) {
      setMessages(prev => [...prev, {
        id: generateId(),
        role: "nokta",
        content: `Hata: ${err.response?.data?.error || err.message}`,
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  };
 const handleChoice = async (choice: string) => {
  const choiceMsg: Message = {
    id: generateId(),
    role: "user",
    content: choice,
    timestamp: new Date(),
  };

  setMessages(prev => [...prev, choiceMsg]);
  const normalized = choice.trim().toLowerCase();

  if (normalized.includes("sorusunu onayla") || normalized.includes("confirm research")) {
    setMessages(prev => [
      ...prev,
      {
        id: generateId(),
        role: "nokta",
        content: "Araştırma sorusu onaylandı. DESIGN fazına geçebilirsiniz.",
        timestamp: new Date(),
      },
    ]);
    return;
  }

  if (normalized.includes("pico'yu düzenle") || normalized.includes("edit pico")) {
    setMessages(prev => [
      ...prev,
      {
        id: generateId(),
        role: "nokta",
        content: "Lütfen değiştirmek istediğiniz PICO bileşenini yazın.",
        timestamp: new Date(),
      },
    ]);
    return;
  }

  if (normalized.includes("design faz") || normalized.includes("design phase")) {
    setLoading(true);

    try {
      const response = (await api.design("", selectedProvider)).data;

      if (response.artifact) {
        setArtifacts(prev => ({ ...prev, DESIGN: response.artifact }));
      }

      setMessages(prev => [
        ...prev,
        {
  id: generateId(),
  role: "nokta",
  content: response.content || "DESIGN fazı tamamlandı.",
  choices: response.choices,
  artifact: response.artifact,
  artifactLabel: "design.json",
  ethics_warning: response.ethics_warning,
  needs_review: response.needs_review,
  timestamp: new Date(),
},
      ]);

      onPhaseChange("DESIGN");
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: generateId(),
          role: "nokta",
          content: `Hata: ${err.response?.data?.error || err.message}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }

    return;
  }

  if (normalized.includes("execute faz") || normalized.includes("execute phase")) {
    setLoading(true);

    try {
      const response = (await api.execute("Örnek analiz verisi: Çalışma tasarımı başarıyla tamamlandı.", undefined, selectedProvider)).data;

      if (response.artifact) {
        setArtifacts(prev => ({ ...prev, EXECUTE: response.artifact }));
      }

      setMessages(prev => [
        ...prev,
        {
          id: generateId(),
          role: "nokta",
          content: response.content || "EXECUTE fazı tamamlandı.",
          choices: response.choices,
          artifact: response.artifact,
          artifactLabel: "analysis-report.json",
          needs_review: response.needs_review,
          timestamp: new Date(),
        },
      ]);

      onPhaseChange("EXECUTE");
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: generateId(),
          role: "nokta",
          content: `Hata: ${err.response?.data?.error || err.message}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }

    return;
  }

  if (normalized.includes("tasarımı onayla") || normalized.includes("confirm design")) {
    setMessages(prev => [
      ...prev,
      {
        id: generateId(),
        role: "nokta",
        content: "Çalışma tasarımı onaylandı. EXECUTE fazına geçiliyor.",
        timestamp: new Date(),
      },
    ]);

    onPhaseChange("EXECUTE");
    return;
  }

  if (normalized.includes("örneklemi düzenle") || normalized.includes("edit sample")) {
    setMessages(prev => [
      ...prev,
      {
        id: generateId(),
        role: "nokta",
        content: "Lütfen örneklemle ilgili değiştirmek istediğiniz kısmı yazın.",
        timestamp: new Date(),
      },
    ]);
    return;
  }

  if (normalized.includes("raporu onayla") || normalized.includes("confirm report") || normalized.includes("publish faz") || normalized.includes("publish phase")) {
    setLoading(true);

    try {
      const response = (await api.publish("", "", "", selectedProvider)).data;

      if (response.artifact) {
        setArtifacts(prev => ({ ...prev, PUBLISH: response.artifact }));
      }

      if (response.content) {
        setManuscriptText(response.content);
      }

      setMessages(prev => [
        ...prev,
        {
          id: generateId(),
          role: "nokta",
          content: response.content || "PUBLISH fazı tamamlandı. Makaleniz sağ panelde gösterilmektedir.",
          choices: response.choices || ["Makaleyi yeniden üret", "Bölüm düzenle"],
          artifact: response.artifact,
          artifactLabel: "manuscript.md",
          timestamp: new Date(),
        },
      ]);

      onPhaseChange("PUBLISH");
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: generateId(),
          role: "nokta",
          content: `Hata: ${err.response?.data?.error || err.message}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }

    return;
  }

  if (normalized.includes("yorumu düzenle") || normalized.includes("testi değiştir") || normalized.includes("edit interpretation")) {
    setMessages(prev => [
      ...prev,
      {
        id: generateId(),
        role: "nokta",
        content: "Lütfen değiştirmek istediğiniz analiz yorumu veya test bilgisini yazın.",
        timestamp: new Date(),
      },
    ]);
    return;
  }

  setMessages(prev => [
    ...prev,
    {
      id: generateId(),
      role: "nokta",
      content: "Bu seçenek için henüz bir orchestration action tanımlanmadı.",
      timestamp: new Date(),
    },
  ]);
};

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#f9f8f6]">

      {/* ── Sidebar ── */}
      <aside className="w-64 bg-white border-r border-stone-200 flex flex-col flex-shrink-0">

        {/* Logo */}
        <div className="px-5 py-5 border-b border-stone-100">
          <span className="text-lg font-black tracking-tight text-stone-900">
            USTA<span style={{ color: cfg.color }}>.</span>
          </span>
        </div>

        {/* Phase stepper */}
        <nav className="flex-grow overflow-y-auto px-3 py-5">
          <p className="text-[9px] font-black text-stone-400 uppercase tracking-widest mb-4 px-2">
            Araştırma Fazları
          </p>
          <div className="space-y-1">
            {phases.map((p, i) => {
              const pcfg = phaseConfig[p];
              const isActive = i === currentIdx;
              const isDone = i < currentIdx;
              
              return (
                <div
                  key={p}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                    isActive
                      ? "bg-stone-50"
                      : isDone
                      ? "opacity-70 hover:opacity-100 cursor-pointer hover:bg-stone-50"
                      : "opacity-30"
                  }`}
                  style={isActive ? { borderLeft: `3px solid ${pcfg.color}` } : { borderLeft: "3px solid transparent" }}
                >
                  <span
                    className={`flex-shrink-0 ${isDone ? "text-emerald-500" : isActive ? "" : "text-stone-400"}`}
                    style={isActive ? { color: pcfg.color } : {}}
                  >
                    {isDone ? <CheckIcon /> : <CircleIcon />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">{p}</p>
                    <p className={`text-sm font-semibold truncate ${isActive ? "text-stone-900" : "text-stone-600"}`}>
                      {pcfg.label}
                    </p>
                  </div>
                  {isActive && (
                    <span
                      className="ml-auto flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: pcfg.colorLight, color: pcfg.color }}
                    >
                      Aktif
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Artifacts panel */}
        <div className="px-3 py-4 border-t border-stone-100">
          <p className="text-[9px] font-black text-stone-400 uppercase tracking-widest mb-3 px-2">
            Artifact'lar
          </p>
          <div className="space-y-1">
            {[
              { label: "idea.md", key: "DISCOVER" as Phase },
              { label: "design.json", key: "DESIGN" as Phase },
              { label: "analysis-report.json", key: "EXECUTE" as Phase },
              { label: "manuscript.md", key: "PUBLISH" as Phase },
            ].map(({ label, key }) => {
              const done = !!artifacts[key];
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    done ? "bg-emerald-50 text-emerald-700" : "text-stone-400"
                  }`}
                >
                  <span className={done ? "text-emerald-500" : "text-stone-300"}>
                    {done ? <CheckIcon /> : <FileIcon />}
                  </span>
                  <span className="truncate font-mono text-[11px]">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Back button */}
        <div className="px-3 pb-4">
          <button
            onClick={onBack}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-stone-500 hover:bg-stone-50 hover:text-stone-900 transition-all"
          >
            <ArrowLeftIcon />
            Faz Seçimine Dön
          </button>
        </div>
      </aside>

      {/* ── Main and Preview Wrapper ── */}
      <div className="flex-1 flex min-w-0 overflow-hidden">
        <main className="flex-1 flex flex-col min-w-0 bg-white">

        {/* Header */}
        <header className="flex items-center justify-between px-6 py-3.5 border-b border-stone-200 bg-white/95 backdrop-blur-sm sticky top-0 z-10 flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: cfg.colorLight, color: cfg.color }}
              >
                <PhaseIcon phase={phase} />
              </div>
              <div>
                <h2 className="text-sm font-black text-stone-900 leading-tight">{cfg.label}</h2>
                <p className="text-[10px] text-stone-400 font-medium">
                  {phase === "DISCOVER" && "Fikir → Araştırma sorusu"}
                  {phase === "DESIGN" && "Soru → Çalışma protokolü"}
                  {phase === "EXECUTE" && "Veri → İstatistiksel yorum"}
                  {phase === "PUBLISH" && "Bulgular → Manuscript"}
                </p>
              </div>
            </div>

            <div className="w-px h-6 bg-stone-200 hidden md:block" />

            <div className="flex items-center">
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="text-[11px] sm:text-xs font-semibold bg-stone-50 border border-stone-200 hover:border-stone-300 hover:bg-stone-100/50 text-stone-700 py-1.5 px-3 rounded-xl focus:outline-none cursor-pointer transition-all"
              >
                <option value="mock">🤖 Mock Modu (Simülasyon)</option>
                <option value="ollama">💻 Yerel Yapay Zeka (Ollama)</option>
                <option value="claude">🧡 Anthropic Claude</option>
                <option value="gemini">✨ Google Gemini</option>
                <option value="openai">🧠 OpenAI (GPT)</option>
                <option value="grok">🖤 xAI Grok</option>
              </select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold"
              style={{ background: cfg.colorLight, color: cfg.color }}
            >
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: cfg.color }} />
              {phase}
            </span>
            <span className="text-xs text-stone-400 font-medium">
              {messages.filter(m => m.role === "user").length} mesaj
            </span>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
            {messages.map(msg => (
              <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>

                {/* Avatar — nokta side */}
                {msg.role === "nokta" && (
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-black flex-shrink-0 mt-0.5"
                    style={{ background: cfg.color }}
                  >
                    U
                  </div>
                )}

                <div className={`flex flex-col gap-2.5 ${msg.role === "user" ? "items-end max-w-[72%]" : "items-start max-w-[80%]"}`}>

                  {/* Ethics warning */}
                  {msg.ethics_warning && (
                    <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 w-full">
                      <span className="text-amber-500 flex-shrink-0 mt-0.5"><WarningIcon /></span>
                      <p className="text-sm text-amber-900 font-semibold leading-snug">
                        ETİK KURUL HATIRLATMASI — Bu çalışma insan katılımcı içermektedir.
                      </p>
                    </div>
                  )}

                  {/* Needs review */}
                  {msg.needs_review && (
                    <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 w-full">
                      <span className="text-amber-500 flex-shrink-0"><WarningIcon /></span>
                      <p className="text-xs text-amber-800 font-medium">Önceki faz bağlamı eksik — needs_review: true</p>
                    </div>
                  )}

                  {/* Message bubble */}
                  <div
                    className={`px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "nokta"
                        ? "bg-stone-50 border border-stone-200 rounded-2xl rounded-tl-sm text-stone-800"
                        : "text-white rounded-2xl rounded-tr-sm"
                    }`}
                    style={msg.role === "user" ? { background: cfg.color } : {}}
                  >
                    {msg.content}
                  </div>

                  {/* Choices */}
                  {msg.choices && msg.choices.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {msg.choices.map(c => (
                        <button
                          key={c}
                          onClick={() => handleChoice(c)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border-2 bg-white hover:text-white transition-all duration-150"
                          style={{ borderColor: cfg.color, color: cfg.color }}
                          onMouseEnter={e => {
                            (e.currentTarget as HTMLElement).style.background = cfg.color;
                            (e.currentTarget as HTMLElement).style.color = "white";
                          }}
                          onMouseLeave={e => {
                            (e.currentTarget as HTMLElement).style.background = "white";
                            (e.currentTarget as HTMLElement).style.color = cfg.color;
                          }}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Artifact block */}
                  {msg.artifact && (
                    <div className="w-full bg-stone-50 border border-stone-200 rounded-xl overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-stone-100">
                        <div className="flex items-center gap-2">
                          <span className="text-stone-400"><FileIcon /></span>
                          <span className="text-xs font-bold text-stone-700">
                            {msg.artifactLabel || phaseConfig[phase].artifact}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 border border-emerald-100">
                            Üretildi
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            const text = typeof msg.artifact === "string"
                              ? msg.artifact
                              : JSON.stringify(msg.artifact, null, 2);
                            handleCopy(text, msg.id);
                          }}
                          className="flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-700 border border-stone-200 px-2.5 py-1 rounded-lg transition-colors"
                        >
                          <CopyIcon />
                          {copied === msg.id ? "Kopyalandı!" : "Kopyala"}
                        </button>
                      </div>
                      <pre className="p-4 text-[11px] text-stone-600 overflow-x-auto max-h-60 overflow-y-auto whitespace-pre-wrap font-mono leading-relaxed">
                        {typeof msg.artifact === "string"
                          ? msg.artifact
                          : JSON.stringify(msg.artifact, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Timestamp */}
                  <span className="text-[10px] text-stone-400">
                    {msg.timestamp.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>
            ))}

            {/* Loading dots */}
            {loading && (
              <div className="flex gap-3">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-black flex-shrink-0 mt-0.5"
                  style={{ background: cfg.color }}
                >
                  U
                </div>
                <div className="bg-stone-50 border border-stone-200 rounded-2xl rounded-tl-sm px-5 py-4">
                  <div className="flex gap-1.5 items-center">
                    {[0, 1, 2].map(i => (
                      <div
                        key={i}
                        className="w-2 h-2 rounded-full animate-bounce"
                        style={{ background: cfg.colorMid, animationDelay: `${i * 0.18}s` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className="px-6 py-4 border-t border-stone-200 bg-white flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            <div
              className="flex items-end gap-3 bg-stone-50 border border-stone-200 rounded-2xl px-4 py-3 transition-colors focus-within:border-stone-400 focus-within:bg-white"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={e => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px";
                }}
                onKeyDown={handleKeyDown}
                placeholder="Mesajınızı yazın... (Enter ile gönder, Shift+Enter yeni satır)"
                disabled={loading}
                className="flex-1 bg-transparent text-sm text-stone-900 placeholder-stone-400 resize-none focus:outline-none leading-relaxed min-h-[24px] max-h-40"
                style={{ overflow: "hidden" }}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={loading || !input.trim()}
                className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-xl text-white transition-all duration-150 disabled:opacity-30 hover:opacity-90 active:scale-95"
                style={{ background: cfg.color }}
              >
                <SendIcon />
              </button>
            </div>
            <p className="text-[10px] text-stone-400 mt-2 text-center">
              USTA constrained conversation kullanır — her yanıt somut seçenekler içerir.
            </p>
          </div>
        </div>
      </main>

      {phase === "PUBLISH" && (
        <section className="flex-1 flex flex-col min-w-0 transition-colors duration-200 bg-white text-stone-950 border-l border-stone-200">
          {/* Header */}
          <div className="px-5 py-4 flex items-center justify-between border-b border-stone-200 bg-stone-50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-black tracking-wider uppercase opacity-90">
                Canlı Makale Önizleme Paneli (IMRAD Manuscript View)
              </span>
            </div>
            <div className="flex items-center gap-2">
              {/* Copy Button */}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(manuscriptText);
                  setCopied("preview-copy");
                  setTimeout(() => setCopied(null), 2000);
                }}
                disabled={!manuscriptText}
                className="flex items-center gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white border-transparent px-3 py-1.5 rounded-xl transition-all font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <CopyIcon />
                {copied === "preview-copy" ? "Kopyalandı!" : "Metni Kopyala"}
              </button>
            </div>
          </div>

          {/* Content area */}
          <div className="flex-grow overflow-y-auto p-6 font-sans">
            {manuscriptText ? (
              <div className="max-w-none space-y-4">
                {renderMarkdown(manuscriptText, false)}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-50">
                <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
                <p className="text-sm font-semibold">Makale henüz üretilmedi.</p>
                <p className="text-xs mt-1">PUBLISH fazına geçerek makale taslağını oluşturun.</p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  </div>
  );
}

function renderMarkdown(text: string, isDark: boolean) {
  const lines = text.split("\n");
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("###")) {
      return (
        <h4 key={idx} className={`text-base font-bold mt-4 mb-2 tracking-tight ${isDark ? 'text-stone-200' : 'text-stone-800'}`}>
          {trimmed.slice(3).trim()}
        </h4>
      );
    }
    if (trimmed.startsWith("##")) {
      return (
        <h3 key={idx} className={`text-lg font-black mt-6 mb-3 border-b pb-1 tracking-tight ${
          isDark ? 'text-stone-100 border-stone-800' : 'text-stone-900 border-stone-200'
        }`}>
          {trimmed.slice(2).trim()}
        </h3>
      );
    }
    if (trimmed.startsWith("#")) {
      return (
        <h2 key={idx} className={`text-xl font-black mt-8 mb-4 tracking-tight ${isDark ? 'text-white' : 'text-stone-900'}`}>
          {trimmed.slice(1).trim()}
        </h2>
      );
    }
    if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
      const content = trimmed.slice(1).trim();
      return (
        <li key={idx} className={`ml-4 list-disc text-sm my-1 leading-relaxed ${isDark ? 'text-stone-300' : 'text-stone-700'}`}>
          {formatInlineMarkdown(content)}
        </li>
      );
    }
    if (/^\d+\./.test(trimmed)) {
      const dotIndex = trimmed.indexOf(".");
      const content = trimmed.slice(dotIndex + 1).trim();
      return (
        <li key={idx} className={`ml-4 list-decimal text-sm my-1 leading-relaxed ${isDark ? 'text-stone-300' : 'text-stone-700'}`}>
          {formatInlineMarkdown(content)}
        </li>
      );
    }
    if (!trimmed) {
      return <div key={idx} className="h-2" />;
    }
    return (
      <p key={idx} className={`text-sm my-2.5 leading-relaxed text-justify ${isDark ? 'text-stone-300' : 'text-stone-700'}`}>
        {formatInlineMarkdown(trimmed)}
      </p>
    );
  });
}

function formatInlineMarkdown(text: string) {
  const parts = text.split("**");
  return parts.map((part, i) => {
    if (i % 2 === 1) {
      return <strong key={i} className="font-bold">{part}</strong>;
    }
    return part;
  });
}