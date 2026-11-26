import pc from 'picocolors';
import { ScanDetails } from '@/types/audit';

export interface ExitEvaluation {
  exitCode: number;
  passed: boolean;
  reason: string;
}

/**
 * Evaluates whether a scan meets required CI/CD quality gates.
 */
export function evaluateCiExit(
  scan: ScanDetails,
  threshold = 80,
  failOnCritical = true
): ExitEvaluation {
  const score = scan.summary.score;
  const criticalCount = scan.summary.critical;

  if (failOnCritical && criticalCount > 0) {
    return {
      exitCode: 1,
      passed: false,
      reason: `CI/CD Failure: Detected ${criticalCount} critical WCAG accessibility violation(s).`,
    };
  }

  if (score < threshold) {
    return {
      exitCode: 1,
      passed: false,
      reason: `CI/CD Failure: Accessibility score (${score}/100) is below required threshold (${threshold}/100).`,
    };
  }

  return {
    exitCode: 0,
    passed: true,
    reason: `CI/CD Passed: Accessibility score (${score}/100) satisfies threshold (${threshold}/100).`,
  };
}

export function printCiVerdict(evaluation: ExitEvaluation): void {
  console.log(pc.dim('─'.repeat(70)));
  if (evaluation.passed) {
    console.log(`\n${pc.bgGreen(pc.black(pc.bold(' ✔ CI/CD PASS ')))}  ${pc.green(evaluation.reason)}\n`);
  } else {
    console.log(`\n${pc.bgRed(pc.white(pc.bold(' ✖ CI/CD FAIL ')))}  ${pc.red(evaluation.reason)}\n`);
  }
}
