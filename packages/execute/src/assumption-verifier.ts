export interface AssumptionStatus {
  normalDistributionVerified: boolean;
  sampleSizeSufficient: boolean;
  warningFlags: string[];
}

export class AssumptionVerifier {
  verify(
    rowsCount: number,
    normalDistributionP: number,
    expectedSampleSize: number
  ): AssumptionStatus {
    const warningFlags: string[] = [];
    
    if (rowsCount < expectedSampleSize) {
      warningFlags.push(`Örneklem büyüklüğü hedeflenenden küçük (${rowsCount} < ${expectedSampleSize})`);
    }
    if (normalDistributionP < 0.05) {
      warningFlags.push("Normallik varsayımı ihlal edilmiş olabilir (p < 0.05). Parametrik olmayan alternatif testlerin kullanılması gerekebilir.");
    }

    return {
      normalDistributionVerified: normalDistributionP >= 0.05,
      sampleSizeSufficient: rowsCount >= expectedSampleSize,
      warningFlags
    };
  }
}
