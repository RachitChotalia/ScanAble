import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, TokenPayload } from './jwt';

export const AUTH_COOKIE_NAME = 'scanable_auth_token';

/**
 * Extracts and verifies user session from NextRequest cookies or Authorization header.
 */
export function getSession(req: NextRequest): TokenPayload | null {
  // 1. Try Cookie
  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (cookieToken) {
    const verified = verifyToken(cookieToken);
    if (verified) return verified;
  }

  // 2. Try Authorization Bearer Header
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.substring(7).trim();
    const verified = verifyToken(bearerToken);
    if (verified) return verified;
  }

  return null;
}

/**
 * Enforces authentication. If not authenticated, returns a 401 JSON Response.
 */
export function requireAuth(req: NextRequest): { session: TokenPayload } | { response: NextResponse } {
  const session = getSession(req);
  if (!session) {
    return {
      response: NextResponse.json(
        { error: 'Unauthorized. Please sign in to perform this action.', code: 'UNAUTHORIZED' },
        { status: 401 }
      ),
    };
  }
  return { session };
}
