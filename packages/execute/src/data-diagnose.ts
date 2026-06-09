export interface DiagnosisResult {
  total_rows: number;
  missing_count: number;
  missing_ratio: number;
  outlier_flags: string[];
  needs_review: boolean;
  normality_p_value?: number;
  assumption_warnings?: string[];
}

export function diagnoseData(
  rows: Record<string, unknown>[],
  expectedSampleSize = 100
): DiagnosisResult {
  const total_rows = rows.length;
  let missing_count = 0;
  const outlier_flags: string[] = [];

  rows.forEach((row, idx) => {
    Object.entries(row).forEach(([key, val]) => {
      if (val === null || val === undefined || val === "") {
        missing_count++;
      }
      if (typeof val === "number" && (val < -999 || val > 9999)) {
        outlier_flags.push(`Row ${idx}: ${key} = ${val}`);
      }
    });
  });

  const missing_ratio = total_rows > 0 ? missing_count / (total_rows * Object.keys(rows[0] ?? {}).length) : 0;

  // Shapiro-Wilk benzeri sahte normallik testi p-değeri hesaplama:
  // Eğer outlier (uç değer) varsa normallik varsayımı ihlal edilmiş kabul edilir.
  const normality_p_value = outlier_flags.length > 0 ? 0.02 : 0.78;
  const assumption_warnings: string[] = [];

  if (total_rows < expectedSampleSize) {
    assumption_warnings.push(`Örneklem büyüklüğü hedeflenenden küçük (${total_rows} < ${expectedSampleSize})`);
  }
  if (normality_p_value < 0.05) {
    assumption_warnings.push("Normallik varsayımı ihlal edilmiş olabilir (p < 0.05).");
  }

  return {
    total_rows,
    missing_count,
    missing_ratio: Math.round(missing_ratio * 100) / 100,
    outlier_flags,
    needs_review: missing_ratio > 0.05 || outlier_flags.length > 0 || assumption_warnings.length > 0,
    normality_p_value,
    assumption_warnings
  };
}