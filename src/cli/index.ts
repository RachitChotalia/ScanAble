import { Command } from 'commander';
import ora from 'ora';
import fs from 'fs';
import path from 'path';
import pc from 'picocolors';
import { auditUrlCore, closeBrowserInstance } from '@/lib/core/scan-core';
import { renderBanner, renderScoreCard, renderMetricsTable, renderIssues, renderReportNotice } from '@/lib/cli/terminal-ui';
import { evaluateCiExit, printCiVerdict } from '@/lib/cli/ci-exit';
import { exportScanToPdfBuffer, generateCsvReport } from '@/lib/export/export-service';
import { generateRemediationHtmlFile } from '@/lib/telegram/code-exporter';
import { WCAGLevel } from '@/types/audit';

const program = new Command();

program
  .name('scanable')
  .description('Production-grade WCAG 2.2 Website Accessibility Auditor CLI')
  .version('1.0.0')
  .argument('<url>', 'Target website URL to audit (e.g. https://example.com)')
  .option('-l, --level <level>', 'Target WCAG conformance level (A, AA, AAA)', 'AA')
  .option('-t, --threshold <number>', 'Minimum compliance score threshold for CI/CD (0-100)', '80')
  .option('-d, --depth <number>', 'Crawl depth for link traversal (1-50)', '1')
  .option('-m, --max-pages <number>', 'Maximum pages to audit (1-100)', '1')
  .option('--subdomains', 'Follow subdomains during crawl', false)
  .option('--no-ai', 'Disable AI remediation generation')
  .option('-j, --json', 'Output machine-readable JSON to stdout', false)
  .option('-v, --verbose', 'Show full DOM snippets and remediation details', false)
  .option('-r, --report <format>', 'Generate export report file (pdf, html, csv)')
  .option('-o, --output <path>', 'Custom output path for report or JSON file')
  .option('--no-fail-on-critical', 'Do not fail CI/CD build exclusively for critical violations', false)
  .action(async (targetUrl: string, options: any) => {
    const isJson = Boolean(options.json);
    const wcagLevel = (options.level?.toUpperCase() || 'AA') as WCAGLevel;
    const threshold = parseInt(options.threshold, 10) || 80;
    const depth = parseInt(options.depth, 10) || 1;
    const maxPages = parseInt(options.maxPages, 10) || 1;
    const followSubdomains = Boolean(options.subdomains);
    const aiEnabled = options.ai !== false;
    const verbose = Boolean(options.verbose);
    const failOnCritical = options.failOnCritical !== false;

    let spinner: any = null;
    if (!isJson && process.stdout.isTTY) {
      spinner = ora({
        text: pc.cyan('Initializing Chromium sandbox & verifying URL...'),
        color: 'cyan',
      }).start();
    }

    try {
      // Execute WCAG core audit
      const scanResult = await auditUrlCore({
        url: targetUrl,
        wcagLevel,
        depth,
        maxPages,
        followSubdomains,
        aiEnabled,
        onProgress: (p) => {
          if (spinner) {
            spinner.text = pc.cyan(`[${p.phase}] ${p.message}`);
          }
        },
      });

      if (spinner) {
        spinner.succeed(pc.green(`WCAG 2.2 audit completed in ${scanResult.summary.durationSeconds}s`));
      }

      // 1. JSON Output Mode
      if (isJson) {
        const jsonString = JSON.stringify(scanResult, null, 2);
        if (options.output) {
          const resolvedPath = path.resolve(process.cwd(), options.output);
          fs.writeFileSync(resolvedPath, jsonString, 'utf-8');
        } else {
          console.log(jsonString);
        }

        const evaluation = evaluateCiExit(scanResult, threshold, failOnCritical);
        await closeBrowserInstance();
        process.exit(evaluation.exitCode);
      }

      // 2. Rich Terminal Output Mode
      renderBanner();
      renderScoreCard(scanResult);
      renderMetricsTable(scanResult);
      renderIssues(scanResult, verbose);

      // 3. Optional Report Generation
      if (options.report) {
        const reportFormat = String(options.report).toLowerCase();
        const hostSlug = scanResult.normalizedUrl
          .replace(/^https?:\/\//i, '')
          .replace(/[^a-zA-Z0-9.-]/g, '_')
          .substring(0, 30);

        let defaultFileName = `wcag22-${hostSlug}.${reportFormat}`;
        let finalPath = options.output
          ? path.resolve(process.cwd(), options.output)
          : path.resolve(process.cwd(), defaultFileName);

        if (reportFormat === 'pdf') {
          const pdfBuffer = await exportScanToPdfBuffer(scanResult);
          fs.writeFileSync(finalPath, pdfBuffer);
          renderReportNotice(finalPath, 'pdf');
        } else if (reportFormat === 'html') {
          const htmlContent = generateRemediationHtmlFile(scanResult);
          fs.writeFileSync(finalPath, htmlContent, 'utf-8');
          renderReportNotice(finalPath, 'html');
        } else if (reportFormat === 'csv') {
          const csvContent = generateCsvReport(scanResult);
          fs.writeFileSync(finalPath, csvContent, 'utf-8');
          renderReportNotice(finalPath, 'csv');
        } else {
          console.warn(pc.yellow(`⚠️ Unsupported report format: ${reportFormat}. Supported: pdf, html, csv.`));
        }
      }

      // 4. CI/CD Exit Evaluation
      const evaluation = evaluateCiExit(scanResult, threshold, failOnCritical);
      printCiVerdict(evaluation);

      await closeBrowserInstance();
      process.exit(evaluation.exitCode);
    } catch (err: any) {
      if (spinner) {
        spinner.fail(pc.red(`Audit aborted: ${err.message}`));
      } else if (!isJson) {
        console.error(pc.red(`\n✖ Execution Error: ${err.message}\n`));
      } else {
        console.error(JSON.stringify({ error: err.message }));
      }

      await closeBrowserInstance();
      process.exit(2);
    }
  });

// Run command line parsing
program.parse(process.argv);
