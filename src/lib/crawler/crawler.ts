import { getBrowserInstance } from './browser-pool';
import { normalizeUrl, isUrlAllowed } from './url-utils';
import { validateTargetUrl } from '@/lib/security/ssrf';
import { analyzePageAccessibility } from '@/lib/accessibility/engine';
import { calculateAccessibilityScore } from '@/lib/accessibility/scorer';
import { getManualReviewChecklist } from '@/lib/accessibility/manual-review';
import { StorageService } from '@/lib/db/storage';
import { ScanDetails, ScannedPageItem, ViolationItem, WCAGLevel } from '@/types/audit';

export interface CrawlOptions {
  scanId: string;
  userId: string;
  startUrl: string;
  depth?: number;
  wcagLevel?: WCAGLevel;
  followSubdomains?: boolean;
  maxPages?: number;
  aiEnabled?: boolean;
  onProgress?: (progress: {
    discovered: number;
    scanned: number;
    currentUrl: string;
    violationsFound: number;
    statusText: string;
  }) => void;
}

// In-memory active scan progress store for live SSE/polling (persisted on globalThis)
const globalCrawlerStore = global as unknown as {
  activeScanProgress?: Map<
    string,
    {
      scanId: string;
      status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
      discovered: number;
      scanned: number;
      currentUrl: string;
      violationsFound: number;
      statusText: string;
      error?: string;
    }
  >;
};

if (!globalCrawlerStore.activeScanProgress) {
  globalCrawlerStore.activeScanProgress = new Map();
}

export const activeScanProgress = globalCrawlerStore.activeScanProgress;

export async function runCrawlerScan(options: CrawlOptions): Promise<ScanDetails> {
  const {
    scanId,
    userId,
    startUrl,
    depth = 10,
    wcagLevel = 'AA',
    followSubdomains = false,
    maxPages = 50,
    aiEnabled = true,
    onProgress,
  } = options;

  const startTime = Date.now();

  // 1. SSRF Safety Check
  const ssrf = await validateTargetUrl(startUrl);
  if (!ssrf.allowed || !ssrf.normalizedUrl) {
    const errorMsg = ssrf.reason || 'Invalid or restricted target URL.';
    activeScanProgress.set(scanId, {
      scanId,
      status: 'FAILED',
      discovered: 0,
      scanned: 0,
      currentUrl: startUrl,
      violationsFound: 0,
      statusText: errorMsg,
      error: errorMsg,
    });
    await StorageService.updateScanStatus(scanId, { status: 'FAILED' });
    throw new Error(errorMsg);
  }

  const rootUrl = ssrf.normalizedUrl;

  // Initialize progress
  const updateProgress = (scanned: number, currentUrl: string, statusText: string) => {
    const progressData = {
      scanId,
      status: 'IN_PROGRESS' as const,
      discovered: discoveredUrls.size,
      scanned,
      currentUrl,
      violationsFound: allViolations.length,
      statusText,
    };
    activeScanProgress.set(scanId, progressData);
    if (onProgress) onProgress(progressData);
  };

  const queue: { url: string; depth: number }[] = [{ url: rootUrl, depth: 0 }];
  const visitedUrls = new Set<string>();
  const discoveredUrls = new Set<string>([rootUrl]);

  const scannedPages: ScannedPageItem[] = [];
  const allViolations: ViolationItem[] = [];
  let totalAutomatedPassed = 0;

  updateProgress(0, rootUrl, 'Initializing Chromium browser and security sandbox...');
  await StorageService.updateScanStatus(scanId, { status: 'IN_PROGRESS' });

  const browser = await getBrowserInstance();

  while (queue.length > 0 && scannedPages.length < maxPages) {
    const currentItem = queue.shift()!;
    const { url: currentUrl, depth: currentDepth } = currentItem;

    if (visitedUrls.has(currentUrl)) continue;
    visitedUrls.add(currentUrl);

    updateProgress(scannedPages.length, currentUrl, `Rendering dynamic DOM for ${currentUrl}...`);

    let pageInstance;
    const pageStartTime = Date.now();
    let pageTitle = 'Page Audit';
    let statusCode = 200;
    let htmlSnapshot = '';

    try {
      pageInstance = await browser.newPage();
      await pageInstance.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 ScanAble-Auditor/2.2'
      );
      await pageInstance.setViewport({ width: 1280, height: 800 });

      // Navigate with timeout safety
      const response = await pageInstance.goto(currentUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      statusCode = response?.status() || 200;
      pageTitle = await pageInstance.title();

      // Brief hydration wait for SPAs
      await new Promise(r => setTimeout(r, 1000));

      htmlSnapshot = (await pageInstance.content()).substring(0, 10000);

      // Capture visual page screenshot
      let screenshotPath: string | undefined;
      try {
        const buf = await pageInstance.screenshot({ encoding: 'base64', type: 'jpeg', quality: 65 });
        screenshotPath = `data:image/jpeg;base64,${buf}`;
      } catch (shotErr) {
        console.warn('[Screenshot Warning]:', shotErr);
      }

      // Run accessibility analysis
      updateProgress(scannedPages.length, currentUrl, `Running axe-core & WCAG 2.2 checks on ${currentUrl}...`);
      const analysis = await analyzePageAccessibility(pageInstance, currentUrl, wcagLevel, aiEnabled);

      totalAutomatedPassed += analysis.passedCount;

      // Attach page screenshot to violations for visual inspection
      const pageViolationsWithScreenshot = analysis.violations.map(v => ({
        ...v,
        screenshotPath: screenshotPath || v.screenshotPath,
      }));

      allViolations.push(...pageViolationsWithScreenshot);

      // Extract new same-origin links if within max depth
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
            // Check SSRF for discovered link
            const linkSsrf = await validateTargetUrl(normalized);
            if (linkSsrf.allowed) {
              discoveredUrls.add(normalized);
              queue.push({ url: normalized, depth: currentDepth + 1 });
            }
          }
        }
      }

      const pageLoadTime = Date.now() - pageStartTime;
      const pageViolations = analysis.violations;

      const pageScoreResult = calculateAccessibilityScore(pageViolations, 1);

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
          total: pageViolations.length,
        },
        score: pageScoreResult.score,
      });
    } catch (pageErr: any) {
      console.warn(`[Crawler Warning on ${currentUrl}]:`, pageErr.message);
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

    updateProgress(scannedPages.length, currentUrl, `Completed analysis of ${currentUrl}`);
  }

  const durationSeconds = Number(((Date.now() - startTime) / 1000).toFixed(1));

  // Compute final aggregated scores & manual review catalog
  const finalScoreResult = calculateAccessibilityScore(allViolations, scannedPages.length);
  const manualReviewList = getManualReviewChecklist(wcagLevel, scannedPages.length);

  const scanResult: ScanDetails = {
    id: scanId,
    userId,
    sourceUrl: startUrl,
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

  // Persist to Neon DB / Storage
  await StorageService.saveScanResult(scanId, scanResult);

  activeScanProgress.set(scanId, {
    scanId,
    status: 'COMPLETED',
    discovered: discoveredUrls.size,
    scanned: scannedPages.length,
    currentUrl: 'Completed',
    violationsFound: allViolations.length,
    statusText: 'Audit complete! All pages and violations processed.',
  });

  return scanResult;
}
