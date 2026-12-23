import { extractKeyFinding } from "../src/utils/evidence";

describe("extractKeyFinding (öneri cümleleri bulgu değildir)", () => {
  it("sonuç bölümü yalnızca öneri içeriyorsa bulgular bölümünden ilişki cümlesini alır", () => {
    const a =
      "BACKGROUND: x. RESULTS: The emerging model demonstrated satisfactory model fit parameters. Conscientiousness (β = -0.13, p = 0.031) and emotional stability (β = -0.35, p = 0.002) inversely influenced sleep quality. CONCLUSION: Policymakers, nursing college administrators, and nurse educators could use these findings to evaluate students' personality traits. Copyright © 2024 Elsevier Inc.";
    expect(extractKeyFinding(a)).toMatch(/^Conscientiousness .* inversely influenced sleep quality\.$/);
  });

  it("PRACTICE IMPLICATIONS bölümünü atlar", () => {
    const a =
      "DESIGN AND METHODS: A cross-sectional design. FINDINGS: The majority of university students suffer from poor quality of sleep. The strongest predictor of having very poor sleep quality was addiction on twitter. PRACTICE IMPLICATIONS: An educational program about the importance of adequate sleep should be supported university students.";
    expect(extractKeyFinding(a)).toBe("The strongest predictor of having very poor sleep quality was addiction on twitter.");
  });

  it("bulgu bildiren sonuç cümlesini aynen alır", () => {
    const a = "RESULTS: 120 nurses. CONCLUSIONS: Night shift work was associated with higher burnout. Further studies are needed.";
    expect(extractKeyFinding(a)).toBe("Night shift work was associated with higher burnout.");
  });
});
