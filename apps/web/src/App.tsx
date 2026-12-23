import { useState } from "react";
import type { Phase } from "./types";
import { PhaseSelector } from "./components/PhaseSelector";
import { ChatView } from "./components/ChatView";
import "./App.css";

function App() {
  const [activePhase, setActivePhase] = useState<Phase | null>(null);
  // Model seçimi ana sayfa ile çalışma ekranı arasında korunur
  const [provider, setProvider] = useState<string>("mock");
  // Ana sayfadaki "Noktayı büyüt" alanına yazılan konu, Keşfet adımında ilk mesaj olarak gönderilir
  const [initialTopic, setInitialTopic] = useState<string | undefined>(undefined);

  return (
    <div className="min-h-screen bg-[#F6F5FB]">
      {!activePhase ? (
        <PhaseSelector
          provider={provider}
          onProviderChange={setProvider}
          onSelect={(phase, topic) => {
            setInitialTopic(topic);
            setActivePhase(phase);
          }}
        />
      ) : (
        <ChatView
          phase={activePhase}
          provider={provider}
          onProviderChange={setProvider}
          initialTopic={initialTopic}
          onBack={() => {
            setInitialTopic(undefined);
            setActivePhase(null);
          }}
          onPhaseChange={setActivePhase}
        />
      )}
    </div>
  );
}

export default App;
