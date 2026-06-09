import { calculateSampleSize } from "../src/power-analysis";
import { ScaleModuleHook } from "../src/scale-recommender";
import { assembleDesignJson } from "../src/design-assembler";
import { SurveyBuilder } from "../src/survey-builder";
import * as fs from "fs";
import * as path from "path";

describe("power-analysis", () => {
  it("örneklem büyüklüğü hesaplar", () => {
    const n = calculateSampleSize({ effectSize: 0.3, alpha: 0.05, power: 0.80 });
    expect(n).toBeGreaterThan(0);
  });
});

describe("scale-recommender", () => {
  it("implant için OHIP-14 önerir", () => {
    const hook = new ScaleModuleHook();
    const scales = hook.recommend(["implant", "oral"]);
    expect(scales[0].name).toBe("OHIP-14");
  });
});

describe("design-assembler", () => {
  const tmpPath = path.join(__dirname, "tmp-design.json");

  afterEach(() => {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  });

  it("design.json oluşturur", () => {
    assembleDesignJson({ sample_size: 187 }, tmpPath);
    expect(fs.existsSync(tmpPath)).toBe(true);
    const content = JSON.parse(fs.readFileSync(tmpPath, "utf-8"));
    expect(content.sample_size).toBe(187);
  });
});
describe("survey-builder", () => {
  it("anket formu oluşturur", () => {
    const builder = new SurveyBuilder();
    const survey = builder.build("OHIP-14", ["diyabet", "sigara"]);
    expect(survey.title).toContain("OHIP-14");
    expect(survey.fields.length).toBeGreaterThan(0);
  });

  it("değişkenleri field olarak ekler", () => {
    const builder = new SurveyBuilder();
    const survey = builder.build("OHIP-14", ["diyabet", "sigara"]);
    const varFields = survey.fields.filter(f => f.id.startsWith("var_"));
    expect(varFields.length).toBe(2);
  });
});

describe("evidence-table-builder & outline-builder", () => {
  it("EvidenceTableBuilder doğru veriler döner", async () => {
    const { EvidenceTableBuilder } = await import("../src");
    const builder = new EvidenceTableBuilder();
    const rows = builder.build(["implant", "diyabet"]);
    expect(rows.length).toBe(2);
    expect(rows[0].study).toBe("Doe et al. (2023)");
  });

  it("OutlineBuilder doğru bölümler döner", async () => {
    const { OutlineBuilder } = await import("../src");
    const builder = new OutlineBuilder();
    const outline = builder.generate("kesitsel");
    expect(outline.length).toBe(4);
    expect(outline[0].title).toBe("Introduction");
  });
});