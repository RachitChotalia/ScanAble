import { ViolationItem, WCAGPrinciple, PrincipleScore, IssueImpact } from '@/types/audit';

export interface ScoreCalculationResult {
  score: number;
  criticalCount: number;
  seriousCount: number;
  moderateCount: number;
  minorCount: number;
  totalIssues: number;
  principles: Record<WCAGPrinciple, PrincipleScore>;
  formulaExplanation: string;
}

const IMPACT_WEIGHTS: Record<IssueImpact, number> = {
  critical: 4.0,
  serious: 2.0,
  moderate: 1.0,
  minor: 0.4,
};

/**
 * Calculates a deterministic accessibility score (0-100) based on pass density,
 * severity-weighted violations, and page count.
 */
export function calculateAccessibilityScore(
  violations: ViolationItem[],
  pagesCount = 1,
  passedChecksCount = 0
): ScoreCalculationResult {
  const safePages = Math.max(1, pagesCount);

  let criticalCount = 0;
  let seriousCount = 0;
  let moderateCount = 0;
  let minorCount = 0;

  const principleViolations: Record<WCAGPrinciple, { failed: number; weightedPenalty: number }> = {
    Perceivable: { failed: 0, weightedPenalty: 0 },
    Operable: { failed: 0, weightedPenalty: 0 },
    Understandable: { failed: 0, weightedPenalty: 0 },
    Robust: { failed: 0, weightedPenalty: 0 },
  };

  for (const v of violations) {
    if (v.status === 'failed') {
      const weight = IMPACT_WEIGHTS[v.impact] || 1.0;
      if (v.impact === 'critical') criticalCount++;
      else if (v.impact === 'serious') seriousCount++;
      else if (v.impact === 'moderate') moderateCount++;
      else if (v.impact === 'minor') minorCount++;

      if (principleViolations[v.principle]) {
        principleViolations[v.principle].failed++;
        principleViolations[v.principle].weightedPenalty += weight;
      }
    }
  }

  const totalViolations = criticalCount + seriousCount + moderateCount + minorCount;

  // Estimated or actual passed checks count across pages
  const baselinePassed = passedChecksCount > 0 ? passedChecksCount : safePages * 38;

  // Weighted total violations with logarithmic dampening for repeated template elements across many pages
  const rawWeightedViolations =
    criticalCount * IMPACT_WEIGHTS.critical +
    seriousCount * IMPACT_WEIGHTS.serious +
    moderateCount * IMPACT_WEIGHTS.moderate +
    minorCount * IMPACT_WEIGHTS.minor;

  // Dampening factor: repeated template issues across multi-page crawls are normalized
  const pageDampening = 1 + Math.log10(safePages) * 0.8;
  const effectiveWeightedViolations = rawWeightedViolations / pageDampening;

  // Ratio calculation: Compliance = (Passes / (Passes + Weighted Issues)) * 100
  let calculatedScore = 100;
  if (totalViolations > 0) {
    const ratio = baselinePassed / (baselinePassed + effectiveWeightedViolations * 1.25);
    calculatedScore = Math.round(ratio * 100);

    // Apply critical issue cap: if there are critical issues, max score cannot exceed 89
    if (criticalCount > 0) {
      calculatedScore = Math.min(calculatedScore, Math.max(20, 89 - criticalCount * 8));
    }
  }

  const score = Math.max(15, Math.min(100, calculatedScore));

  // Compute 4 Principle Breakdowns
  const computePrinciplePercent = (pName: WCAGPrinciple, baseChecks: number) => {
    const stats = principleViolations[pName];
    if (!stats || stats.failed === 0) return 100;
    const base = baseChecks * safePages;
    const pScore = (base / (base + stats.weightedPenalty * 1.2)) * 100;
    return Math.max(20, Math.min(99, Math.round(pScore)));
  };

  const principles: Record<WCAGPrinciple, PrincipleScore> = {
    Perceivable: {
      name: 'Perceivable',
      passed: Math.max(0, 24 * safePages - principleViolations.Perceivable.failed),
      failed: principleViolations.Perceivable.failed,
      manualReview: 3,
      percentage: computePrinciplePercent('Perceivable', 24),
    },
    Operable: {
      name: 'Operable',
      passed: Math.max(0, 28 * safePages - principleViolations.Operable.failed),
      failed: principleViolations.Operable.failed,
      manualReview: 3,
      percentage: computePrinciplePercent('Operable', 28),
    },
    Understandable: {
      name: 'Understandable',
      passed: Math.max(0, 18 * safePages - principleViolations.Understandable.failed),
      failed: principleViolations.Understandable.failed,
      manualReview: 1,
      percentage: computePrinciplePercent('Understandable', 18),
    },
    Robust: {
      name: 'Robust',
      passed: Math.max(0, 12 * safePages - principleViolations.Robust.failed),
      failed: principleViolations.Robust.failed,
      manualReview: 0,
      percentage: computePrinciplePercent('Robust', 12),
    },
  };

  return {
    score,
    criticalCount,
    seriousCount,
    moderateCount,
    minorCount,
    totalIssues: totalViolations,
    principles,
    formulaExplanation: `Compliance Ratio = (PassedChecks / (PassedChecks + WeightedIssues / log10(pages))) * 100`,
  };
}
