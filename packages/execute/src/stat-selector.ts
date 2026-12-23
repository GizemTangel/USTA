export type StatTest =
  | "binary_logistic_regression"
  | "linear_regression"
  | "chi_square"
  | "independent_t_test"
  | "mann_whitney_u"
  | "paired_t_test"
  | "wilcoxon_signed_rank"
  | "anova"
  | "repeated_measures_anova"
  | "kruskal_wallis"
  | "friedman";

export interface StatSelectorInput {
  outcomeType: "binary" | "continuous" | "categorical";
  groupCount: number;
  paired: boolean;
  normalDistribution: boolean;
}

/**
 * Sonuç değişkeni tipine, grup sayısına, eşleştirme durumuna ve normallik varsayımına göre
 * uygun istatistiksel testi seçer.
 * - Normal dağılım varsayımı sağlanıyorsa parametrik, sağlanmıyorsa parametrik olmayan karşılık seçilir.
 */
export function selectStatTest(input: StatSelectorInput): StatTest {
  const { outcomeType, groupCount, paired, normalDistribution } = input;

  if (outcomeType === "binary") return "binary_logistic_regression";
  if (outcomeType === "categorical") return "chi_square";

  // Sürekli sonuç değişkeni
  if (groupCount === 2) {
    if (paired) return normalDistribution ? "paired_t_test" : "wilcoxon_signed_rank";
    return normalDistribution ? "independent_t_test" : "mann_whitney_u";
  }
  if (groupCount > 2) {
    if (paired) return normalDistribution ? "repeated_measures_anova" : "friedman";
    return normalDistribution ? "anova" : "kruskal_wallis";
  }
  return "linear_regression";
}
