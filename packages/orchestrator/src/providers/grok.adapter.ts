import { AIProvider, AIResponse, AIResponseSchema, ProviderConnectionError } from "./types";

export class GrokAdapter implements AIProvider {
  readonly name = "grok";

  private readonly apiKey: string;
  private readonly model: string;

  constructor(model = "grok-beta") {
    const key = process.env.GROK_API_KEY;
    if (!key) {
      throw new Error("GROK_API_KEY environment variable is not set");
    }
    this.apiKey = key;
    this.model = model;
  }

  async complete(prompt: string): Promise<AIResponse> {
    let res: Response;
    try {
      res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
        }),
      });
    } catch (err) {
      throw new ProviderConnectionError("Grok", String(err));
    }

    if (!res.ok) {
      throw new ProviderConnectionError("Grok", `HTTP ${res.status}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content ?? "";

    return AIResponseSchema.parse({ content });
  }
}
