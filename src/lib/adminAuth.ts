import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { adminUsers, type AdminRole } from '../db/schema.ts';
import { adminAuth } from './firebase-admin.ts';

export type AdminPermission =
  | 'dashboard:view'
  | 'inventory:manage'
  | 'collections:manage'
  | 'orders:manage'
  | 'customers:manage'
  | 'analytics:view'
  | 'coupons:manage'
  | 'cms:manage'
  | 'reviews_support:manage'
  | 'reports:view'
  | 'settings:manage'
  | 'admins:manage';

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  inventory_manager: 'Inventory Manager',
  order_manager: 'Order Manager',
  content_manager: 'Content Manager',
};

export const ADMIN_ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    'dashboard:view',
    'inventory:manage',
    'collections:manage',
    'orders:manage',
    'customers:manage',
    'analytics:view',
    'coupons:manage',
    'cms:manage',
    'reviews_support:manage',
    'reports:view',
    'settings:manage',
    'admins:manage',
  ],
  inventory_manager: [
    'dashboard:view',
    'inventory:manage',
    'collections:manage',
    'reports:view',
  ],
  order_manager: [
    'dashboard:view',
    'orders:manage',
    'customers:manage',
    'reviews_support:manage',
    'reports:view',
  ],
  content_manager: [
    'dashboard:view',
    'collections:manage',
    'coupons:manage',
    'cms:manage',
    'reviews_support:manage',
    'analytics:view',
  ],
};

export function hasAdminPermission(
  role: AdminRole,
  permission: AdminPermission,
): boolean {
  const perms = ADMIN_ROLE_PERMISSIONS[role];
  return Array.isArray(perms) && perms.includes(permission);
}

export interface AdminSessionPayload {
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  exp: number;
}

export interface AdminRequest extends Request {
  admin?: {
    id: number;
    uid: string;
    email: string;
    name: string;
    role: AdminRole;
    permissions: AdminPermission[];
  };
}

// Separate signing secret domain so customer tokens (`zl1.`) can NEVER be accepted by admin endpoints
const EPHEMERAL_ADMIN_SECRET = crypto.randomBytes(32).toString('hex');

function getAdminSigningSecret(): string {
  const base = (process.env.SESSION_SECRET || '').trim();
  const keyMaterial =
    base.length >= 16 ? `${base}::zari_loom_admin_v1` : EPHEMERAL_ADMIN_SECRET;
  return keyMaterial;
}

/**
 * Signs an HMAC-SHA256 admin session token (`zla1.*`) stored strictly in JS memory.
 */
export function signAdminToken(
  payload: Omit<AdminSessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 12,
): string {
  const fullPayload: AdminSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', getAdminSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `zla1.${encodedPayload}.${sig}`;
}

/**
 * Verifies an admin Bearer token (`zla1.*`). Rejects customer `zl1.*` tokens unconditionally.
 */
