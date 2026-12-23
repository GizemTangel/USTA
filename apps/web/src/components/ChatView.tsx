import { useState, useRef, useEffect } from "react";
import type React from "react";
import type { Phase, Message } from "../types";
import { api } from "../api";
import { HitlModal } from "./HitlModal";
import { renderAsync } from "docx-preview";
import { ManuscriptEditor, syncProposalNote } from "./ManuscriptEditor";
import { ArtifactSummary } from "./ArtifactSummary";
import { PROVIDERS } from "../providers";
import UstaMascot from "./UstaMascot";

interface Props {
  phase: Phase;
  provider: string;
  onProviderChange: (provider: string) => void;
  /** Ana sayfada yazılan konu: Keşfet adımında otomatik olarak ilk mesaj olarak gönderilir */
  initialTopic?: string;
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
  DISCOVER: "Hoş geldin! Ben Usta. Konunu getir, tezini birlikte ustalıkla işleyelim. Araştırmak istediğin konuyu ya da birkaç anahtar kelimeyi yazman yeterli, örneğin \"diyabet ve implant başarı oranı\".",
  DESIGN:   "Hoş geldin! Ben Usta. Tasarla adımındayız: araştırma sorunu ya da fikrini getir, çalışma protokolünü birlikte sağlam temellere oturtalım.",
  EXECUTE:  "Hoş geldin! Ben Usta. Uygula adımındayız: analiz sonuçlarını getir, istatistiksel yorumu birlikte yapalım. Sonucun henüz yoksa analiz planını hazırlarım.",
  PUBLISH:  "Hoş geldin! Ben Usta. Son adımdayız: önceki adımların çıktılarını getir, makaleni bölüm bölüm birlikte işleyelim.",
};

