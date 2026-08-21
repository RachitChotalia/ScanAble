import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'scanable_jwt_default_secret_key_wcag_2026_enterprise';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface TokenPayload {
  userId: string;
  email: string;
  name: string;
}

/**
 * Sign a JWT token with user payload.
 */
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN as any,
  });
}

/**
 * Verify and decode a JWT token.
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    if (decoded && decoded.userId && decoded.email) {
      return {
        userId: decoded.userId,
        email: decoded.email,
        name: decoded.name || 'User',
      };
    }
    return null;
  } catch {
    return null;
  }
}
