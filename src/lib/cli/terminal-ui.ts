import pc from 'picocolors';
import { ScanDetails } from '@/types/audit';

export function renderBanner(): void {
  console.log(
    pc.cyan(
      pc.bold('\n🛡️  ScanAble — Production WCAG 2.2 Auditor CLI')
    )
  );
  console.log(pc.dim('Automated DOM analysis • axe-core • Custom WCAG 2.2 rules • AI remediation\n'));
}

export function renderScoreCard(scan: ScanDetails): void {
  const score = scan.summary.score;
  let scoreBadge = '';
  let statusText = '';

  if (score >= 85) {
    scoreBadge = pc.bgGreen(pc.black(pc.bold(` SCORE: ${score} / 100 `)));
    statusText = pc.green('High Conformance — Complies with core criteria');
  } else if (score >= 70) {
    scoreBadge = pc.bgYellow(pc.black(pc.bold(` SCORE: ${score} / 100 `)));
    statusText = pc.yellow('Moderate Conformance — Several remediation items required');
  } else {
    scoreBadge = pc.bgRed(pc.white(pc.bold(` SCORE: ${score} / 100 `)));
    statusText = pc.red('Critical Barriers Detected — Immediate remediation required');
  }

  console.log(`${scoreBadge}  ${statusText}`);
  console.log(pc.dim(`Target: ${scan.sourceUrl} | Standard: WCAG 2.2 ${scan.wcagLevel} | Duration: ${scan.summary.durationSeconds}s`));
  console.log(pc.dim('─'.repeat(70)));
}

export function renderMetricsTable(scan: ScanDetails): void {
  const { critical, serious, moderate, minor, automatedPassedCount, manualReview, totalIssues } = scan.summary;

  console.log(pc.bold('\n📊 Audit Metrics Summary:'));
  console.log(`  ${pc.green('✔ Passed Automated Checks:')}   ${pc.bold(String(automatedPassedCount))}`);
  console.log(`  ${pc.yellow('⚠ Manual Review Required:')}    ${pc.bold(String(manualReview))}`);
  console.log(`  ${pc.red('🚨 Critical Violations:')}       ${pc.bold(String(critical))}`);
  console.log(`  ${pc.magenta('⚠️ Serious Violations:')}        ${pc.bold(String(serious))}`);
  console.log(`  ${pc.yellow('⚡ Moderate Violations:')}       ${pc.bold(String(moderate))}`);
  console.log(`  ${pc.blue('ℹ Minor Violations:')}          ${pc.bold(String(minor))}`);
  console.log(`  ${pc.dim('📦 Total Issue Count:')}          ${pc.bold(String(totalIssues))}`);

  console.log(pc.bold('\n🏛️  WCAG 2.2 Principles Compliance:'));
  const p = scan.principles;
  const renderP = (name: string, pct: number) => {
    const col = pct >= 85 ? pc.green : pct >= 70 ? pc.yellow : pc.red;
    const barLength = Math.round(pct / 5);
    const bar = col('█'.repeat(barLength) + '░'.repeat(20 - barLength));
    console.log(`  ${name.padEnd(16)} [${bar}] ${col(pc.bold(`${pct}%`))}`);
  };

  renderP('Perceivable', p?.Perceivable?.percentage ?? 100);
  renderP('Operable', p?.Operable?.percentage ?? 100);
  renderP('Understandable', p?.Understandable?.percentage ?? 100);
  renderP('Robust', p?.Robust?.percentage ?? 100);
}

export function renderIssues(scan: ScanDetails, verbose = false): void {
  const violations = scan.violations;
  if (violations.length === 0) {
    console.log(pc.green('\n🎉 Outstanding! No automated WCAG violations detected.'));
    return;
  }

  const displayCount = verbose ? violations.length : Math.min(5, violations.length);
  console.log(
    pc.bold(`\n🚨 Key Accessibility Violations (${displayCount} of ${violations.length}):`)
  );

  for (let i = 0; i < displayCount; i++) {
    const v = violations[i];
    const impactColor =
      v.impact === 'critical'
        ? pc.red
        : v.impact === 'serious'
        ? pc.magenta
        : v.impact === 'moderate'
        ? pc.yellow
        : pc.blue;

    console.log(
      `\n  ${pc.bold(`${i + 1}.`)} ${impactColor(pc.bold(`[${v.impact.toUpperCase()}]`))} ${pc.bold(v.wcagCriterion)} ${pc.dim(`(${v.ruleId})`)}`
    );
    console.log(`     ${pc.dim('Selector:')} ${pc.cyan(v.target || 'body')}`);
    console.log(`     ${pc.dim('Issue:')}    ${v.description}`);

    if (v.html && verbose) {
      console.log(`     ${pc.dim('Snippet:')}  ${pc.gray(v.html.trim().substring(0, 160))}`);
    }

    if (v.correctedCode && verbose) {
      console.log(`     ${pc.green('Fix:')}      ${pc.green(v.correctedCode.trim().substring(0, 160))}`);
    }
  }

  if (!verbose && violations.length > 5) {
    console.log(
      pc.dim(`\n  ... and ${violations.length - 5} more issues. Run with --verbose to view all.`)
    );
  }
}

export function renderReportNotice(reportPath: string, format: string): void {
  console.log(
    `\n📄 ${pc.bold(`Report Generated:`)} ${pc.cyan(pc.underline(reportPath))} ${pc.dim(`(${format.toUpperCase()})`)}`
  );
}
