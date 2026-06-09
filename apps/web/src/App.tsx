import { useState } from "react";
import type { Phase } from "./types";
import { PhaseSelector } from "./components/PhaseSelector";
import { ChatView } from "./components/ChatView";
import "./App.css";

function App() {
  const [activePhase, setActivePhase] = useState<Phase | null>(null);

  return (
    <div className="min-h-screen bg-[#f9f8f6]">
      {!activePhase ? (
        <PhaseSelector onSelect={setActivePhase} />
      ) : (
        <ChatView
          phase={activePhase}
          onBack={() => setActivePhase(null)}
          onPhaseChange={setActivePhase}
        />
      )}
    </div>
  );
}

export default App;