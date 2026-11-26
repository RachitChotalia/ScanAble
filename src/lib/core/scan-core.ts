import { getBrowserInstance, closeBrowserInstance } from '@/lib/crawler/browser-pool';
import { validateTargetUrl } from '@/lib/security/ssrf';
import { normalizeUrl, isUrlAllowed } from '@/lib/crawler/url-utils';
import { analyzePageAccessibility } from '@/lib/accessibility/engine';
import { calculateAccessibilityScore } from '@/lib/accessibility/scorer';
import { getManualReviewChecklist } from '@/lib/accessibility/manual-review';
import { ScanDetails, ScannedPageItem, ViolationItem, WCAGLevel } from '@/types/audit';

export interface ScanCoreOptions {
  url: string;
  wcagLevel?: WCAGLevel;
  depth?: number;
  maxPages?: number;
  followSubdomains?: boolean;
  aiEnabled?: boolean;
  onProgress?: (progress: {
    phase: string;
    message: string;
    currentUrl?: string;
    scannedCount?: number;
    discoveredCount?: number;
    violationsCount?: number;
  }) => void;
}

/**
 * Pure, database-independent WCAG 2.2 audit engine.
 * Can be run standalone from CLI, CI/CD runners, or internal microservices.
 */
export async function auditUrlCore(options: ScanCoreOptions): Promise<ScanDetails> {
  const {
    url,
    wcagLevel = 'AA',
    depth = 1,
    maxPages = 1,
    followSubdomains = false,
    aiEnabled = true,
    onProgress,
  } = options;

  const startTime = Date.now();

  const reportProgress = (
    phase: string,
    message: string,
    currentUrl?: string,
    scannedCount?: number,
    discoveredCount?: number,
    violationsCount?: number
  ) => {
    if (onProgress) {
      onProgress({
        phase,
        message,
        currentUrl,
        scannedCount,
        discoveredCount,
        violationsCount,
      });
    }
  };

  // 1. SSRF Safety Check & URL Normalization
  reportProgress('VALIDATING', 'Validating target URL and resolving DNS security guards...', url);
  const ssrf = await validateTargetUrl(url);

  if (!ssrf.allowed || !ssrf.normalizedUrl) {
    throw new Error(ssrf.reason || 'Invalid or forbidden target URL.');
  }

  const rootUrl = ssrf.normalizedUrl;

  // 2. Initialize Browser
  reportProgress('LAUNCHING', 'Initializing headless Chromium sandbox...', rootUrl);
  const browser = await getBrowserInstance();

  const queue: { url: string; depth: number }[] = [{ url: rootUrl, depth: 0 }];
  const visitedUrls = new Set<string>();
  const discoveredUrls = new Set<string>([rootUrl]);

  const scannedPages: ScannedPageItem[] = [];
  const allViolations: ViolationItem[] = [];
  let totalAutomatedPassed = 0;

  // 3. Crawler Loop
  while (queue.length > 0 && scannedPages.length < maxPages) {
    const currentItem = queue.shift()!;
    const { url: currentUrl, depth: currentDepth } = currentItem;

    if (visitedUrls.has(currentUrl)) continue;
    visitedUrls.add(currentUrl);

    reportProgress(
      'RENDERING',
      `Rendering DOM and executing JavaScript for ${currentUrl}...`,
      currentUrl,
      scannedPages.length,
      discoveredUrls.size,
      allViolations.length
    );

    let pageInstance;
    const pageStartTime = Date.now();
    let pageTitle = 'Page Audit';
    let statusCode = 200;
    let htmlSnapshot = '';

    try {
      pageInstance = await browser.newPage();
      await pageInstance.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 ScanAble-CLI/2.2'
      );
      await pageInstance.setViewport({ width: 1280, height: 800 });

      const response = await pageInstance.goto(currentUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      statusCode = response?.status() || 200;
      pageTitle = await pageInstance.title();

      // Hydration pause for SPAs
      await new Promise(r => setTimeout(r, 1000));

      htmlSnapshot = (await pageInstance.content()).substring(0, 10000);

      // Screenshot for visual audits
      let screenshotPath: string | undefined;
      try {
        const buf = await pageInstance.screenshot({ encoding: 'base64', type: 'jpeg', quality: 65 });
        screenshotPath = `data:image/jpeg;base64,${buf}`;
      } catch {
        // Screenshot is optional
      }

      // Run accessibility analysis (axe-core + custom WCAG 2.2 checks + AI remediation)
      reportProgress(
        'AUDITING',
        `Running axe-core & custom WCAG 2.2 rules on ${currentUrl}...`,
        currentUrl,
        scannedPages.length,
        discoveredUrls.size,
        allViolations.length
      );

      const analysis = await analyzePageAccessibility(pageInstance, currentUrl, wcagLevel, aiEnabled);

      totalAutomatedPassed += analysis.passedCount;

      const pageViolationsWithScreenshot = analysis.violations.map(v => ({
        ...v,
        screenshotPath: screenshotPath || v.screenshotPath,
      }));

      allViolations.push(...pageViolationsWithScreenshot);

      // Extract new links if crawl depth permits
      if (currentDepth < depth && discoveredUrls.size < maxPages * 2) {
        const pageLinks: string[] = await pageInstance.evaluate(() => {
          return Array.from(document.querySelectorAll('a[href]'))
            .map(a => (a as HTMLAnchorElement).href)
            .filter(Boolean);
        });

        for (const rawLink of pageLinks) {
          const normalized = normalizeUrl(rawLink);
          if (
            normalized &&
            !discoveredUrls.has(normalized) &&
            isUrlAllowed(normalized, rootUrl, followSubdomains)
          ) {
            const linkSsrf = await validateTargetUrl(normalized);
            if (linkSsrf.allowed) {
              discoveredUrls.add(normalized);
              queue.push({ url: normalized, depth: currentDepth + 1 });
            }
          }
        }
      }

      const pageLoadTime = Date.now() - pageStartTime;
      const pageScoreResult = calculateAccessibilityScore(analysis.violations, 1);

      scannedPages.push({
        id: 'pg_' + Math.random().toString(36).substring(2, 11),
        url: currentUrl,
        depth: currentDepth,
        title: pageTitle || currentUrl,
        statusCode,
        loadTimeMs: pageLoadTime,
        htmlSnapshot,
        screenshotPath,
        violationsCount: {
          critical: pageScoreResult.criticalCount,
          serious: pageScoreResult.seriousCount,
          moderate: pageScoreResult.moderateCount,
          minor: pageScoreResult.minorCount,
          total: analysis.violations.length,
        },
        score: pageScoreResult.score,
      });
    } catch (pageErr: any) {
      scannedPages.push({
        id: 'pg_' + Math.random().toString(36).substring(2, 11),
        url: currentUrl,
        depth: currentDepth,
        title: 'Error Loading Page',
        statusCode: 500,
        loadTimeMs: Date.now() - pageStartTime,
        htmlSnapshot: '',
        violationsCount: { critical: 0, serious: 0, moderate: 0, minor: 0, total: 0 },
        score: 100,
      });
    } finally {
      if (pageInstance) {
        try {
          await pageInstance.close();
        } catch {
          // ignore
        }
      }
    }
  }

  const durationSeconds = Number(((Date.now() - startTime) / 1000).toFixed(1));

  // 4. Score Calculation & Manual Review Checklist
  const finalScoreResult = calculateAccessibilityScore(allViolations, Math.max(1, scannedPages.length));
  const manualReviewList = getManualReviewChecklist(wcagLevel, Math.max(1, scannedPages.length));

  return {
    id: 'cli_' + Math.random().toString(36).substring(2, 11),
    userId: 'cli_user',
    sourceUrl: url,
    normalizedUrl: rootUrl,
    status: 'COMPLETED',
    crawlDepth: depth,
    wcagLevel,
    followSubdomains,
    summary: {
      pagesScanned: scannedPages.length,
      totalPagesDiscovered: discoveredUrls.size,
      totalIssues: allViolations.length,
      critical: finalScoreResult.criticalCount,
      serious: finalScoreResult.seriousCount,
      moderate: finalScoreResult.moderateCount,
      minor: finalScoreResult.minorCount,
      manualReview: manualReviewList.length,
      automatedPassedCount: totalAutomatedPassed,
      score: finalScoreResult.score,
      durationSeconds,
    },
    principles: finalScoreResult.principles,
    pages: scannedPages,
    violations: allViolations,
    manualReviewItems: manualReviewList,
    startedAt: new Date(startTime).toISOString(),
    completedAt: new Date().toISOString(),
    createdAt: new Date(startTime).toISOString(),
  };
}

export { closeBrowserInstance };
