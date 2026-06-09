import { AIProvider, AIResponse, AIResponseSchema } from "./types";

export class ClaudeAdapter implements AIProvider {
  readonly name = "claude";

  constructor(model?: string) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) {
      throw new Error("ANTHROPIC_API_KEY environment variable is not set");
    }
  }

  async complete(prompt: string): Promise<AIResponse> {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY environment variable is not set");
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 4000,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
  const errorBody = await response.json();
  console.error("Claude hata detayı:", JSON.stringify(errorBody, null, 2));
  throw new Error(`Claude bağlantı hatası: HTTP ${response.status}`);
}

    const data = await response.json();
    const content = data.content[0].text;
    return AIResponseSchema.parse({ content });
  }
}