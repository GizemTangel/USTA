import { AIProvider, AIResponse, AIResponseSchema, ProviderConnectionError } from "./types";

export class OllamaAdapter implements AIProvider {
  readonly name = "ollama";

  private readonly baseUrl: string;
  private readonly model: string;

  constructor(model = "llama3", baseUrl = "http://localhost:11434") {
    this.model = model;
    this.baseUrl = baseUrl;
  }

  async complete(prompt: string): Promise<AIResponse> {
    console.log("CALLING OLLAMA...");
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
  model: this.model,
  prompt,
  stream: false,
  format: "json",
}),
      });
    } catch (err) {
      throw new ProviderConnectionError(
        "Ollama",
        `http://localhost:11434 adresine bağlanılamadı — Ollama çalışıyor mu?`
      );
    }

    if (!res.ok) {
      throw new ProviderConnectionError("Ollama", `HTTP ${res.status}`);
    }

    const data = await res.json();

console.log("OLLAMA RAW RESPONSE:");
console.log(data);

const content = data.response ?? "";

console.log("OLLAMA CONTENT:");
console.log(content);

return AIResponseSchema.parse({ content });
  }
}