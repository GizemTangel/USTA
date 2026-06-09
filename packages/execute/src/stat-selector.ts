export type StatTest =
  | "binary_logistic_regression"
  | "linear_regression"
  | "chi_square"
  | "mann_whitney_u"
  | "paired_t_test"
  | "anova";

export interface StatSelectorInput {
  outcomeType: "binary" | "continuous" | "categorical";
  groupCount: number;
  paired: boolean;
  normalDistribution: boolean;
}

export function selectStatTest(input: StatSelectorInput): StatTest {
  const { outcomeType, groupCount, paired, normalDistribution } = input;
  if (outcomeType === "binary") return "binary_logistic_regression";
  if (outcomeType === "continuous" && groupCount === 2 && paired) return "paired_t_test";
  if (outcomeType === "continuous" && groupCount === 2 && !paired && normalDistribution) return "mann_whitney_u";
  if (outcomeType === "continuous" && groupCount > 2) return "anova";
  if (outcomeType === "categorical") return "chi_square";
  return "linear_regression";
}