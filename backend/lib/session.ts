import { SignJWT, jwtVerify } from 'jose';

export type AppRole = 'STUDENT' | 'RECRUITER' | 'ADMIN';

export const SESSION_COOKIE_NAME = 'cs_session';

export const SESSION_COOKIE_BY_ROLE: Record<AppRole, string> = {
  STUDENT: 'cs_session_student',
  RECRUITER: 'cs_session_recruiter',
  ADMIN: 'cs_session_admin',
};

export const ALL_ROLES: AppRole[] = ['STUDENT', 'RECRUITER', 'ADMIN'];

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
}

export function parseAppRole(value: string | null | undefined): AppRole | null {
  if (value === 'STUDENT' || value === 'RECRUITER' || value === 'ADMIN') return value;
  return null;
}

export function getCookieNameForRole(role: AppRole): string {
  return SESSION_COOKIE_BY_ROLE[role];
}

export function inferRoleFromPath(pathname: string): AppRole | null {
  if (pathname.startsWith('/student') || pathname.startsWith('/api/student')) return 'STUDENT';
  if (pathname.startsWith('/recruiter') || pathname.startsWith('/api/recruiter')) return 'RECRUITER';
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) return 'ADMIN';
  return null;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'career-shield-local-dev-fallback-secret-key-2026';
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const role = parseAppRole(typeof payload.role === 'string' ? payload.role : null);
    if (!payload.userId || !payload.email || !role) {
      return null;
    }
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      fullName: String(payload.fullName ?? ''),
      role,
    };
  } catch {
    return null;
  }
}

export function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return (process.env.NEXT_PUBLIC_APP_URL ?? '').startsWith('https://');
}

export function getDashboardPathForRole(role: AppRole): string {
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'RECRUITER') return '/recruiter/dashboard';
  return '/student/dashboard';
}

export function getLoginPathForRole(role: AppRole): string {
  if (role === 'ADMIN') return '/login/admin';
  if (role === 'RECRUITER') return '/login/recruiter';
  return '/login/student';
}
