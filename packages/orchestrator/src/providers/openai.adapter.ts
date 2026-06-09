import { AIProvider, AIResponse, AIResponseSchema, ProviderConnectionError } from "./types";

export class OpenAIAdapter implements AIProvider {
  readonly name = "openai";

  private readonly apiKey: string;
  private readonly model: string;

  constructor(model = "gpt-4o") {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      throw new Error("OPENAI_API_KEY environment variable is not set");
    }
    this.apiKey = key;
    this.model = model;
  }

  async complete(prompt: string): Promise<AIResponse> {
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 4096,
          messages: [{ role: "user", content: prompt }],
        }),
      });
    } catch (err) {
      throw new ProviderConnectionError("OpenAI", String(err));
    }

    if (!res.ok) {
      throw new ProviderConnectionError("OpenAI", `HTTP ${res.status}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content ?? "";

    return AIResponseSchema.parse({ content });
  }
}