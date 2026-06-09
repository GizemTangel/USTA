import { Phase } from "./phase-router";

export function classifyIntent(input: string): Phase {
  const lower = input.toLowerCase();
  if (lower.includes("yayın") || lower.includes("manuscript") || lower.includes("imrad")) return "PUBLISH";
  if (lower.includes("analiz") || lower.includes("istatistik") || lower.includes("or:") || lower.includes("p<")) return "EXECUTE";
  if (lower.includes("tasarım") || lower.includes("örneklem") || lower.includes("anket")) return "DESIGN";
  return "DISCOVER";
}