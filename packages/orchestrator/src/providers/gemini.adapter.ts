import { AIProvider, AIResponse, AIResponseSchema, ProviderConnectionError } from "./types";

export class GeminiAdapter implements AIProvider {
  readonly name = "gemini";

  private readonly apiKey: string;
  private readonly model: string;

  constructor(model = "gemini-1.5-pro") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is not set");
    }
    this.apiKey = key;
    this.model = model;
  }

  async complete(prompt: string): Promise<AIResponse> {
    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }],
              },
            ],
          }),
        }
      );
    } catch (err) {
      throw new ProviderConnectionError("Gemini", String(err));
    }

    if (!res.ok) {
      throw new ProviderConnectionError("Gemini", `HTTP ${res.status}`);
    }

    const data = await res.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    return AIResponseSchema.parse({ content });
  }
}
