export interface Journal {
  name: string;
  impactFactor: number;
  quartile: "Q1" | "Q2" | "Q3" | "Q4";
}

export function matchJournals(keywords: string[]): Journal[] {
  const journals: Journal[] = [
    { name: "Clinical Oral Implants Research", impactFactor: 4.9, quartile: "Q1" },
    { name: "Journal of Periodontology", impactFactor: 4.2, quartile: "Q1" },
    { name: "Journal of Dental Research", impactFactor: 6.1, quartile: "Q1" },
    { name: "Journal of Clinical Periodontology", impactFactor: 5.8, quartile: "Q1" },
  ];

  if (keywords.some(k => k.toLowerCase().includes("implant"))) {
    return journals.filter(j => j.name.includes("Implant") || j.name.includes("Dental"));
  }
  return journals.slice(0, 2);
}