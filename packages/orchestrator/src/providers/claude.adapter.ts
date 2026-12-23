import { AIProvider, AIResponse, AIResponseSchema, ProviderConnectionError } from "./types";

/** Geçerli (tarih eki olmayan) güncel model kimliği. ANTHROPIC_MODEL ile değiştirilebilir. */
export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";

/** Bilinen güncel Claude model kimlikleri (arayüz/README için). */
export const KNOWN_CLAUDE_MODELS = [
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "claude-haiku-4-5",
];

/** "claude-" ile başlamayan (ör. llama3, gpt-4o) değerleri yok sayar. */
export function resolveClaudeModel(candidate?: string): string {
  const fromParam = candidate?.trim();
  if (fromParam && fromParam.startsWith("claude-")) return fromParam;
  const fromEnv = process.env.ANTHROPIC_MODEL?.trim();
  if (fromEnv && fromEnv.startsWith("claude-")) return fromEnv;
  return DEFAULT_CLAUDE_MODEL;
}

/** Anthropic hata gövdesinden okunabilir mesaj çıkarır. */
export function describeClaudeError(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body);
    const type = parsed?.error?.type;
    const message = parsed?.error?.message;
    if (type || message) return `HTTP ${status} (${type ?? "error"}): ${message ?? ""}`.trim();
  } catch {
    /* JSON değil */
  }
  const snippet = body.trim().slice(0, 200);
  return snippet ? `HTTP ${status}: ${snippet}` : `HTTP ${status}`;
}

export class ClaudeAdapter implements AIProvider {
  readonly name = "claude";
  model: string;
  private readonly maxTokens: number;

  constructor(model?: string, maxTokens = Number(process.env.ANTHROPIC_MAX_TOKENS) || 8000) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) {
      throw new Error("ANTHROPIC_API_KEY environment variable is not set");
    }
    this.model = resolveClaudeModel(model);
    this.maxTokens = maxTokens;
  }

  private async send(prompt: string, model: string): Promise<Response> {
    const body: Record<string, unknown> = {
      model,
      max_tokens: this.maxTokens,
      messages: [{ role: "user", content: prompt }],
    };
    const effort = process.env.ANTHROPIC_EFFORT?.trim();
    if (effort) body.output_config = { effort };
    try {
      return await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": process.env.ANTHROPIC_API_KEY as string,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch (err: any) {
      throw new ProviderConnectionError("Claude", err?.message ?? String(err));
    }
  }

  async complete(prompt: string): Promise<AIResponse> {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY environment variable is not set");
    }

    let response = await this.send(prompt, this.model);

    // Model bulunamadıysa (eski/yanlış model adı) bir kez varsayılan modelle tekrar dene
    if (response.status === 404 && this.model !== DEFAULT_CLAUDE_MODEL) {
      const errorText = await response.text();
      console.warn(
        `⚠️  Claude modeli "${this.model}" bulunamadı (${describeClaudeError(404, errorText)}). ` +
          `"${DEFAULT_CLAUDE_MODEL}" ile tekrar deneniyor. .env içindeki ANTHROPIC_MODEL değerini güncelleyin.`
      );
      this.model = DEFAULT_CLAUDE_MODEL;
      response = await this.send(prompt, this.model);
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Claude hata detayı:", errorText);
      let detail = describeClaudeError(response.status, errorText);
      if (response.status === 401) detail += " — ANTHROPIC_API_KEY geçersiz görünüyor.";
      if (response.status === 404) detail += ` — model: ${this.model}`;
      throw new ProviderConnectionError("Claude", detail);
    }

    const data: any = await response.json();
    const content = (data.content ?? [])
      .filter((block: any) => block?.type === "text")
      .map((block: any) => block.text)
      .join("");

    if (data.stop_reason === "max_tokens") {
      console.warn(`⚠️  Claude yanıtı max_tokens (${this.maxTokens}) sınırında kesildi.`);
    }
    if (data.stop_reason === "refusal") {
      throw new ProviderConnectionError("Claude", "Model isteği yanıtlamayı reddetti (stop_reason: refusal).");
    }

    return AIResponseSchema.parse({ content });
  }
}
