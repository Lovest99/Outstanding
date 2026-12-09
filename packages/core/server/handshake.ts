import crypto from 'node:crypto';
import type { Request } from 'express';
import type { TeamRole } from '../schemas/outstanding';

export const API_VERSION = '2026-12-01';
const WORKSPACE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const PORTAL_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

// Signing key stays strictly in server memory (process.env with ephemeral random fallback).
const SIGNING_SECRET =
  process.env.OUTSTANDING_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

export interface WorkspaceActor {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
}

export interface WorkspaceHandshakeClaims {
  kind: 'workspace';
  actor_id: string;
  actor_name: string;
  actor_email: string;
  actor_role: TeamRole;
  org_id: string;
  iat: number;
  exp: number;
}

interface PortalHandshakeClaims {
  kind: 'portal';
  portal_token: string;
  engagement_id: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signPayload(payload: object): string {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedToken<T>(token: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const actualBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    return JSON.parse(base64UrlDecode(encoded)) as T;
  } catch {
    return null;
  }
}

export function signWorkspaceHandshake(
  actor: WorkspaceActor,
  orgId: string
): { token: string; expiresAt: string } {
  const now = Date.now();
  const exp = now + WORKSPACE_TTL_MS;
  const claims: WorkspaceHandshakeClaims = {
    kind: 'workspace',
    actor_id: actor.id,
    actor_name: actor.name,
    actor_email: actor.email,
    actor_role: actor.role,
    org_id: orgId,
    iat: now,
    exp,
  };
  return {
    token: signPayload(claims),
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyWorkspaceHandshake(token: string): {
  valid: boolean;
  expired?: boolean;
  claims?: WorkspaceHandshakeClaims;
} {
  const claims = verifySignedToken<WorkspaceHandshakeClaims>(token);
  if (!claims || claims.kind !== 'workspace') {
    return { valid: false };
  }
  if (typeof claims.exp !== 'number' || claims.exp <= Date.now()) {
    return { valid: false, expired: true };
  }
  return { valid: true, claims };
}

export function signPortalHandshake(portalToken: string, engagementId: string): string {
  const now = Date.now();
  const claims: PortalHandshakeClaims = {
    kind: 'portal',
    portal_token: portalToken,
    engagement_id: engagementId,
    iat: now,
    exp: now + PORTAL_TTL_MS,
  };
  return signPayload(claims);
}

export function verifyPortalHandshake(
  sessionToken: string,
  expectedPortalToken: string
): boolean {
  const claims = verifySignedToken<PortalHandshakeClaims>(sessionToken);
  if (!claims || claims.kind !== 'portal') return false;
  if (typeof claims.exp !== 'number' || claims.exp <= Date.now()) return false;

  const actualPortal = Buffer.from(claims.portal_token, 'utf8');
  const expectedPortal = Buffer.from(expectedPortalToken, 'utf8');
  if (actualPortal.length !== expectedPortal.length) return false;
  return crypto.timingSafeEqual(actualPortal, expectedPortal);
}

export function verifyRequestOriginAndHeader(req: Request): boolean {
  const requestedWith = req.get('x-requested-with');
  if (requestedWith !== 'OutstandingClient') {
    return false;
  }

  const origin = req.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (expectedHost && originHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}
