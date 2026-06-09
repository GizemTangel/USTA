import { ProviderFactory } from "../src/providers/factory";
import { MockAdapter } from "../src/providers/mock.adapter";
import { ClaudeAdapter } from "../src/providers/claude.adapter";
import { OpenAIAdapter } from "../src/providers/openai.adapter";
import { GeminiAdapter } from "../src/providers/gemini.adapter";
import { GrokAdapter } from "../src/providers/grok.adapter";
import { OllamaAdapter } from "../src/providers/ollama.adapter";

jest.mock("../src/env-loader", () => ({
  loadEnv: jest.fn(),
}));

describe("ProviderFactory", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("provider mock seçildiğinde MockAdapter döner", () => {
    const provider = ProviderFactory.create("mock");
    expect(provider).toBeInstanceOf(MockAdapter);
    expect(provider.name).toBe("mock");
  });

  it("provider belirtilmediğinde USTA_ACTIVE_PROVIDER mock ise MockAdapter döner", () => {
    process.env.USTA_ACTIVE_PROVIDER = "mock";
    const provider = ProviderFactory.create();
    expect(provider).toBeInstanceOf(MockAdapter);
  });

  it("provider ve USTA_ACTIVE_PROVIDER belirtilmediğinde mock fallback çalışır", () => {
    delete process.env.USTA_ACTIVE_PROVIDER;
    const provider = ProviderFactory.create();
    expect(provider).toBeInstanceOf(MockAdapter);
  });

  it("openai seçildiğinde key yoksa hata fırlatır", () => {
    delete process.env.OPENAI_API_KEY;
    expect(() => ProviderFactory.create("openai")).toThrow("OPENAI_API_KEY environment variable is not set");
  });

  it("openai seçildiğinde key varsa OpenAIAdapter döner", () => {
    process.env.OPENAI_API_KEY = "test-openai-key";
    const provider = ProviderFactory.create("openai");
    expect(provider).toBeInstanceOf(OpenAIAdapter);
    expect(provider.name).toBe("openai");
  });

  it("claude seçildiğinde key yoksa hata fırlatır", () => {
    delete process.env.ANTHROPIC_API_KEY;
    expect(() => ProviderFactory.create("claude")).toThrow("ANTHROPIC_API_KEY environment variable is not set");
  });

  it("claude seçildiğinde key varsa ClaudeAdapter döner", () => {
    process.env.ANTHROPIC_API_KEY = "test-claude-key";
    const provider = ProviderFactory.create("claude");
    expect(provider).toBeInstanceOf(ClaudeAdapter);
    expect(provider.name).toBe("claude");
  });

  it("gemini seçildiğinde key yoksa hata fırlatır", () => {
    delete process.env.GEMINI_API_KEY;
    expect(() => ProviderFactory.create("gemini")).toThrow("GEMINI_API_KEY environment variable is not set");
  });

  it("gemini seçildiğinde key varsa GeminiAdapter döner", () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const provider = ProviderFactory.create("gemini");
    expect(provider).toBeInstanceOf(GeminiAdapter);
    expect(provider.name).toBe("gemini");
  });

  it("grok seçildiğinde key yoksa hata fırlatır", () => {
    delete process.env.GROK_API_KEY;
    expect(() => ProviderFactory.create("grok")).toThrow("GROK_API_KEY environment variable is not set");
  });

  it("grok seçildiğinde key varsa GrokAdapter döner", () => {
    process.env.GROK_API_KEY = "test-grok-key";
    const provider = ProviderFactory.create("grok");
    expect(provider).toBeInstanceOf(GrokAdapter);
    expect(provider.name).toBe("grok");
  });

  it("ollama seçildiğinde OllamaAdapter döner", () => {
    const provider = ProviderFactory.create("ollama");
    expect(provider).toBeInstanceOf(OllamaAdapter);
    expect(provider.name).toBe("ollama");
  });

  it("bilinmeyen sağlayıcı hatası fırlatır", () => {
    expect(() => ProviderFactory.create("invalid-provider")).toThrow("Bilinmeyen provider: invalid-provider");
  });
});
