export interface PowerAnalysisInput {
  effectSize: number;
  alpha: number;
  power: number;
}

export function calculateSampleSize(input: PowerAnalysisInput): number {
  // Cohen's formula approximation for binary outcomes
  const { effectSize, alpha, power } = input;
  const zAlpha = alpha === 0.05 ? 1.96 : 2.576;
  const zPower = power === 0.80 ? 0.842 : 1.282;
  const n = Math.ceil(Math.pow((zAlpha + zPower) / effectSize, 2));
  return n;
}