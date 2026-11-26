import { ScanDetails, ViolationItem } from '@/types/audit';

function escapeHtml(str: any): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Generates an executive-ready, standalone HTML file containing all
 * identified accessibility violations with their conforming corrected code replacements.
 */
export function generateRemediationHtmlFile(scan: ScanDetails): string {
  const host = (scan.sourceUrl || 'Site')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');

  const violationsWithFixes = scan.violations.filter(
    v => v.correctedCode || v.html
  );

  const issueCardsHtml = violationsWithFixes
    .map((v: ViolationItem, idx: number) => {
      const impactColors: Record<string, { bg: string; text: string; border: string }> = {
        critical: { bg: '#FEF2F2', text: '#991B1B', border: '#FCA5A5' },
        serious: { bg: '#FFF7ED', text: '#9A3412', border: '#FDBA74' },
        moderate: { bg: '#FFFBEB', text: '#92400E', border: '#FCD34D' },
        minor: { bg: '#EFF6FF', text: '#1E40AF', border: '#93C5FD' },
      };

      const color = impactColors[v.impact] || impactColors.moderate;

      return `
      <section class="violation-card">
        <header class="card-header">
          <div class="card-title-group">
            <span class="badge" style="background:${color.bg};color:${color.text};border-color:${color.border};">
              ${escapeHtml(v.impact.toUpperCase())}
            </span>
            <span class="badge badge-subtle">
              ${escapeHtml(v.wcagLevel)}
            </span>
            <h3 class="criterion-name">${idx + 1}. ${escapeHtml(v.wcagCriterion)}</h3>
          </div>
          <span class="rule-id font-mono">${escapeHtml(v.ruleId)}</span>
        </header>

        <p class="description">${escapeHtml(v.description)}</p>

        <div class="meta-row font-mono">
          <div><span class="meta-label">Target Selector:</span> <code>${escapeHtml(v.target || 'body')}</code></div>
          <div><span class="meta-label">Page:</span> <a href="${escapeHtml(v.pageUrl)}" target="_blank">${escapeHtml(v.pageUrl)}</a></div>
        </div>

        ${
          v.html
            ? `
        <div class="code-box failing-code">
          <div class="code-header">
            <span class="code-label">❌ Problematic Detected HTML</span>
          </div>
          <pre><code>${escapeHtml(v.html)}</code></pre>
        </div>`
            : ''
        }

        ${
          v.correctedCode
            ? `
        <div class="code-box fixed-code">
          <div class="code-header">
            <span class="code-label">✅ WCAG 2.2 Conforming Remediation (Copy & Apply)</span>
            <button class="copy-btn" onclick="navigator.clipboard.writeText(this.closest('.code-box').querySelector('code').innerText);this.innerText='Copied!';setTimeout(()=>this.innerText='Copy Fix',2000)">Copy Fix</button>
          </div>
          <pre><code>${escapeHtml(v.correctedCode)}</code></pre>
        </div>`
            : ''
        }

        ${
          v.whyItMatters
            ? `
        <div class="explanation-box">
          <strong>💡 Why this matters to users:</strong>
          <p>${escapeHtml(v.whyItMatters)}</p>
        </div>`
            : ''
        }

        ${
          v.verification
            ? `
        <div class="verification-box">
          <strong>🔍 How to verify:</strong>
          <p>${escapeHtml(v.verification)}</p>
        </div>`
            : ''
        }
      </section>
      `;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WCAG 2.2 Remediation Code - ${escapeHtml(host)}</title>
  <style>
    :root {
      --bg: #F8FAFC;
      --card-bg: #FFFFFF;
      --text: #0F172A;
      --text-muted: #64748B;
      --border: #E2E8F0;
      --primary: #0F172A;
      --emerald: #059669;
      --rose: #DC2626;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 32px 16px;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
    }
    .header-panel {
      background: #0F172A;
      color: #FFFFFF;
      padding: 32px;
      border-radius: 12px;
      margin-bottom: 24px;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.1);
    }
    .header-panel h1 {
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .header-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      font-size: 13px;
      color: #94A3B8;
      margin-top: 12px;
    }
    .stat-badge {
      background: rgba(255, 255, 255, 0.1);
      padding: 4px 10px;
      border-radius: 6px;
    }
    .violation-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 24px;
      margin-bottom: 20px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .card-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .criterion-name {
      font-size: 16px;
      font-weight: 700;
      color: var(--text);
    }
    .rule-id {
      font-size: 12px;
      color: var(--text-muted);
      background: #F1F5F9;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .badge {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid;
    }
    .badge-subtle {
      background: #F1F5F9;
      color: #334155;
      border-color: #CBD5E1;
    }
    .description {
      font-size: 14px;
      color: #334155;
      margin-bottom: 12px;
    }
    .meta-row {
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 16px;
      background: #F8FAFC;
      padding: 8px 12px;
      border-radius: 6px;
    }
    .meta-row code {
      color: #0F172A;
      font-weight: 600;
    }
    .meta-row a {
      color: #2563EB;
      text-decoration: none;
    }
    .code-box {
      border-radius: 8px;
      overflow: hidden;
      margin-bottom: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
    }
    .failing-code {
      border: 1px solid #FECACA;
      background: #FEF2F2;
    }
    .failing-code .code-header {
      background: #FEE2E2;
      color: #991B1B;
    }
    .fixed-code {
      border: 1px solid #A7F3D0;
      background: #ECFDF5;
    }
    .fixed-code .code-header {
      background: #D1FAE5;
      color: #065F46;
    }
    .code-header {
      padding: 8px 12px;
      font-weight: 600;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .copy-btn {
      background: #059669;
      color: #FFFFFF;
      border: none;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .copy-btn:hover { background: #047857; }
    pre {
      padding: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .explanation-box, .verification-box {
      font-size: 13px;
      border-radius: 6px;
      padding: 10px 14px;
      margin-top: 10px;
    }
    .explanation-box {
      background: #EFF6FF;
      color: #1E40AF;
      border: 1px solid #DBEAFE;
    }
    .verification-box {
      background: #F1F5F9;
      color: #334155;
      border: 1px solid #E2E8F0;
    }
    .font-mono { font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header-panel">
      <h1>🛠️ WCAG 2.2 Accessibility Remediation Code Guide</h1>
      <p>Target: <strong>${escapeHtml(scan.sourceUrl)}</strong></p>
      <div class="header-meta">
        <span class="stat-badge">Compliance Score: <strong>${scan.summary?.score ?? 0}/100</strong></span>
        <span class="stat-badge">Standard: <strong>WCAG 2.2 ${escapeHtml(scan.wcagLevel)}</strong></span>
        <span class="stat-badge">Actionable Fixes: <strong>${violationsWithFixes.length}</strong></span>
        <span class="stat-badge">Date: ${new Date(scan.createdAt).toLocaleDateString()}</span>
      </div>
    </div>

    ${issueCardsHtml}
  </div>
</body>
</html>`;
}