export function verifyAdminToken(token: string): AdminSessionPayload | null {
  if (!token || !token.startsWith('zla1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encodedPayload, receivedSig] = parts;
  if (!encodedPayload || !receivedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAdminSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const receivedBuf = Buffer.from(receivedSig, 'utf8');
  if (
    expectedBuf.length !== receivedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, receivedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as AdminSessionPayload;
    if (!parsed.uid || !parsed.email || !parsed.role || !parsed.exp) {
      return null;
    }
    if (!ADMIN_ROLE_PERMISSIONS[parsed.role]) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isSafeMediaOrLinkUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getConfiguredOwnerEmail(): string {
  return (process.env.ADMIN_OWNER_EMAIL || 'yogesh.azh@gmail.com')
    .trim()
    .toLowerCase();
}

/**
 * Express middleware enforcing Admin authentication and optional RBAC permission.
 */
export function requireAdmin(permission?: AdminPermission) {
  return async (req: AdminRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res
          .status(401)
          .json({ error: 'Administrator authentication is required.' });
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        return res
          .status(401)
          .json({ error: 'Administrator authentication is required.' });
      }

      // Reject customer email tokens immediately
      if (token.startsWith('zl1.')) {
        return res
          .status(403)
          .json({ error: 'Customer accounts cannot access the Admin Portal.' });
      }

      let adminRecord: typeof adminUsers.$inferSelect | undefined;

      // 1. Custom signed Admin Portal session token (`zla1.*`)
      if (token.startsWith('zla1.')) {
        const verified = verifyAdminToken(token);
        if (!verified) {
          return res
            .status(401)
            .json({ error: 'Admin session expired or invalid. Please sign in again.' });
        }
        const rows = await db
          .select()
          .from(adminUsers)
          .where(eq(adminUsers.uid, verified.uid))
          .limit(1);
        adminRecord = rows[0];
      } else {
        // 2. Firebase Google ID token (must match an authorized active admin_users record or owner email)
        let decodedEmail = '';
        let decodedName = '';
        let decodedUid = '';
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          decodedEmail = (decoded.email || '').trim().toLowerCase();
          decodedName = decoded.name || decodedEmail.split('@')[0] || 'Admin';
          decodedUid = decoded.uid;
        } catch {
          return res
            .status(401)
            .json({ error: 'Invalid or expired administrator credentials.' });
        }

        if (!decodedEmail) {
          return res
            .status(403)
            .json({ error: 'Google account has no verified email address.' });
        }

        const existing = await db
          .select()
          .from(adminUsers)
          .where(eq(adminUsers.email, decodedEmail))
          .limit(1);
        adminRecord = existing[0];

        // Allow configured store owner Google account to auto-provision as Super Admin if not yet created
        if (!adminRecord && decodedEmail === getConfiguredOwnerEmail()) {
          const [inserted] = await db
            .insert(adminUsers)
            .values({
              uid: `adm_${decodedUid}`,
              email: decodedEmail,
              name: decodedName,
              role: 'super_admin',
              isActive: true,
              lastLoginAt: new Date(),
              createdBy: 'owner_google_sso',
            })
            .onConflictDoNothing({ target: adminUsers.email })
            .returning();
          adminRecord = inserted;
          if (!adminRecord) {
            const retry = await db
              .select()
              .from(adminUsers)
              .where(eq(adminUsers.email, decodedEmail))
              .limit(1);
            adminRecord = retry[0];
          }
        }
      }

      if (!adminRecord) {
        return res.status(403).json({
          error: 'You do not have administrator permissions for this portal.',
        });
      }

      if (!adminRecord.isActive) {
        return res.status(403).json({
          error: 'This administrator account has been deactivated.',
        });
      }

      const role = adminRecord.role as AdminRole;
      if (permission && !hasAdminPermission(role, permission)) {
        return res.status(403).json({
          error: `Your role (${ADMIN_ROLE_LABELS[role]}) does not have permission to perform this action.`,
        });
      }

      req.admin = {
        id: adminRecord.id,
        uid: adminRecord.uid,
        email: adminRecord.email,
        name: adminRecord.name,
        role,
        permissions: ADMIN_ROLE_PERMISSIONS[role],
      };

      return next();
    } catch (error) {
      console.error('Admin auth verification error:', error);
      return res
        .status(500)
        .json({ error: 'Administrator authorization check failed.' });
    }
  };
}

// ==========================================
// Secure Media Upload Validation & Confinement
// ==========================================
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export interface ValidatedUpload {
  extension: 'jpg' | 'png' | 'webp' | 'mp4';
  mimeType: string;
  buffer: Buffer;
}

export function detectAllowedMediaMagicBytes(
  buffer: Buffer,
): { extension: 'jpg' | 'png' | 'webp' | 'mp4'; mimeType: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: 'jpg', mimeType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { extension: 'png', mimeType: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { extension: 'webp', mimeType: 'image/webp' };
  }
  // MP4: ....ftyp
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { extension: 'mp4', mimeType: 'video/mp4' };
  }

  return null;
}

export function parseBase64MediaUpload(dataUrl: string): ValidatedUpload {
  const match = dataUrl.match(
    /^data:(image\/jpeg|image\/jpg|image\/png|image\/webp|video\/mp4);base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) {
    throw new Error(
      'Unsupported file format. Only JPG, PNG, WebP images and MP4 videos are allowed.',
    );
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('File must be between 1 byte and 8 MB.');
  }
  const detected = detectAllowedMediaMagicBytes(buffer);
  if (!detected) {
    throw new Error(
      'File contents do not match a valid JPG, PNG, WebP, or MP4 header.',
    );
  }
  return {
    ...detected,
    buffer,
  };
}

export async function saveValidatedUpload(
  uploadDir: string,
  dataUrl: string,
  prefix = 'media',
): Promise<{ url: string; filename: string; mimeType: string; sizeBytes: number }> {
  const validated = parseBase64MediaUpload(dataUrl);
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || 'media';
  const filename = `${safePrefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${validated.extension}`;

  const resolvedBase = path.resolve(uploadDir);
  await fs.mkdir(resolvedBase, { recursive: true });
  const targetPath = path.resolve(resolvedBase, filename);

  // Strict path confinement check
  if (!targetPath.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid upload target path.');
  }

  await fs.writeFile(targetPath, validated.buffer);

  return {
    url: `/uploads/${filename}`,
    filename,
    mimeType: validated.mimeType,
    sizeBytes: validated.buffer.length,
  };
}
