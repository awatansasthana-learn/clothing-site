import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyCustomerToken } from '../lib/sessionAuth.ts';
import { getOrCreateUser } from '../db/repository.ts';

export interface AuthenticatedCustomer {
  uid: string;
  email: string;
  displayName: string | null;
  authProvider: 'google' | 'email';
}

export interface AuthRequest extends Request {
  user?: AuthenticatedCustomer;
  guestToken?: string;
}

const GUEST_TOKEN_REGEX = /^[a-zA-Z0-9_-]{12,128}$/;

async function verifyBearerToken(
  token: string,
): Promise<AuthenticatedCustomer | null> {
  // 1. Check custom signed email-account Bearer token first (prefixed with zl1.)
  if (token.startsWith('zl1.')) {
    const verified = verifyCustomerToken(token);
    if (!verified) return null;
    return {
      uid: verified.uid,
      email: verified.email,
      displayName: verified.displayName,
      authProvider: verified.authProvider,
    };
  }

  // 2. Otherwise verify as Firebase ID token (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || '';
    if (email) {
      await getOrCreateUser(decoded.uid, email, decoded.name ?? null, 'google');
    }
    return {
      uid: decoded.uid,
      email,
      displayName: decoded.name ?? null,
      authProvider: 'google',
    };
  } catch {
    return null;
  }
}

export const attachSessionContext = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
) => {
  const rawGuest = req.headers['x-guest-token'];
  if (typeof rawGuest === 'string' && GUEST_TOKEN_REGEX.test(rawGuest)) {
    req.guestToken = rawGuest;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      const verified = await verifyBearerToken(token);
      if (verified) {
        req.user = verified;
      }
    }
  }

  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const verified = await verifyBearerToken(token);
  if (!verified) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }

  req.user = verified;
  return next();
};
