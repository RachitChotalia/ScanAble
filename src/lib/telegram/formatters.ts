import { ScanDetails, IssueImpact } from '@/types/audit';

function escapeMarkdown(text: string): string {
  // Telegram Markdown v1 supports *bold*, _italic_, `code`, [link](url)
  return text.replace(/([_*`])/g, '\\$1');
}

export function formatScanSummaryMessage(scan: ScanDetails): string {
  const score = scan.summary?.score ?? 0;
  let scoreEmoji = '🟢';
  let scoreStatus = 'High Conformance';

  if (score < 70) {
    scoreEmoji = '🔴';
    scoreStatus = 'Critical Barriers Detected';
  } else if (score < 85) {
    scoreEmoji = '🟡';
    scoreStatus = 'Moderate Conformance';
  }

  const { critical, serious, moderate, minor, totalIssues, pagesScanned } = scan.summary;
  const p = scan.principles;

  let message = `🛡️ *ScanAble — WCAG 2.2 Audit Report*
━━━━━━━━━━━━━━━━━━━━━
🌐 *Target:* \`${scan.sourceUrl}\`
⏱️ *Duration:* ${scan.summary.durationSeconds}s | 📄 *Pages:* ${pagesScanned}

${scoreEmoji} *Accessibility Score: ${score} / 100*
*Status:* ${scoreStatus}

📊 *Violation Severity Breakdown:*
• 🚨 *Critical:* ${critical}
• ⚠️ *Serious:* ${serious}
• ⚡ *Moderate:* ${moderate}
• ℹ️ *Minor:* ${minor}
• 📦 *Total Issues:* ${totalIssues}

🏛️ *WCAG 2.2 Principles Compliance:*
• Perceivable: *${p?.Perceivable?.percentage ?? 100}%*
• Operable: *${p?.Operable?.percentage ?? 100}%*
• Understandable: *${p?.Understandable?.percentage ?? 100}%*
• Robust: *${p?.Robust?.percentage ?? 100}%*
`;

  // Top issues summary (up to 3 items)
  const topIssues = scan.violations.slice(0, 3);
  if (topIssues.length > 0) {
    message += `\n⚠️ *Top Immediate Action Items:*\n`;
    topIssues.forEach((v, i) => {
      const impactEmoji = v.impact === 'critical' ? '🚨' : v.impact === 'serious' ? '⚠️' : '⚡';
      const criterion = escapeMarkdown(v.wcagCriterion.substring(0, 35));
      const target = escapeMarkdown((v.target || 'element').substring(0, 30));
      message += `${i + 1}. ${impactEmoji} *${criterion}*\n   Selector: \`${target}\`\n`;
    });
  }

  message += `━━━━━━━━━━━━━━━━━━━━━
📎 *Attachments Sent Below:*
1. 📄 *PDF Audit Report* (Executive document)
2. 🛠️ *Remediation Code File* (Ready-to-use HTML fixes)`;

  return message;
}

export function formatWelcomeMessage(botName = 'WCAG Automation Bot'): string {
  return `👋 *Welcome to the ${botName}!*

I perform deep, headless Chromium accessibility audits against **W3C WCAG 2.2 (Level AA)** guidelines.

🚀 *How to use:*
Simply send me any website URL, for example:
• \`https://example.com\`
• \`https://github.com\`
• \`https://w3.org\`

✨ *What you will receive:*
1. 📊 *Deterministic Accessibility Score (0-100)*
2. 📄 *Full Executive PDF Audit Report*
3. 🛠️ *Modified / Corrected HTML Code File* with ready-to-copy accessible fixes!

Type \`/help\` anytime for assistance.`;
}

export function formatHelpMessage(): string {
  return `ℹ️ *WCAG Automation Bot — Help Guide*

Commands:
• \`/start\` — Restart the bot and view introduction
• \`/help\` — Display this instructions guide
• \`/status\` — Check bot engine status

To audit a webpage, simply paste any public URL:
👉 \`https://example.com\`

🛡️ *Security:* Internal addresses (localhost, 127.0.0.1, private LAN, cloud metadata) are strictly blocked.`;
}
