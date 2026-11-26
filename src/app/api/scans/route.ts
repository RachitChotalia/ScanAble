import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { StorageService } from '@/lib/db/storage';
import { hashPassword } from '@/lib/auth/passwords';
import { validateTargetUrl } from '@/lib/security/ssrf';
import { runCrawlerScan } from '@/lib/crawler/crawler';
import { WCAGLevel } from '@/types/audit';

export const runtime = 'nodejs';
export const maxDuration = 300; // 5 minutes

const scanRequestSchema = z.object({
  url: z.string().min(1, 'Target URL is required'),
  depth: z.number().min(1).max(50).default(10),
  wcagLevel: z.enum(['A', 'AA', 'AAA']).default('AA'),
  followSubdomains: z.boolean().default(false),
  maxPages: z.number().min(1).max(100).default(50),
  aiEnabled: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    let session = getSession(req);

    // Auto-create persistent demo auditor session if no auth header yet
    if (!session) {
      let demoUser = await StorageService.findUserByEmail('demo@scanable.app');
      if (!demoUser) {
        demoUser = await StorageService.createUser({
          name: 'Demo Auditor',
          email: 'demo@scanable.app',
          passwordHash: await hashPassword('scanable2026!'),
        });
      }
      session = {
        userId: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
      };
    }

    const body = await req.json();
    const parsed = scanRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid parameters' },
        { status: 400 }
      );
    }

    const { url, depth, wcagLevel, followSubdomains, maxPages, aiEnabled } = parsed.data;

    // 1. SSRF Safety Check
    const ssrf = await validateTargetUrl(url);
    if (!ssrf.allowed || !ssrf.normalizedUrl) {
      return NextResponse.json(
        { error: ssrf.reason || 'Invalid or forbidden target URL' },
        { status: 400 }
      );
    }

    // 2. Create scan in database
    const scan = await StorageService.createScan({
      userId: session.userId,
      sourceUrl: url,
      normalizedUrl: ssrf.normalizedUrl,
      crawlDepth: depth,
      wcagLevel: wcagLevel as WCAGLevel,
      followSubdomains,
    });

    // 3. Initiate crawler asynchronously (non-blocking) so client can immediately redirect to live progress UI
    runCrawlerScan({
      scanId: scan.id,
      userId: session.userId,
      startUrl: ssrf.normalizedUrl,
      depth,
      wcagLevel: wcagLevel as WCAGLevel,
      followSubdomains,
      maxPages,
      aiEnabled,
    }).catch(err => {
      console.error(`[Background Scan ${scan.id} Error]:`, err);
    });

    return NextResponse.json({
      scanId: scan.id,
      status: 'PENDING',
      url: ssrf.normalizedUrl,
      message: 'Scan initiated successfully.',
    });
  } catch (err: any) {
    console.error('[Scans POST Error]:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to start accessibility scan', requestId: Math.random().toString(36).substring(2, 9) },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    let session = getSession(req);
    let userId = session?.userId;

    if (!userId) {
      const demoUser = await StorageService.findUserByEmail('demo@scanable.app');
      userId = demoUser?.id || 'guest_user';
    }

    const scans = await StorageService.getUserScans(userId);
    return NextResponse.json({ scans });
  } catch (err: any) {
    console.error('[Scans GET Error]:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve scan history' },
      { status: 500 }
    );
  }
}
