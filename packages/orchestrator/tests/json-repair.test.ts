import { repairAndParseJSON } from "../src/utils/json-repair";

describe("repairAndParseJSON", () => {
  it("should parse standard valid JSON correctly", () => {
    const raw = `
    {
      "name": "USTA",
      "status": "active"
    }
    `;
    const parsed = repairAndParseJSON(raw);
    expect(parsed).toEqual({
      name: "USTA",
      status: "active",
    });
  });

  it("should extract JSON within markdown code blocks", () => {
    const raw = `
    \`\`\`json
    {
      "key": "value"
    }
    \`\`\`
    `;
    const parsed = repairAndParseJSON(raw);
    expect(parsed).toEqual({
      key: "value",
    });
  });

  it("should repair raw newlines in string literals", () => {
    const raw = '{\n  "description": "This is a\\nmultiline\\ntext with raw\\nnewlines."\n}';
    // Let's also test raw newlines in string:
    const rawWithRawNewline = '{\n  "description": "This is a\nmultiline\ntext with raw\nnewlines."\n}';
    const parsed = repairAndParseJSON(rawWithRawNewline);
    expect(parsed.description).toBe("This is a\nmultiline\ntext with raw\nnewlines.");
  });

  it("should clean trailing commas from arrays and objects without touching string values", () => {
    const raw = `
    {
      "array": [
        "item1",
        "item2",
      ],
      "object": {
        "inner": "value",
      },
      "comment": "value, }",
    }
    `;
    const parsed = repairAndParseJSON(raw);
    expect(parsed).toEqual({
      array: ["item1", "item2"],
      object: {
        inner: "value",
      },
      comment: "value, }",
    });
  });

  it("should handle valid Turkish characters and academic symbols without modification", () => {
    const raw = `
    {
      "turkish": "ş, ç, ğ, ı, ü, ö, Ş, Ç, Ğ, İ, Ö, Ü",
      "math": "α, β, γ, $, \\\\alpha, \\\\beta, \\\\frac{1}{2}"
    }
    `;
    const parsed = repairAndParseJSON(raw);
    expect(parsed.turkish).toBe("ş, ç, ğ, ı, ü, ö, Ş, Ç, Ğ, İ, Ö, Ü");
    expect(parsed.math).toBe("α, β, γ, $, \\alpha, \\beta, \\frac{1}{2}");
  });

  it("should escape invalid escape sequences like math symbols and paths", () => {
    const raw = `
    {
      "formula": "\\\\alpha + \\\\beta = \\\\gamma",
      "formula_unescaped": "\\alpha + \\beta = \\gamma",
      "path": "C:\\\\Users\\\\Name",
      "path_unescaped": "C:\\Users\\Name"
    }
    `;
    const parsed = repairAndParseJSON(raw);
    expect(parsed.formula).toBe("\\alpha + \\beta = \\gamma");
    expect(parsed.formula_unescaped).toBe("\\alpha + \\beta = \\gamma");
    expect(parsed.path).toBe("C:\\Users\\Name");
    expect(parsed.path_unescaped).toBe("C:\\Users\\Name");
  });
});

describe("HTML karakter kodları", () => {
  it("model çıktısındaki &#39; ve &amp; kodlarını düz metne çevirir, JSON yapısını korur", () => {
    const { repairAndParseJSON, decodeHtmlEntities } = require("../src/utils/json-repair");
    const out = repairAndParseJSON('{"artifact": "Pilates&#39;in etkisi &amp; ağrı", "choices": ["A &quot;B&quot;"]}');
    expect(out.artifact).toBe("Pilates'in etkisi & ağrı");
    expect(out.choices[0]).toBe('A "B"');
    expect(decodeHtmlEntities("x &lt; 0.05")).toBe("x < 0.05");
  });
});

