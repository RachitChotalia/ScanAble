import { TelegramApi, TelegramUpdate } from './telegram-api';
import { formatScanSummaryMessage, formatWelcomeMessage, formatHelpMessage } from './formatters';
import { generateRemediationHtmlFile } from './code-exporter';
import { validateTargetUrl } from '@/lib/security/ssrf';
import { runCrawlerScan } from '@/lib/crawler/crawler';
import { StorageService } from '@/lib/db/storage';
import { exportScanToPdfBuffer } from '@/lib/export/export-service';
import { hashPassword } from '@/lib/auth/passwords';

// Extract first valid HTTP/HTTPS or plain domain URL from text
function extractUrl(text: string): string | null {
  const urlRegex = /(https?:\/\/[^\s]+|[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)/i;
  const match = text.match(urlRegex);
  if (!match) return null;

  let url = match[0].trim();
  // Strip trailing punctuation like ., ?, !
  url = url.replace(/[.,!?)]+$/, '');
  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }
  return url;
}

/**
 * Main dispatcher for Telegram updates
 */
export async function handleTelegramUpdate(update: TelegramUpdate): Promise<void> {
  const message = update.message;
  if (!message || !message.text) {
    return;
  }

  const chatId = message.chat.id;
  const rawText = message.text.trim();

  // 1. Handle Commands
  if (rawText === '/start') {
    await TelegramApi.sendMessage(chatId, formatWelcomeMessage());
    return;
  }

  if (rawText === '/help') {
    await TelegramApi.sendMessage(chatId, formatHelpMessage());
    return;
  }

  if (rawText === '/status') {
    await TelegramApi.sendMessage(
      chatId,
      `✅ *ScanAble Engine Status: Online*\n• WCAG Version: *2.2 AA*\n• Headless Browser: *Chromium (Puppeteer)*\n• AI Remediation: *Enabled*`
    );
    return;
  }

  // 2. Extract Target URL
  const targetUrl = extractUrl(rawText);

  if (!targetUrl) {
    await TelegramApi.sendMessage(
      chatId,
      `⚠️ *Please provide a valid website URL to audit.*\n\nExample:\n\`https://example.com\`\nor type \`/help\` for assistance.`
    );
    return;
  }

  // 3. SSRF & Security Validation
  await TelegramApi.sendChatAction(chatId, 'typing');
  const ssrf = await validateTargetUrl(targetUrl);

  if (!ssrf.allowed || !ssrf.normalizedUrl) {
    await TelegramApi.sendMessage(
      chatId,
      `🚫 *Forbidden or Invalid Target URL*\n\n*Reason:* ${ssrf.reason || 'Restricted domain or IP address.'}\n\nInternal, private, and loopback addresses cannot be audited.`
    );
    return;
  }

  const normalizedUrl = ssrf.normalizedUrl;

  // 4. Send Immediate Progress Message
  const initMsgRes = await TelegramApi.sendMessage(
    chatId,
    `🔍 *Starting WCAG 2.2 Accessibility Audit...*\n\n🌐 *Target:* \`${normalizedUrl}\`\n⏳ *Launching headless Chromium & auditing 90+ rules...*\n_This usually takes 15–30 seconds._`
  );

  const statusMessageId = initMsgRes.result?.message_id;

  try {
    // 5. Ensure a persistent auditor user exists in database
    let demoUser = await StorageService.findUserByEmail('telegram@scanable.app');
    if (!demoUser) {
      demoUser = await StorageService.createUser({
        name: 'Telegram User',
        email: 'telegram@scanable.app',
        passwordHash: await hashPassword('telegram-bot-2026'),
      });
    }

    const scanId = 'tg_' + Math.random().toString(36).substring(2, 11);

    await StorageService.createScan({
      userId: demoUser.id,
      sourceUrl: normalizedUrl,
      normalizedUrl,
      crawlDepth: 1,
      wcagLevel: 'AA',
      followSubdomains: false,
    });

    // Send action: upload_document
    await TelegramApi.sendChatAction(chatId, 'upload_document');

    // 6. Execute WCAG Crawler & Audit
    const scanResult = await runCrawlerScan({
      scanId,
      userId: demoUser.id,
      startUrl: normalizedUrl,
      depth: 1,
      maxPages: 1, // Focused, high-speed single-page audit for instant bot response
      wcagLevel: 'AA',
      aiEnabled: true,
      onProgress: (p) => {
        // Keep Telegram chat action active
        TelegramApi.sendChatAction(chatId, 'upload_document').catch(() => {});
      },
    });

    // 7. Format & Send Summary Message
    const summaryText = formatScanSummaryMessage(scanResult);

    if (statusMessageId) {
      await TelegramApi.editMessageText(chatId, statusMessageId, summaryText);
    } else {
      await TelegramApi.sendMessage(chatId, summaryText);
    }

    const hostSlug = normalizedUrl
      .replace(/^https?:\/\//i, '')
      .replace(/[^a-zA-Z0-9.-]/g, '_')
      .substring(0, 25);

    // 8. Generate & Send Executive PDF Report
    try {
      await TelegramApi.sendChatAction(chatId, 'upload_document');
      const pdfBuffer = await exportScanToPdfBuffer(scanResult);
      await TelegramApi.sendDocument(
        chatId,
        pdfBuffer,
        `wcag22-audit-${hostSlug}.pdf`,
        `📄 *Executive WCAG 2.2 Audit Report* (${scanResult.summary.score}/100)`,
        'application/pdf'
      );
    } catch (pdfErr: any) {
      console.warn('[Telegram PDF Delivery Warning]:', pdfErr.message);
      await TelegramApi.sendMessage(
        chatId,
        `⚠️ _Note: Executive PDF rendering encountered a timeout. The HTML remediation fixes file is delivered below._`
      );
    }

    // 9. Generate & Send Modified / Remediation Code File
    try {
      await TelegramApi.sendChatAction(chatId, 'upload_document');
      const remediationHtml = generateRemediationHtmlFile(scanResult);
      const htmlBuffer = Buffer.from(remediationHtml, 'utf-8');

      await TelegramApi.sendDocument(
        chatId,
        htmlBuffer,
        `wcag-fixes-${hostSlug}.html`,
        `🛠️ *Modified & Conforming Code Remediation File*\n_Open in any browser to copy-paste the accessible fixes._`,
        'text/html'
      );
    } catch (codeErr: any) {
      console.error('[Telegram Remediation File Delivery Error]:', codeErr);
    }
  } catch (err: any) {
    console.error(`[Telegram Scan Error for ${normalizedUrl}]:`, err);
    const errorMsg = `❌ *Audit Failed for* \`${normalizedUrl}\`\n\n*Error:* ${err.message || 'Page failed to load or timed out.'}\n\nPlease verify that the website is online and accessible.`;

    if (statusMessageId) {
      await TelegramApi.editMessageText(chatId, statusMessageId, errorMsg);
    } else {
      await TelegramApi.sendMessage(chatId, errorMsg);
    }
  }
}
