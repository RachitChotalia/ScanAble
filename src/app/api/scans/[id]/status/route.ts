import { NextRequest, NextResponse } from 'next/server';
import { activeScanProgress } from '@/lib/crawler/crawler';
import { StorageService } from '@/lib/db/storage';
import { getSession } from '@/lib/auth/session';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const scanId = params.id;

  // 1. Check in-memory live progress ticker
  const active = activeScanProgress.get(scanId);
  if (active) {
    return NextResponse.json(active);
  }

  // 2. Fallback to DB state
  const session = getSession(req);
  const scan = await StorageService.getScanById(scanId, session?.userId || '');

  if (!scan) {
    return NextResponse.json(
      { scanId, status: 'NOT_FOUND', statusText: 'Scan not found' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    scanId: scan.id,
    status: scan.status,
    discovered: scan.totalPages || 0,
    scanned: scan.pagesCompleted || 0,
    currentUrl: scan.sourceUrl,
    violationsFound: scan.totalIssues || 0,
    statusText: scan.status === 'COMPLETED' ? 'Audit complete!' : 'Processing...',
  });
}
