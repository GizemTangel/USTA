export type Phase = "DISCOVER" | "DESIGN" | "EXECUTE" | "PUBLISH";

export interface Message {
  id: string;
  role: "nokta" | "user";
  content: string;
  choices?: string[];
  artifact?: string | object;
  artifactLabel?: string;
  ethics_warning?: boolean;
  needs_review?: boolean;
  timestamp: Date;
}