export interface StatResult {
  or?: number;
  ci?: [number, number];
  pValue: number;
}

export function interpretResult(result: StatResult): string {
  const significant = result.pValue < 0.05;
  const direction = significant ? "istatistiksel olarak anlamlı" : "istatistiksel olarak anlamlı değil";
  if (result.or && result.ci) {
    return `OR: ${result.or} (95% CI: ${result.ci[0]}-${result.ci[1]}, p=${result.pValue}) — ${direction}`;
  }
  return `p=${result.pValue} — ${direction}`;
}