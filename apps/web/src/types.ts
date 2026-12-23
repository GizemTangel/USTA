export type Phase = "DISCOVER" | "DESIGN" | "EXECUTE" | "PUBLISH";

export interface Message {
  id: string;
  role: "nokta" | "user";
  content: string;
  /** Uygulamanın gerçekten çalıştırabildiği sabit eylemler (buton) */
  choices?: string[];
  /** Modelin önerdiği serbest adımlar: buton değil, tıklanınca mesaj kutusuna alınır */
  suggestions?: string[];
  artifact?: string | object;
  artifactLabel?: string;
  ethics_warning?: boolean;
  needs_review?: boolean;
  timestamp: Date;
}