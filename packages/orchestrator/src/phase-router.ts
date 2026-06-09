export type Phase = "DISCOVER" | "DESIGN" | "EXECUTE" | "PUBLISH";

export function detectPhase(flags: {
  hasIdea: boolean;
  hasDesign: boolean;
  hasAnalysis: boolean;
}): Phase {
  if (flags.hasAnalysis) return "EXECUTE";
  if (flags.hasDesign) return "EXECUTE";
  if (flags.hasIdea) return "DESIGN";
  return "DISCOVER";
}

export function nextPhase(current: Phase): Phase | null {
  const order: Phase[] = ["DISCOVER", "DESIGN", "EXECUTE", "PUBLISH"];
  const idx = order.indexOf(current);
  return idx < order.length - 1 ? order[idx + 1] : null;
}