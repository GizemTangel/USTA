import { extractSampleSize } from "../src/utils/evidence";

describe("extractSampleSize (konudan bağımsız)", () => {
  it("niteleyicili kişi isimlerini tanır", () => {
    expect(extractSampleSize("a cross-sectional study carried out with 65 intensive care nurses through a questionnaire")).toBe(65);
    expect(extractSampleSize("We enrolled 120 first-year nursing students.")).toBe(120);
  });
  it("'a total of' ifadesini önceler", () => {
    expect(extractSampleSize("A prospective study was carried out. A total of 74 intensive care unit nurses in Spain were included.")).toBe(74);
  });
  it("aynı cümlede sayılan grupları toplar", () => {
    expect(extractSampleSize("A total of the cohort... 992 ICU physicians (response rate 76.5%) and 3100 ICU nurses (response rate 63.3%) were studied.")).toBe(4092);
  });
  it("yaş ve süre ifadelerini örneklem sanmaz", () => {
    expect(extractSampleSize("Women aged 65 years old women were eligible.")).toBeNull();
    expect(extractSampleSize("Over 12 weeks patients improved.")).toBeNull();
  });
});

describe("yayın sayıları örneklem sayılmaz", () => {
  it("meta-analizde kişi sayısını alır", () => {
    expect(extractSampleSize("RESULTS: A total of 298 abstracts were initially assessed for inclusion eligibility: 16 of them were eventually appraised, covering 9466 medical students comprising 3781 (39.9%).")).toBe(9466);
    expect(extractSampleSize("RESULTS: A total of 69 cross-sectional studies and 3 longitudinal studies were included, comprising 71,633 university students.")).toBe(71633);
    expect(extractSampleSize("Eligible trials (n = 16 studies) enrolled 2,400 patients.")).toBe(2400);
  });
});

describe("öncelik kişi sayısında", () => {
  it("toplam örneklemi alt grup n değerine tercih eder", () => {
    expect(extractSampleSize("A total of 125 healthy students were randomly assigned to intervention (n = 58) or control group (n = 53).")).toBe(125);
    expect(extractSampleSize("RESULTS: A total of 992 ICU physicians (response rate 76.5%) and 3100 ICU nurses (response rate 63.3%) were studied.")).toBe(4092);
  });
});
