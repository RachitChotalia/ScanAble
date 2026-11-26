import puppeteer, { Browser } from 'puppeteer';
import fs from 'fs';

let globalBrowser: Browser | null = null;
let isLaunching = false;

function findChromeExecutable(): string | undefined {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const possiblePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // ignore
    }
  }
  return undefined;
}

/**
 * Gets or initializes the shared Chromium browser instance for crawling.
 */
export async function getBrowserInstance(): Promise<Browser> {
  if (globalBrowser && globalBrowser.connected) {
    return globalBrowser;
  }

  if (isLaunching) {
    // Wait for in-flight launch
    while (isLaunching) {
      await new Promise(r => setTimeout(r, 100));
    }
    if (globalBrowser && globalBrowser.connected) {
      return globalBrowser;
    }
  }

  isLaunching = true;
  try {
    const executablePath = findChromeExecutable();

    globalBrowser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--no-zygote',
        '--window-size=1280,800',
      ],
      defaultViewport: {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
      },
    });

    // Handle sudden disconnect
    globalBrowser.on('disconnected', () => {
      globalBrowser = null;
    });

    return globalBrowser;
  } finally {
    isLaunching = false;
  }
}

/**
 * Safely closes the shared Chromium browser on shutdown or scan termination.
 */
export async function closeBrowserInstance(): Promise<void> {
  if (globalBrowser) {
    try {
      await globalBrowser.close();
    } catch {
      // Ignore if already closed
    } finally {
      globalBrowser = null;
    }
  }
}

// Cleanup hooks
if (typeof process !== 'undefined') {
  process.on('SIGINT', async () => {
    await closeBrowserInstance();
  });
  process.on('SIGTERM', async () => {
    await closeBrowserInstance();
  });
}
