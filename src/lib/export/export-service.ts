import { ScanDetails, ViolationItem, WCAGPrinciple, IssueImpact } from '@/types/audit';
import { getBrowserInstance } from '@/lib/crawler/browser-pool';

/**
 * Escapes HTML entities for secure printable document rendering
 */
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
 * Generates CSV string from ScanDetails
 */
export function generateCsvReport(scan: ScanDetails): string {
  const headers = [
    'Violation ID',
    'Page URL',
    'Rule ID',
    'WCAG Criterion',
    'Level',
    'Principle',
    'Impact',
    'Status',
    'Target Selector',
    'Description',
    'Why It Matters',
    'Failing HTML Snippet',
    'Recommended Remediation',
    'Verification Steps',
  ];

  const escapeCsv = (str: any = '') => {
    const clean = String(str || '').replace(/"/g, '""');
    return `"${clean}"`;
  };

  const rows = scan.violations.map((v, i) => [
    escapeCsv(v.id || `v-${i + 1}`),
    escapeCsv(v.pageUrl),
    escapeCsv(v.ruleId),
    escapeCsv(v.wcagCriterion),
    escapeCsv(v.wcagLevel),
    escapeCsv(v.principle),
    escapeCsv(v.impact),
    escapeCsv(v.status),
    escapeCsv(v.target || ''),
    escapeCsv(v.description),
    escapeCsv(v.whyItMatters || ''),
    escapeCsv(v.html || ''),
    escapeCsv(v.correctedCode || v.help || ''),
    escapeCsv(v.verification || ''),
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

/**
 * Generates a comprehensive, executive-ready HTML audit report
 * tailored for high-quality PDF rendering via headless Chromium.
 */
export function generateHtmlPrintReport(scan: ScanDetails): string {
  const formattedDate = new Date(scan.createdAt || Date.now()).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formattedTime = new Date(scan.createdAt || Date.now()).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const score = scan.summary?.score ?? 0;
  let scoreColor = '#10B981'; // green
  let scoreLabel = 'High Accessibility Conformance';
  let scoreDescription = 'The evaluated pages exhibit strong adherence to WCAG 2.2 criteria with minimal critical barriers.';

  if (score < 70) {
    scoreColor = '#EF4444'; // red
    scoreLabel = 'Action Required (Critical Barriers Detected)';
    scoreDescription = 'Significant accessibility violations found that severely impede assistive technology users. Immediate remediation required.';
  } else if (score < 85) {
    scoreColor = '#F59E0B'; // amber
    scoreLabel = 'Moderate Conformance (Remediation Needed)';
    scoreDescription = 'Several accessibility issues identified that impact user experience across assistive devices.';
  }

  const principlesList: WCAGPrinciple[] = ['Perceivable', 'Operable', 'Understandable', 'Robust'];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WCAG 2.2 Accessibility Audit Report - ${escapeHtml(scan.sourceUrl)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 10mm 14mm 10mm;
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 8pt;
        color: #94A3B8;
      }
      @bottom-left {
        content: "ScanAble Enterprise WCAG 2.2 Audit";
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 8pt;
        color: #94A3B8;
      }
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      font-size: 9.5pt;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .no-print {
      display: none;
    }

    @media screen {
      body {
        max-width: 900px;
        margin: 30px auto;
        padding: 40px;
        background: #F8FAFC;
        box-shadow: 0 4px 25px rgba(0,0,0,0.08);
        border-radius: 12px;
      }
      .no-print {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-bottom: 24px;
        padding-bottom: 16px;
        border-bottom: 1px solid #E2E8F0;
      }
      .btn-action {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 16px;
        font-size: 13px;
        font-weight: 600;
        border-radius: 8px;
        cursor: pointer;
        text-decoration: none;
        border: 1px solid #CBD5E1;
        background: #FFFFFF;
        color: #1E293B;
      }
      .btn-primary {
        background: #0284C7;
        color: #FFFFFF;
        border-color: #0284C7;
      }
    }

    /* Executive Header */
    .header-bar {
      border-bottom: 2.5px solid #0284C7;
      padding-bottom: 16px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }

    .brand-logo {
      font-size: 22pt;
      font-weight: 900;
      color: #0284C7;
      letter-spacing: -0.8px;
      margin: 0;
      line-height: 1.1;
    }

    .brand-logo span {
      color: #0284C7;
    }

    .doc-subtitle {
      font-size: 13pt;
      font-weight: 700;
      color: #0F172A;
      margin: 4px 0 2px 0;
    }

    .target-url {
      font-size: 9.5pt;
      color: #475569;
      margin-top: 4px;
      word-break: break-all;
    }

    .meta-box {
      text-align: right;
      font-size: 8.5pt;
      color: #64748B;
      line-height: 1.4;
    }

    .level-badge {
      display: inline-block;
      background: #0284C7;
      color: #FFFFFF;
      font-weight: 800;
      font-size: 8pt;
      padding: 4px 10px;
      border-radius: 4px;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
      text-transform: uppercase;
    }

    /* Executive Summary Hero */
    .executive-card {
      background: #0F172A;
      color: #FFFFFF;
      border-radius: 8px;
      padding: 18px 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .score-circle {
      text-align: right;
      flex-shrink: 0;
      margin-left: 20px;
    }

    .score-num {
      font-size: 38pt;
      font-weight: 900;
      color: #38BDF8;
      line-height: 1;
    }

    .score-max {
      font-size: 12pt;
      color: #94A3B8;
      font-weight: 700;
    }

    /* 4-Metric Grid */
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 22px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .metric-card {
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 12px 14px;
      background: #F8FAFC;
    }

    .metric-label {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #64748B;
    }

    .metric-val {
      font-size: 20pt;
      font-weight: 800;
      margin-top: 3px;
      line-height: 1.1;
    }

    .c-crit { color: #DC2626; border-left: 3.5px solid #DC2626; }
    .c-ser { color: #EA580C; border-left: 3.5px solid #EA580C; }
    .c-mod { color: #D97706; border-left: 3.5px solid #D97706; }
    .c-min { color: #2563EB; border-left: 3.5px solid #2563EB; }

    /* Section Headings */
    .section-title {
      font-size: 11.5pt;
      font-weight: 800;
      color: #0F172A;
      margin: 24px 0 10px 0;
      padding-bottom: 5px;
      border-bottom: 1.5px solid #E2E8F0;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      page-break-after: avoid;
      break-after: avoid;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
      font-size: 8.5pt;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    th, td {
      border: 1px solid #CBD5E1;
      padding: 8px 10px;
      text-align: left;
    }

    th {
      background: #F1F5F9;
      font-weight: 700;
      color: #334155;
    }

    .progress-bar-container {
      background: #E2E8F0;
      height: 8px;
      border-radius: 4px;
      overflow: hidden;
      margin-top: 4px;
      width: 100%;
    }

    .progress-bar-fill {
      height: 100%;
      background: #0284C7;
      border-radius: 4px;
    }

    /* Violation Cards */
    .violation-card {
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 12px 14px;
      margin-bottom: 12px;
      background: #FFFFFF;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .v-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }

    .v-title {
      font-weight: 700;
      font-size: 9.5pt;
      color: #0F172A;
    }

    .badge {
      display: inline-block;
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      padding: 2px 6px;
      border-radius: 4px;
    }

    .badge-critical { background: #FEE2E2; color: #991B1B; border: 1px solid #F87171; }
    .badge-serious { background: #FFEDD5; color: #9A3412; border: 1px solid #FB923C; }
    .badge-moderate { background: #FEF3C7; color: #92400E; border: 1px solid #FCD34D; }
    .badge-minor { background: #DBEAFE; color: #1E40AF; border: 1px solid #93C5FD; }

    .code-box {
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 8pt;
      background: #0F172A;
      color: #E2E8F0;
      padding: 8px 10px;
      border-radius: 4px;
      margin: 4px 0 8px 0;
      white-space: pre-wrap;
      word-break: break-all;
    }

    .code-fix-box {
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 8pt;
      background: #F0FDF4;
      color: #166534;
      border: 1px solid #BBF7D0;
      padding: 8px 10px;
      border-radius: 4px;
      margin: 4px 0 8px 0;
      white-space: pre-wrap;
      word-break: break-all;
    }

    .manual-card {
      border: 1px solid #E2E8F0;
      border-left: 3.5px solid #8B5CF6;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 10px;
      background: #FFFFFF;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .footer-signoff {
      margin-top: 32px;
      padding-top: 14px;
      border-top: 1.5px solid #CBD5E1;
      font-size: 7.5pt;
      color: #64748B;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .footer-grid {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 20px;
      margin-top: 8px;
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()" class="btn-action btn-primary">
      🖨️ Print / Save as PDF
    </button>
    <button onclick="window.close()" class="btn-action">
      ✕ Close
    </button>
  </div>

  <!-- Header -->
  <div class="header-bar">
    <div>
      <div class="brand-logo">Scan<span>Able</span></div>
      <div class="doc-subtitle">WCAG 2.2 Accessibility Conformance Audit</div>
      <div class="target-url">Target URL: <strong>${escapeHtml(scan.sourceUrl)}</strong></div>
    </div>
    <div class="meta-box">
      <div class="level-badge">WCAG 2.2 CONFORMANCE: LEVEL ${escapeHtml(scan.wcagLevel)}</div>
      <div>Audit Date: <strong>${formattedDate}</strong></div>
      <div>Time: <strong>${formattedTime}</strong></div>
      <div>Duration: <strong>${scan.summary?.durationSeconds ?? 0}s</strong></div>
      <div>Pages Evaluated: <strong>${scan.summary?.pagesScanned ?? scan.pages?.length ?? 1}</strong></div>
    </div>
  </div>

  <!-- Executive Summary Card -->
  <div class="executive-card">
    <div style="flex: 1;">
      <div style="font-size: 8pt; text-transform: uppercase; letter-spacing: 1px; color: #94A3B8; font-weight: 700;">Executive Conformance Summary</div>
      <div style="font-size: 13.5pt; font-weight: 800; margin-top: 4px; color: #FFFFFF;">
        ${scoreLabel}
      </div>
      <div style="font-size: 8.5pt; color: #CBD5E1; margin-top: 4px; line-height: 1.4;">
        ${scoreDescription}
      </div>
      <div style="font-size: 8pt; color: #94A3B8; margin-top: 8px;">
        Evaluated <strong>${scan.summary?.automatedPassedCount ?? 0}</strong> automated passing checks and <strong>${scan.summary?.totalIssues ?? scan.violations.length}</strong> violations.
      </div>
    </div>
    <div class="score-circle">
      <div class="score-num" style="color: ${scoreColor};">${score}</div>
      <div class="score-max">/ 100 SCORE</div>
    </div>
  </div>

  <!-- 4 Severity Metric Cards -->
  <div class="metric-grid">
    <div class="metric-card c-crit">
      <div class="metric-label">Critical Issues</div>
      <div class="metric-val">${String(scan.summary?.critical ?? 0).padStart(2, '0')}</div>
    </div>
    <div class="metric-card c-ser">
      <div class="metric-label">Serious Issues</div>
      <div class="metric-val">${String(scan.summary?.serious ?? 0).padStart(2, '0')}</div>
    </div>
    <div class="metric-card c-mod">
      <div class="metric-label">Moderate Issues</div>
      <div class="metric-val">${String(scan.summary?.moderate ?? 0).padStart(2, '0')}</div>
    </div>
    <div class="metric-card c-min">
      <div class="metric-label">Minor Issues</div>
      <div class="metric-val">${String(scan.summary?.minor ?? 0).padStart(2, '0')}</div>
    </div>
  </div>

  <!-- Section 1: WCAG 2.2 Principles Breakdown -->
  <div class="section-title">1. WCAG 2.2 Principle Breakdown</div>
  <table>
    <thead>
      <tr>
        <th style="width: 28%;">Principle</th>
        <th style="width: 25%;">Compliance Score</th>
        <th style="width: 15%;">Passed Checks</th>
        <th style="width: 15%;">Failed Checks</th>
        <th style="width: 17%;">Manual Review Items</th>
      </tr>
    </thead>
    <tbody>
      ${principlesList.map((pName) => {
        const pData = scan.principles?.[pName] || {
          percentage: 100,
          passed: 0,
          failed: 0,
          manualReview: 0,
        };
        return `
          <tr>
            <td><strong>${escapeHtml(pName)}</strong></td>
            <td>
              <strong>${pData.percentage}%</strong>
              <div class="progress-bar-container">
                <div class="progress-bar-fill" style="width: ${pData.percentage}%;"></div>
              </div>
            </td>
            <td><span style="color: #16A34A; font-weight: 700;">${pData.passed}</span></td>
            <td><span style="color: ${pData.failed > 0 ? '#DC2626' : '#64748B'}; font-weight: 700;">${pData.failed}</span></td>
            <td>${pData.manualReview} items</td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  <!-- Section 2: Scanned Pages Inventory -->
  <div class="section-title">2. Scanned Pages Inventory (${scan.pages?.length ?? 1})</div>
  <table>
    <thead>
      <tr>
        <th style="width: 5%;">#</th>
        <th style="width: 50%;">Page Title & Target URL</th>
        <th style="width: 12%;">HTTP Status</th>
        <th style="width: 13%;">Load Time</th>
        <th style="width: 10%;">Issues</th>
        <th style="width: 10%;">Score</th>
      </tr>
    </thead>
    <tbody>
      ${(scan.pages && scan.pages.length > 0 ? scan.pages : [{
        title: scan.sourceUrl,
        url: scan.sourceUrl,
        statusCode: 200,
        loadTimeMs: 350,
        violationsCount: { total: scan.violations.length },
        score: scan.summary?.score ?? score,
      }]).map((p: any, i: number) => `
        <tr>
          <td>${i + 1}</td>
          <td>
            <strong>${escapeHtml(p.title || 'Audited Page')}</strong><br/>
            <span style="font-size: 7.5pt; color: #64748B;">${escapeHtml(p.url)}</span>
          </td>
          <td><span style="color: ${p.statusCode === 200 ? '#16A34A' : '#DC2626'}; font-weight: 700;">${p.statusCode || 200}</span></td>
          <td>${p.loadTimeMs || 0}ms</td>
          <td><strong style="color: ${(p.violationsCount?.total || 0) > 0 ? '#DC2626' : '#16A34A'};">${p.violationsCount?.total || 0}</strong></td>
          <td><strong>${p.score ?? score}/100</strong></td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <!-- Section 3: Detailed Violations & Code Remediations -->
  <div class="section-title">3. Detailed Violations & Code Remediations (${scan.violations.length})</div>
  ${scan.violations.length === 0 ? `
    <div style="padding: 16px; background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 6px; color: #166534; font-size: 8.5pt; margin-bottom: 16px;">
      ✓ <strong>Zero Automated Violations Found:</strong> All automated test suites passed according to WCAG 2.2 Level ${escapeHtml(scan.wcagLevel)} specifications.
    </div>
  ` : scan.violations.map((v, i) => `
    <div class="violation-card">
      <div class="v-header">
        <div class="v-title">#${i + 1}. ${escapeHtml(v.wcagCriterion)} <span style="font-size: 8pt; color: #64748B; font-weight: 400;">(${escapeHtml(v.ruleId)})</span></div>
        <span class="badge badge-${v.impact}">${escapeHtml(v.impact)} • Level ${escapeHtml(v.wcagLevel)} • ${escapeHtml(v.principle)}</span>
      </div>

      <div style="font-size: 8.5pt; color: #1E293B; margin-bottom: 5px;">
        <strong>Issue:</strong> ${escapeHtml(v.description)}
      </div>

      <div style="font-size: 8pt; color: #64748B; margin-bottom: 6px;">
        <strong>Target Page:</strong> ${escapeHtml(v.pageUrl)}<br/>
        <strong>DOM Selector:</strong> <code>${escapeHtml(v.target || 'body')}</code>
      </div>

      ${v.whyItMatters ? `
        <div style="font-size: 8pt; color: #334155; margin-bottom: 6px; background: #F8FAFC; padding: 6px 8px; border-left: 2.5px solid #0284C7; border-radius: 2px;">
          <strong>Why It Matters for Assistive Users:</strong> ${escapeHtml(v.whyItMatters)}
        </div>
      ` : ''}

      ${v.html ? `
        <div style="font-size: 7.5pt; color: #64748B; font-weight: 700;">Non-compliant Code Snippet:</div>
        <div class="code-box">${escapeHtml(v.html)}</div>
      ` : ''}

      ${v.correctedCode ? `
        <div style="font-size: 7.5pt; color: #166534; font-weight: 700;">Recommended Remediation / Accessible Replacement:</div>
        <div class="code-fix-box">${escapeHtml(v.correctedCode)}</div>
      ` : ''}

      ${v.verification ? `
        <div style="font-size: 7.5pt; color: #475569; margin-top: 4px;">
          <strong>Conformance Verification:</strong> ${escapeHtml(v.verification)}
        </div>
      ` : ''}
    </div>
  `).join('')}

  <!-- Section 4: Manual Review Checklist -->
  <div class="section-title">4. WCAG 2.2 Manual Verification Required Checklist (${scan.manualReviewItems?.length ?? 0})</div>
  <p style="font-size: 8pt; color: #64748B; margin-bottom: 10px;">
    Automated scanners reliably test 30-40% of WCAG criteria. The following subjective and cognitive criteria require human verification by certified accessibility specialists:
  </p>
  ${(scan.manualReviewItems || []).map((item, idx) => `
    <div class="manual-card">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <strong style="font-size: 9pt;">[ ] #${idx + 1}. ${escapeHtml(item.criterion)} — ${escapeHtml(item.title)}</strong>
        <span class="badge" style="background: #F3E8FF; color: #6B21A8; border: 1px solid #D8B4FE;">Level ${escapeHtml(item.level)} • Human Audit</span>
      </div>
      <div style="font-size: 8pt; color: #334155; margin-top: 4px;">
        <strong>Audit Rationale:</strong> ${escapeHtml(item.whyManual)}
      </div>
      ${item.verificationSteps && item.verificationSteps.length > 0 ? `
        <div style="margin-top: 4px;">
          <strong style="font-size: 7.5pt; color: #475569;">Testing Verification Steps:</strong>
          <ul style="margin: 3px 0 0 16px; padding: 0; font-size: 7.5pt; color: #475569;">
            ${item.verificationSteps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}
    </div>
  `).join('')}

  <!-- Footer & Sign-off -->
  <div class="footer-signoff">
    <div class="footer-grid">
      <div>
        <strong>Methodology & Conformance Statement:</strong><br/>
        This audit was performed in accordance with W3C Web Content Accessibility Guidelines (WCAG) 2.2 specifications at Level ${escapeHtml(scan.wcagLevel)}. Automated rules were evaluated using axe-core and custom WCAG 2.2 AST heuristics across real browser DOM environments. Complete digital accessibility conformance requires resolving the automated violations and completing the human verification checklist above.
      </div>
      <div style="text-align: right;">
        <strong>ScanAble Platform v2.2</strong><br/>
        Report ID: <code>${escapeHtml(scan.id)}</code><br/>
        Conformance: WCAG 2.2 Level ${escapeHtml(scan.wcagLevel)}
      </div>
    </div>
  </div>

  <script>
    if (window.location.search.includes('print=true')) {
      window.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => window.print(), 300);
      });
    }
  </script>
</body>
</html>`;
}

/**
 * Renders the full executive report HTML and converts it into a binary PDF Buffer
 * using the shared headless Chromium browser instance.
 */
export async function exportScanToPdfBuffer(scan: ScanDetails): Promise<Buffer> {
  const html = generateHtmlPrintReport(scan);
  const browser = await getBrowserInstance();
  const page = await browser.newPage();

  try {
    // Set high-density viewport for crisp text & graphics
    await page.setViewport({ width: 1200, height: 1600, deviceScaleFactor: 2 });
    await page.setContent(html, {
      waitUntil: 'load',
      timeout: 30000,
    });

    // Brief stabilization pause for full font & layout rendering
    await new Promise(r => setTimeout(r, 400));

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '12mm',
        bottom: '14mm',
        left: '10mm',
        right: '10mm',
      },
      preferCSSPageSize: true,
    });

    return Buffer.from(pdfBuffer);
  } finally {
    try {
      await page.close();
    } catch {
      // ignore
    }
  }
}
