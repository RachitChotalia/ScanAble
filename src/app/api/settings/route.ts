import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { StorageService } from '@/lib/db/storage';

export async function GET(req: NextRequest) {
  try {
    const session = getSession(req);
    const userId = session?.userId || 'guest_user';
    const settings = await StorageService.getUserSettings(userId);
    return NextResponse.json({ settings });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = getSession(req);
    const userId = session?.userId || 'guest_user';
    const body = await req.json();
    const settings = await StorageService.updateUserSettings(userId, body);
    return NextResponse.json({ settings, success: true });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