function generateId() {
  return Math.random().toString(36).slice(2);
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


/**
 * Model yanıtlarında geçebilecek iç adları (DESIGN fazı, idea.md vb.) kullanıcıya gösterilen Türkçe adlarla değiştirir.
 * Ekler korunur: "DESIGN fazındaki" → "Tasarla adımındaki".
 */
const PHASE_NAMES_TR: Record<string, string> = { DISCOVER: "Keşfet", DESIGN: "Tasarla", EXECUTE: "Uygula", PUBLISH: "Yayınla" };
const FILE_NAMES_TR: [RegExp, string][] = [
  [/\bidea\.md\b/g, "araştırma fikri"],
  [/\bdesign\.json\b/g, "çalışma tasarımı"],
  [/\banalysis-report\.json\b/g, "analiz raporu"],
  [/\bmanuscript\.md\b/g, "makale taslağı"],
];
function friendlyText(text: string): string {
  let out = text.replace(/\b(DISCOVER|DESIGN|EXECUTE|PUBLISH)\s+faz(\p{L}*)/gu, (_m, ph: string, suffix: string) => `${PHASE_NAMES_TR[ph]} adım${suffix}`);
  for (const [re, tr] of FILE_NAMES_TR) out = out.replace(re, tr);
  return out;
}

/** Her fazda yalnızca gerçekten bağlı (çalışan) eylemler buton olarak gösterilir */
const PHASE_ACTIONS: Record<Phase, string[]> = {
  DISCOVER: ["Tasarla adımına geç", "PICO'yu düzenle"],
  DESIGN: ["Uygula adımına geç", "Tasarımı düzenle"],
  EXECUTE: ["Yayınla adımına geç", "Yorumu düzenle"],
  PUBLISH: ["Makaleyi yeniden üret", "Word olarak indir"],
};

/** Modelin ürettiği seçeneklerden sabit eylemlerle çakışanları ayıklar; kalanlar öneri olarak gösterilir */
function modelSuggestions(choices: unknown, phaseFor: Phase): string[] {
  if (!Array.isArray(choices)) return [];
  const fixed = PHASE_ACTIONS[phaseFor].map(a => a.toLowerCase());
  return choices
    .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    .filter(c => !fixed.some(f => c.toLowerCase().includes(f) || f.includes(c.toLowerCase())))
    .filter(c => !/(faz|adım)(ın)?a geç|onayla$/i.test(c))
    .slice(0, 4);
}

/** Mesaj kutusuna yazılan faz geçiş komutları API'ye analiz girdisi olarak gönderilmez */
function isNavigationCommand(text: string): boolean {
  return /^(design|execute|publish)\s+faz(ın)?a\s+geç/i.test(text.trim()) || /^(tasarla|uygula|yayınla)\s+adım(ın)?a\s+geç/i.test(text.trim()) || /^makaleyi yeniden üret$/i.test(text.trim());
}

export function ChatView({ phase, provider: selectedProvider, onProviderChange: setSelectedProvider, initialTopic, onBack, onPhaseChange }: Props) {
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
  // Dergi şablonu (İP 4): makale bu biçime göre üretilir
  const [journalStyle, setJournalStyle] = useState<string>("vancouver");
  const [manuscriptText, setManuscriptText] = useState<string>("");
  // Ekrandaki makalenin hangi dergi biçiminde olduğu ve o biçim uygulandığı andaki metin (düzenleme var mı diye bakmak için)
  const [appliedStyle, setAppliedStyle] = useState<string>("vancouver");
  const styledText = useRef<string>("");
  const [restyling, setRestyling] = useState(false);
  const [hitlModalOpen, setHitlModalOpen] = useState(false);
  const [selectedHitlArtifact, setSelectedHitlArtifact] = useState<any>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  // Makale paneli: Önizleme / Düzenle (canlı önizlemeli) / Word görünümü
  const [viewMode, setViewMode] = useState<"preview" | "word">("preview");
  const [editorOpen, setEditorOpen] = useState(false);
  const [savedText, setSavedText] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveInfo, setSaveInfo] = useState<string | null>(null);
  const [wordLoading, setWordLoading] = useState(false);
  const [wordError, setWordError] = useState<string | null>(null);
  const wordContainerRef = useRef<HTMLDivElement>(null);
  const isDirty = !!manuscriptText && manuscriptText !== savedText;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Word görünümü: güncel metinden .docx üretilir ve tarayıcıda sayfalı olarak gösterilir
  useEffect(() => {
    if (viewMode !== "word" || !manuscriptText) return;
    let cancelled = false;
    setWordLoading(true);
    setWordError(null);
    api
      .downloadDocx(manuscriptText)
      .then(async (res) => {
        if (cancelled || !wordContainerRef.current) return;
        wordContainerRef.current.innerHTML = "";
        await renderAsync(res.data, wordContainerRef.current, undefined, {
          className: "docx",
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
        });
      })
      .catch((err) => !cancelled && setWordError(`Word görünümü oluşturulamadı: ${err?.message ?? err}`))
      .finally(() => !cancelled && setWordLoading(false));
    return () => {
      cancelled = true;
    };
  }, [viewMode, manuscriptText]);

  const handleSaveManuscript = async (override?: string) => {
    // Öneri sayısı notu, kaydedilen metindeki güncel sayıya eşitlenir
    const text = syncProposalNote(typeof override === "string" ? override : manuscriptText);
    if (!text.trim()) return;
    try {
      setSaving(true);
      await api.saveManuscript(text);
      setManuscriptText(text);
      setSavedText(text);
      setSaveInfo("Kaydedildi");
      setTimeout(() => setSaveInfo(null), 2500);
    } catch (err: any) {
      setSaveInfo(`Kaydedilemedi: ${err?.message ?? err}`);
    } finally {
      setSaving(false);
    }
  };

  const JOURNAL_NAMES: Record<string, string> = { vancouver: "Vancouver", apa7: "APA 7", ieee: "IEEE" };

  /** Dergi biçimi seçimi: makale varsa yeniden üretmeden yeni biçime çevrilir */
  const handleJournalChange = async (next: string) => {
    setJournalStyle(next);
    if (!manuscriptText || next === appliedStyle) return;
    const edited = manuscriptText !== styledText.current;
    if (edited && appliedStyle !== "vancouver") {
      const ok = window.confirm(
        `Makalede yaptığın düzenlemeler ${JOURNAL_NAMES[appliedStyle]} biçiminde. ${JOURNAL_NAMES[next]} biçimine geçince bu düzenlemeler kaybolur ve makale üretildiği haline döner. Devam edilsin mi?`
      );
      if (!ok) {
        setJournalStyle(appliedStyle);
        return;
      }
    }
    try {
      setRestyling(true);
      const res = (await api.restyleManuscript(next, appliedStyle, manuscriptText)).data;
      setManuscriptText(res.content);
      setSavedText(res.content);
      setAppliedStyle(next);
      styledText.current = res.content;
      setMessages(prev => [...prev, {
        id: generateId(),
        role: "nokta",
        content: `Makaleyi ${JOURNAL_NAMES[next]} biçimine çevirdim: atıflar, kaynakça${next === "ieee" ? " ve başlık numaraları" : ""} güncellendi.`,
        timestamp: new Date(),
      }]);
    } catch (err: any) {
      setJournalStyle(appliedStyle);
      setMessages(prev => [...prev, {
        id: generateId(),
        role: "nokta",
        content: `Biçim değiştirilemedi: ${err.response?.data?.error || err.message}`,
        timestamp: new Date(),
      }]);
    } finally {
      setRestyling(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleDownloadDocx = async (override?: string) => {
    const text = typeof override === "string" ? override : manuscriptText;
    if (!text && !artifacts.PUBLISH) return;
    try {
      setDownloadingDocx(true);
      const res = await api.downloadDocx(text);
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "manuscript.docx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`DOCX İndirme Hatası: ${err.message}`);
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handleHitlSave = async (updatedData: any) => {
    try {
      setLoading(true);
      const res = (await api.review(phase, updatedData)).data;
      if (res.artifact) {
        setArtifacts(prev => ({ ...prev, [phase]: res.artifact }));
        setSelectedHitlArtifact(res.artifact);
      }
      setMessages(prev => [
        ...prev,
        {
          id: generateId(),
          role: "nokta",
          content: `🛡️ ${res.message || "Düzeltmelerini kaydettim; bundan sonraki adımlarda bunları esas alacağım."}`,
          artifact: res.artifact,
          artifactLabel: phaseConfig[phase].artifact,
          timestamp: new Date(),
        },
      ]);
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
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    setInput("");
    if (isNavigationCommand(text)) {
      await handleChoice(text);
      return;
    }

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
        response = (await api.publish(parts[0] || text, parts[1] || "", parts[2] || "", selectedProvider, "chunked", journalStyle)).data;
      }

      if (response.artifact) {
        setArtifacts(prev => ({ ...prev, [phase]: response.artifact }));
      }

      if (phase === "PUBLISH" && response.content) {
        setManuscriptText(response.content);
        setSavedText(response.content);
        setAppliedStyle(journalStyle);
        styledText.current = response.content;
      }

      const nektaMsg: Message = {
        id: generateId(),
        role: "nokta",
        content: phase === "PUBLISH" ? summarizePublish(response) : (response.content || "İşlem tamamlandı."),
        choices: PHASE_ACTIONS[phase],
        suggestions: modelSuggestions(response.choices, phase),
        artifact: phase === "PUBLISH" ? (response.content || response.artifact) : response.artifact,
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
          content: "Araştırma sorun onaylandı, sağlam bir temel oldu. Hazırsan Tasarla adımına geçelim.",
          timestamp: new Date(),
        },
      ]);
      return;
    }

    if (normalized.includes("pico'yu düzenle") || normalized.includes("edit pico")) {
      setSelectedHitlArtifact(artifacts.DISCOVER || messages.find(m => m.artifact)?.artifact);
      setHitlModalOpen(true);
      return;
    }

    if (normalized.includes("tasarla adım") || normalized.includes("design faz") || normalized.includes("design phase")) {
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
            content: response.content || "Tasarla adımı tamamlandı.",
            choices: PHASE_ACTIONS.DESIGN,
            suggestions: modelSuggestions(response.choices, "DESIGN"),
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

    if (normalized.includes("uygula adım") || normalized.includes("execute faz") || normalized.includes("execute phase")) {
      setLoading(true);

      try {
        const response = (await api.execute("Henüz gerçek analiz sonucu girilmedi. Tasarıma uygun istatistiksel analiz planını ve raporlama çerçevesini hazırla.", undefined, selectedProvider)).data;

        if (response.artifact) {
          setArtifacts(prev => ({ ...prev, EXECUTE: response.artifact }));
        }

        setMessages(prev => [
          ...prev,
          {
            id: generateId(),
            role: "nokta",
            content: (response.content || "Uygula adımı tamamlandı.") + "\n\nGerçek analiz sonuçların varsa (ör. grup ortalamaları ve SS, ortalama fark/OR/RR, %95 GA, p) mesaj kutusuna yazıp gönder; rapor bu verilere göre yeniden üretilir.",
            choices: PHASE_ACTIONS.EXECUTE,
            suggestions: modelSuggestions(response.choices, "EXECUTE"),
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
          content: "Çalışma tasarımın onaylandı, eline sağlık! Uygula adımına geçiyoruz.",
          timestamp: new Date(),
        },
      ]);

      onPhaseChange("EXECUTE");
      return;
    }

    if (normalized.includes("örneklemi düzenle") || normalized.includes("edit sample")) {
      setSelectedHitlArtifact(artifacts.DESIGN || messages.find(m => m.artifact)?.artifact);
      setHitlModalOpen(true);
      return;
    }

    if (normalized.includes("word olarak indir")) {
      await handleDownloadDocx();
      return;
    }

    if (normalized.includes("tasarımı düzenle")) {
      setSelectedHitlArtifact(artifacts.DESIGN || messages.find(m => m.artifact)?.artifact);
      setHitlModalOpen(true);
      return;
    }

    if (normalized.includes("raporu onayla") || normalized.includes("confirm report") || normalized.includes("yayınla adım") || normalized.includes("publish faz") || normalized.includes("publish phase") || normalized.includes("makaleyi yeniden üret")) {
      setLoading(true);

      try {
        const response = (await api.publish("", "", "", selectedProvider, "chunked", journalStyle)).data;

        if (response.artifact) {
          setArtifacts(prev => ({ ...prev, PUBLISH: response.artifact }));
        }

        if (response.content) {
          setManuscriptText(response.content);
          setSavedText(response.content);
          setAppliedStyle(journalStyle);
          styledText.current = response.content;
        }

        setMessages(prev => [
          ...prev,
          {
            id: generateId(),
            role: "nokta",
            content: summarizePublish(response),
            choices: PHASE_ACTIONS.PUBLISH,
            artifact: response.content || response.artifact,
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
      setSelectedHitlArtifact(artifacts.EXECUTE || messages.find(m => m.artifact)?.artifact);
      setHitlModalOpen(true);
      return;
    }

    setInput(choice);
    setMessages(prev => [
      ...prev,
      {
        id: generateId(),
        role: "nokta",
        content: "Bu öneriyi mesaj kutusuna aldım; düzenleyip gönderirsen bu adımı birlikte yeniden işleriz.",
        timestamp: new Date(),
      },
    ]);
  };

  // Ana sayfadan gelen konu bir kez, otomatik gönderilir (StrictMode'da çift çalışmayı ref engeller)
  const initialSent = useRef(false);
  useEffect(() => {
    if (initialSent.current || !initialTopic || phase !== "DISCOVER") return;
    initialSent.current = true;
    sendMessage(initialTopic);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const ARTIFACT_NAMES: Record<string, string> = {
    "idea.md": "Araştırma fikri",
    "design.json": "Çalışma tasarımı",
    "analysis-report.json": "Analiz raporu",
    "manuscript.md": "Makale taslağı",
  };
  const stepSubtitle: Record<Phase, string> = {
    DISCOVER: "Fikrini bir araştırma sorusuna dönüştürüyoruz",
    DESIGN: "Desen, örneklem ve protokolü kuruyoruz",
    EXECUTE: "Analizi seçip sonuçları yorumluyoruz",
    PUBLISH: "Makaleni bölüm bölüm yazıyoruz",
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F6F5FB] text-[#14112B]">

      {/* ── Yan menü: adımlar (nokta her adımda büyür) ── */}
      <aside className="w-60 bg-[#0E0B24] text-white flex flex-col flex-shrink-0 px-4 py-6 gap-8">
        <button onClick={onBack} className="text-left px-2.5 flex flex-col gap-0.5 cursor-pointer" title="Ana sayfaya dön">
          <span className="font-display text-2xl font-bold tracking-tight">
            USTA<span className="text-[#FB923C]">.</span>
          </span>
          <span className="text-xs text-[#C4BFE6]">Uzmanlık Sürecinde Tez Asistanı</span>
        </button>

        <nav aria-label="Araştırma adımları" className="flex flex-col gap-1">
          {phases.map((p, i) => {
            const isActive = i === currentIdx;
            const isDone = i < currentIdx;
            const size = 10 + i * 4;
            return (
              <div
                key={p}
                aria-current={isActive ? "step" : undefined}
                className={`flex items-center gap-3.5 px-2.5 py-3 rounded-xl ${isActive ? "bg-[#FB923C]/[0.14]" : ""} ${!isActive && !isDone ? "opacity-45" : ""}`}
              >
                <span className="w-[26px] h-[26px] flex items-center justify-center relative flex-shrink-0">
                  {isActive ? (
                    <>
                      <span className="usta-halo absolute inset-0 rounded-full bg-[#FB923C]" />
                      <span className="usta-breathe relative rounded-full bg-[#FB923C]" style={{ width: 18, height: 18 }} />
                    </>
                  ) : (
                    <span
                      className="rounded-full box-border"
                      style={{ width: size, height: size, background: isDone ? "#A78BFA" : "transparent", border: isDone ? "none" : "2px solid #4B4570" }}
                    />
                  )}
                </span>
                <span className={`text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>{phaseConfig[p].label}</span>
                {isDone && <span className="ml-auto text-[13px] text-[#A78BFA]">✓</span>}
              </div>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5">
          <label className="flex flex-col gap-1 text-[11px] font-semibold tracking-wide text-[#A9A3D1] px-1">
            MODEL
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="text-[13px] font-medium text-white bg-white/[0.06] border border-[#2E2856] rounded-xl px-3 py-2.5 focus:outline-none cursor-pointer"
            >
              {PROVIDERS.map((pr) => (
                <option key={pr.value} value={pr.value} className="text-[#14112B]">{pr.label}</option>
              ))}
            </select>
          </label>
          {(
            <label className="flex flex-col gap-1 text-[11px] font-semibold tracking-wide text-[#A9A3D1] px-1" title="Makalenin atıf, kaynakça ve başlık biçimi. Makale yazıldıktan sonra da değiştirilebilir.">
              {restyling ? "DERGİ BİÇİMİ · ÇEVRİLİYOR…" : "DERGİ BİÇİMİ"}
              <select
                value={journalStyle}
                disabled={restyling || loading}
                onChange={(e) => handleJournalChange(e.target.value)}
                className="text-[13px] font-medium text-white bg-white/[0.06] border border-[#2E2856] rounded-xl px-3 py-2.5 focus:outline-none cursor-pointer disabled:opacity-50"
              >
                <option value="vancouver" className="text-[#14112B]">Vancouver (tıp)</option>
                <option value="apa7" className="text-[#14112B]">APA 7 (sosyal bilimler)</option>
                <option value="ieee" className="text-[#14112B]">IEEE (teknik)</option>
              </select>
            </label>
          )}
          <button
            onClick={onBack}
            className="mt-1 text-[13px] text-[#C4BFE6] hover:text-white border border-[#2E2856] hover:border-[#4B4570] rounded-xl px-3 py-2.5 transition-colors cursor-pointer"
          >
            + Yeni araştırma
          </button>
        </div>
      </aside>

      {/* ── Sohbet ve önizleme ── */}
      <div className="flex-1 flex min-w-0 overflow-hidden">
        <main className="flex-1 flex flex-col min-w-0 border-r border-[#E4E2EE]">

        <header className="px-7 py-4 border-b border-[#E4E2EE] bg-white flex-shrink-0 flex flex-col gap-0.5">
          <span className="text-xs font-semibold tracking-[1px] text-[#7C3AED]">
            {currentIdx + 1}. ADIM · {cfg.label.toLocaleUpperCase("tr-TR")}
          </span>
          <span className="text-[15px] font-semibold">{stepSubtitle[phase]}</span>
        </header>

        {/* Mesajlar */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-7 py-7 flex flex-col gap-5">
            {messages.map(msg => (
              <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>

                {msg.role === "nokta" && (
                  <UstaMascot mood={msg.artifact ? "happy" : "normal"} size={44} />
                )}

                <div className={`flex flex-col gap-2.5 ${msg.role === "user" ? "items-end max-w-[72%]" : "items-start max-w-[85%] w-full"}`}>

                  {msg.ethics_warning && (
                    <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 w-full">
                      <span className="text-amber-500 flex-shrink-0 mt-0.5"><WarningIcon /></span>
                      <p className="text-sm text-amber-900 font-semibold leading-snug m-0">
                        Etik kurul hatırlatması: Bu çalışma insan katılımcı içeriyor.
                      </p>
                    </div>
                  )}

                  {msg.needs_review && (
                    <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 w-full">
                      <span className="text-amber-500 flex-shrink-0"><WarningIcon /></span>
                      <p className="text-xs text-amber-800 font-medium m-0">Kontrol etmen gerekiyor: Bulgular gerçek veri yerine model projeksiyonuna dayanıyor ya da önceki adımın bilgisi doğrulanmalı.</p>
                    </div>
                  )}

                  <div
                    className={`px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "nokta"
                        ? "bg-white border border-[#ECEAF4] rounded-2xl rounded-tl-[4px] text-[#2A2640]"
                        : "bg-[#7C3AED] text-white rounded-2xl rounded-tr-[4px]"
                    }`}
                  >
                    {friendlyText(msg.content)}
                  </div>

                  {msg.choices && msg.choices.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {msg.choices.map(c => (
                        <button
                          key={c}
                          onClick={() => handleChoice(c)}
                          disabled={loading}
                          className="px-3.5 py-2 rounded-xl text-[13px] font-semibold border border-[#DDD6FE] bg-white text-[#5B21B6] hover:bg-[#7C3AED] hover:text-white hover:border-[#7C3AED] transition-colors disabled:opacity-40 cursor-pointer"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="w-full rounded-xl border border-dashed border-[#DDD6FE] bg-white px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold text-[#6B6787] mb-1 m-0">Öneriler (tıklayınca mesaj kutusuna gelir)</p>
                      <ul className="space-y-1 m-0 p-0 list-none">
                        {msg.suggestions.map(sg => (
                          <li key={sg}>
                            <button
                              onClick={() => setInput(sg)}
                              className="text-left text-[13px] text-[#4B4766] hover:text-[#5B21B6] hover:underline cursor-pointer"
                            >
                              → {sg}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Adım çıktısı: okunabilir kart (makale yalnızca sağdaki önizlemede gösterilir) */}
                  {msg.artifact && (msg.artifactLabel === "manuscript.md" && phase === "PUBLISH" ? (
                    <div className="w-full bg-white border border-[#ECEAF4] rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2.5 text-sm font-semibold">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FB923C]" />
                        Makale taslağı hazır
                      </span>
                      <button onClick={() => setEditorOpen(true)} className="text-[13px] font-semibold text-[#5B21B6] hover:underline cursor-pointer">Düzenle</button>
                    </div>
                  ) : (
                    <div className="w-full bg-white border border-[#ECEAF4] rounded-2xl p-4 flex flex-col gap-3 shadow-[0_6px_20px_rgba(17,12,46,0.05)]">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">
                          {ARTIFACT_NAMES[msg.artifactLabel || phaseConfig[phase].artifact] ?? msg.artifactLabel}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedHitlArtifact(msg.artifact);
                              setHitlModalOpen(true);
                            }}
                            className="text-[13px] font-semibold text-[#5B21B6] bg-[#F1EBFF] hover:bg-[#E4D9FF] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                            title="Çıktıyı incele, düzelt ve onayla"
                          >
                            İncele ve düzenle
                          </button>
                          <button
                            onClick={() => {
                              const text = typeof msg.artifact === "string"
                                ? msg.artifact
                                : JSON.stringify(msg.artifact, null, 2);
                              handleCopy(text, msg.id);
                            }}
                            className="flex items-center gap-1.5 text-xs text-[#6B6787] hover:text-[#14112B] border border-[#ECEAF4] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                            title="Kopyala"
                          >
                            <CopyIcon />
                            {copied === msg.id ? "Kopyalandı" : ""}
                          </button>
                        </div>
                      </div>
                      {typeof msg.artifact === "string" ? (
                        <div className="text-[13px] text-[#3F3B5C] max-h-80 overflow-y-auto leading-relaxed space-y-1">
                          {renderMarkdown(msg.artifact, false)}
                        </div>
                      ) : (
                        <ArtifactSummary artifact={msg.artifact} />
                      )}
                    </div>
                  ))}

                  <span className="text-[10px] text-[#9A96B3]">
                    {msg.timestamp.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3">
                <UstaMascot mood="think" size={44} />
                <div className="bg-white border border-[#ECEAF4] rounded-2xl rounded-tl-[4px] px-4 py-3 flex flex-col gap-2.5 w-full max-w-[420px]">
                  <span className="text-sm text-[#2A2640]">
                    {phase === "PUBLISH" ? "Makaleni bölüm bölüm yazıyorum. Bu birkaç dakika sürebilir." : "Üzerinde çalışıyorum…"}
                  </span>
                  <div className="h-1.5 bg-[#EEEAF8] rounded-full overflow-hidden">
                    <div className="usta-progress h-full w-1/3 rounded-full" style={{ background: "linear-gradient(90deg,#7C3AED,#FB923C)" }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Mesaj kutusu */}
        <div className="px-7 pt-3 pb-5 flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2.5 bg-white border border-[#DDD6FE] rounded-2xl pl-4 pr-1.5 py-1.5 transition-colors focus-within:border-[#7C3AED]">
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
                placeholder="Bir şey sor ya da değişiklik iste (Enter: gönder, Shift+Enter: yeni satır)"
                disabled={loading}
                className="flex-1 bg-transparent text-sm text-[#14112B] placeholder-[#9A96B3] resize-none focus:outline-none leading-relaxed min-h-[24px] max-h-40 py-2.5"
                style={{ overflow: "hidden" }}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={loading || !input.trim()}
                aria-label="Gönder"
                className="flex-shrink-0 w-[42px] h-[42px] flex items-center justify-center rounded-xl bg-[#7C3AED] text-white transition-all disabled:opacity-30 hover:bg-[#6D28D9] active:scale-95 cursor-pointer"
              >
                <SendIcon />
              </button>
            </div>
          </div>
        </div>
      </main>

      {phase === "PUBLISH" && (
        <section aria-label="Makale önizlemesi" className="flex-1 flex flex-col min-w-0 bg-[#ECEAF4]">
          <div className="px-5 py-3 bg-white border-b border-[#E4E2EE] flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-sm font-semibold whitespace-nowrap">Makale önizlemesi</span>
              <div className="flex rounded-[10px] bg-[#F4F3F8] p-[3px]">
                {([
                  ["preview", "Metin"],
                  ["word", "Word görünümü"],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    disabled={!manuscriptText}
                    className={`whitespace-nowrap text-xs px-2.5 py-1.5 rounded-lg font-semibold transition-colors disabled:opacity-40 cursor-pointer ${
                      viewMode === mode ? "bg-white text-[#14112B] shadow-sm" : "text-[#6B6787] hover:text-[#14112B]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(saveInfo || (manuscriptText && isDirty)) && (
                <span className="text-[11px] text-[#6B6787] whitespace-nowrap">{saveInfo ?? "Kaydedilmemiş değişiklikler var"}</span>
              )}
              <button
                onClick={() => setEditorOpen(true)}
                disabled={!manuscriptText}
                className="whitespace-nowrap text-[13px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-4 py-2 rounded-[10px] font-semibold disabled:opacity-40 cursor-pointer"
                title="Makaleyi tam ekran, Word benzeri editörde düzenle"
              >
                Düzenle
              </button>
              {isDirty && (
                <button
                  onClick={() => handleSaveManuscript()}
                  disabled={saving}
                  className="whitespace-nowrap text-[13px] bg-[#14112B] hover:bg-black text-white px-4 py-2 rounded-[10px] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  {saving ? "Kaydediliyor…" : "Kaydet"}
                </button>
              )}
              <button
                onClick={() => handleDownloadDocx()}
                disabled={!manuscriptText || downloadingDocx}
                className="whitespace-nowrap text-[13px] bg-white hover:bg-[#F6F5FB] text-[#14112B] border border-[#D4D2E0] px-4 py-2 rounded-[10px] font-semibold disabled:opacity-40 cursor-pointer"
                title="Makaleyi Word (.docx) belgesi olarak indir"
              >
                {downloadingDocx ? "İndiriliyor…" : "Word indir"}
              </button>
            </div>
          </div>

          <div className="flex-grow min-h-0 overflow-y-auto p-6">
            {manuscriptText && viewMode === "word" ? (
              <div>
                {wordLoading && <p className="text-xs text-[#6B6787] mb-3">Word belgesi hazırlanıyor…</p>}
                {wordError && <p className="text-xs text-red-600 mb-3">{wordError}</p>}
                <div ref={wordContainerRef} />
              </div>
            ) : manuscriptText ? (
              <article className="bg-white rounded-md shadow-[0_4px_24px_rgba(24,24,27,0.08)] px-11 py-10 font-serif-doc space-y-2">
                {renderMarkdown(manuscriptText, false)}
              </article>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 gap-3">
                <UstaMascot variant="full" mood={loading ? "think" : "normal"} size={120} />
                <p className="text-sm font-semibold text-[#14112B] m-0">Makale henüz yazılmadı</p>
                <p className="text-[13px] text-[#6B6787] m-0 max-w-[300px]">Yazılmaya başlayınca burada sayfa sayfa görünecek.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {editorOpen && manuscriptText && (
        <ManuscriptEditor
          markdown={manuscriptText}
          isDirty={isDirty}
          saving={saving}
          downloading={downloadingDocx}
          onChange={setManuscriptText}
          onSave={(md) => handleSaveManuscript(md)}
          onDownload={(md) => handleDownloadDocx(md)}
          onClose={() => setEditorOpen(false)}
        />
      )}

      <HitlModal
        isOpen={hitlModalOpen}
        phase={phase}
        artifact={selectedHitlArtifact || artifacts[phase]}
        onClose={() => setHitlModalOpen(false)}
        onSave={handleHitlSave}
      />
    </div>
  </div>
  );
}

/** PUBLISH yanıtı için sohbet balonunda kısa özet (makalenin tamamı sağ panelde gösterilir) */
function summarizePublish(response: any): string {
  const audit = response?.auditReport || {};
  const parts: string[] = [response?.message || "Makale taslağın hazır. Sağdaki önizlemede okuyabilir, Düzenle ile değiştirebilirsin."];
  if (typeof audit.referenceCount === "number") {
    parts.push(`Kaynakça: ${audit.referenceCount} doğrulanmış kaynak (PubMed).`);
  }
  const issues = (audit.citationIssues || []).length;
  const warnings: string[] = audit.warnings || [];
  if (issues > 0) parts.push(`Atıf denetimi: ${issues} sorun bulundu.`);
  if (warnings.length > 0) parts.push(`Uyarılar: ${warnings.slice(0, 3).join(" • ")}`);
  return parts.join(" ");
}

function splitTableRow(line: string): string[] {
  let t = line.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|")) t = t.slice(0, -1);
  return t.split("|").map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function renderMarkdown(text: string, isDark = false) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  const textColor = isDark ? "text-stone-300" : "text-stone-700";

  for (let idx = 0; idx < lines.length; idx++) {
    const trimmed = lines[idx].trim();

    // Markdown tablo: ardışık "|" satırlarını tek bir tabloda topla
    if (trimmed.startsWith("|")) {
      const rows: string[][] = [];
      let j = idx;
      while (j < lines.length && lines[j].trim().startsWith("|")) {
        if (!isTableSeparator(lines[j])) rows.push(splitTableRow(lines[j]));
        j++;
      }
      const [header, ...body] = rows;
      out.push(
        <div key={idx} className="overflow-x-auto my-4">
          <table className={`w-full text-sm border-collapse ${textColor}`}>
            <thead>
              <tr>
                {header.map((cell, c) => (
                  <th key={c} className="border border-stone-300 bg-stone-100 px-3 py-1.5 text-left font-bold">
                    {formatInlineMarkdown(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, r) => (
                <tr key={r}>
                  {header.map((_, c) => (
                    <td key={c} className="border border-stone-300 px-3 py-1.5">
                      {formatInlineMarkdown(row[c] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      idx = j - 1;
      continue;
    }

    if (trimmed.startsWith("###")) {
      out.push(
        <h4 key={idx} className={`text-base font-bold mt-4 mb-2 tracking-tight ${isDark ? 'text-stone-200' : 'text-stone-800'}`}>
          {trimmed.replace(/^#+/, "").trim()}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith("##")) {
      out.push(
        <h3 key={idx} className={`text-lg font-black mt-6 mb-3 border-b pb-1 tracking-tight ${
          isDark ? 'text-stone-100 border-stone-800' : 'text-stone-900 border-stone-200'
        }`}>
          {trimmed.slice(2).trim()}
        </h3>
      );
      continue;
    }
    if (trimmed.startsWith("#")) {
      out.push(
        <h2 key={idx} className={`text-xl font-black mt-8 mb-4 tracking-tight ${isDark ? 'text-white' : 'text-stone-900'}`}>
          {trimmed.slice(1).trim()}
        </h2>
      );
      continue;
    }
    if (trimmed.startsWith(">")) {
      const content = trimmed.replace(/^>\s?/, "").replace(/^\[!(WARNING|NOTE)\]\s*/i, "⚠️ ");
      out.push(
        <div key={idx} className="border-l-4 border-amber-400 bg-amber-50 px-3 py-1.5 my-1 text-sm text-amber-900">
          {formatInlineMarkdown(content)}
        </div>
      );
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const content = trimmed.replace(/^[-*]\s+/, "");
      out.push(
        <li key={idx} className={`ml-4 list-disc text-sm my-1 leading-relaxed ${textColor}`}>
          {formatInlineMarkdown(content)}
        </li>
      );
      continue;
    }
    const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numbered) {
      out.push(
        <div key={idx} className={`flex gap-2 ml-2 text-sm my-1 leading-relaxed ${textColor}`}>
          <span className="font-semibold shrink-0">{numbered[1]}.</span>
          <span>{formatInlineMarkdown(numbered[2])}</span>
        </div>
      );
      continue;
    }
    if (!trimmed) {
      out.push(<div key={idx} className="h-2" />);
      continue;
    }
    out.push(
      <p key={idx} className={`text-sm my-2.5 leading-relaxed text-justify ${textColor}`}>
        {formatInlineMarkdown(trimmed)}
      </p>
    );
  }
  return out;
}

function formatInlineMarkdown(text: string): React.ReactNode[] {
  // **kalın** ve *italik* desteği
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).filter((t) => t !== "");
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return <strong key={i} className="font-bold">{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return <em key={i}>{tok.slice(1, -1)}</em>;
    }
    return tok;
  });
}
