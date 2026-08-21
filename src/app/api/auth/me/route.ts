import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { StorageService } from '@/lib/db/storage';

export async function GET(req: NextRequest) {
  const session = getSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  const user = await StorageService.findUserById(session.userId);
  if (!user) {
    // If memory fallback has session or valid JWT
    return NextResponse.json({
      authenticated: true,
      user: {
        id: session.userId,
        email: session.email,
        name: session.name,
      },
    });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
  });
}
