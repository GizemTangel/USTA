import { loadEnv } from "../env-loader";
import { ClaudeAdapter } from "./claude.adapter";
import { OpenAIAdapter } from "./openai.adapter";
import { OllamaAdapter } from "./ollama.adapter";
import { MockAdapter } from "./mock.adapter";
import { GeminiAdapter } from "./gemini.adapter";
import { GrokAdapter } from "./grok.adapter";
import { AIProvider } from "./types";

export class ProviderFactory {
  static create(providerName?: string, modelName?: string): AIProvider {
    loadEnv();

    const activeProvider = providerName || process.env.USTA_ACTIVE_PROVIDER || "mock";
    
    let activeModel = modelName;
    if (!activeModel) {
      switch (activeProvider.toLowerCase()) {
        case "openai":
          activeModel = process.env.OPENAI_MODEL;
          break;
        case "claude":
          activeModel = process.env.ANTHROPIC_MODEL;
          break;
        case "gemini":
          activeModel = process.env.GEMINI_MODEL;
          break;
        case "grok":
          activeModel = process.env.GROK_MODEL;
          break;
        case "ollama":
          activeModel = process.env.OLLAMA_MODEL;
          break;
        case "mock":
          activeModel = process.env.USTA_MODEL_NAME;
          break;
      }
    }
    // USTA_MODEL_NAME yalnızca mock/ollama için genel yedektir; başka sağlayıcıya
    // (ör. Claude'a "llama3") yanlış model adı gönderip 404 almamak için kullanılmaz.
    if (!activeModel && ["mock", "ollama"].includes(activeProvider.toLowerCase())) {
      activeModel = process.env.USTA_MODEL_NAME || undefined;
    }

    switch (activeProvider.toLowerCase()) {
      case "claude":
        return new ClaudeAdapter(activeModel);
      case "openai":
        return new OpenAIAdapter(activeModel);
      case "ollama":
        return new OllamaAdapter(activeModel, process.env.OLLAMA_HOST);
      case "gemini":
        return new GeminiAdapter(activeModel);
      case "grok":
        return new GrokAdapter(activeModel);
      case "mock":
        return new MockAdapter(activeModel);
      default:
        throw new Error(`Bilinmeyen provider: ${activeProvider}`);
    }
  }
}
