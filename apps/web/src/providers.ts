/** Arayüzde seçilebilen yapay zekâ sağlayıcıları (ana sayfa ve çalışma ekranı ortak kullanır) */
export const PROVIDERS: { value: string; label: string }[] = [
  { value: "claude", label: "Claude" },
  { value: "ollama", label: "Ollama (yerel)" },
  { value: "mock", label: "Mock (çevrimdışı)" },
  { value: "gemini", label: "Gemini" },
  { value: "openai", label: "OpenAI" },
  { value: "grok", label: "Grok" },
];
