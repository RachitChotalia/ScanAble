import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { StorageService } from '@/lib/db/storage';
import { runCrawlerScan } from '@/lib/crawler/crawler';
import { WCAGLevel } from '@/types/audit';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const previousScan = await StorageService.getScanById(params.id, session.userId);
    if (!previousScan) {
      return NextResponse.json({ error: 'Original scan not found' }, { status: 404 });
    }

    // Create new scan with identical config
    const newScan = await StorageService.createScan({
      userId: session.userId,
      sourceUrl: previousScan.sourceUrl,
      normalizedUrl: previousScan.normalizedUrl || previousScan.sourceUrl,
      crawlDepth: previousScan.crawlDepth || 10,
      wcagLevel: (previousScan.wcagLevel || 'AA') as WCAGLevel,
      followSubdomains: Boolean(previousScan.followSubdomains),
    });

    // Start crawl asynchronously
    runCrawlerScan({
      scanId: newScan.id,
      userId: session.userId,
      startUrl: previousScan.normalizedUrl || previousScan.sourceUrl,
      depth: previousScan.crawlDepth || 10,
      wcagLevel: (previousScan.wcagLevel || 'AA') as WCAGLevel,
      followSubdomains: Boolean(previousScan.followSubdomains),
    }).catch(err => console.error('[Rescan Error]:', err));

    return NextResponse.json({
      scanId: newScan.id,
      status: 'PENDING',
      message: 'Rescan initiated successfully',
    });
  } catch (err: any) {
    console.error('[Rescan Error]:', err);
    return NextResponse.json({ error: 'Failed to initiate rescan' }, { status: 500 });
  }
}
