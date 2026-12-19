import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { UserRole } from '@prisma/client';
import { prisma } from '@backend/lib/prisma';
import {
  ALL_ROLES,
  getCookieNameForRole,
  inferRoleFromPath,
  parseAppRole,
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
  signSessionToken,
  verifySessionToken,
  type AppRole,
  type SessionPayload,
} from '@backend/lib/session';

export { SESSION_COOKIE_NAME, signSessionToken, verifySessionToken, type SessionPayload };

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function setSessionCookie(token: string, role: AppRole): Promise<void> {
  const cookieStore = await cookies();
  const secure = shouldUseSecureCookie();

  cookieStore.set(getCookieNameForRole(role), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  // Clear legacy shared cookie so old single-cookie sessions never interfere
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
}

export async function clearSessionCookie(role?: AppRole): Promise<void> {
  const cookieStore = await cookies();
  const secure = shouldUseSecureCookie();
  const rolesToClear = role ? [role] : ALL_ROLES;

  for (const r of rolesToClear) {
    cookieStore.set(getCookieNameForRole(r), '', {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: 0,
    });
  }

  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
}

async function resolveUserFromToken(token: string | undefined, expectedRole?: AppRole) {
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;
  if (expectedRole && decoded.role !== expectedRole) return null;

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      studentProfile: true,
      recruiterProfile: {
        include: { company: true },
      },
    },
  });

  // Always trust database state: reject inactive users or mismatched role tokens
  if (!user || !user.isActive || user.role !== decoded.role) return null;
  return user;
}

export function resolveRequestedRole(request: Request): AppRole | null {
  const url = new URL(request.url);
  const queryRole = parseAppRole(url.searchParams.get('role')?.toUpperCase());
  if (queryRole) return queryRole;

  const headerRole = parseAppRole(request.headers.get('x-portal-role')?.toUpperCase());
  if (headerRole) return headerRole;

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const refPath = new URL(referer).pathname;
      const inferred = inferRoleFromPath(refPath);
      if (inferred) return inferred;
    } catch {
      // Ignore malformed referer
    }
  }

  return null;
}

export async function getSessionUser(preferredRole?: AppRole | null) {
  const cookieStore = await cookies();

  if (preferredRole) {
    const token = cookieStore.get(getCookieNameForRole(preferredRole))?.value;
    return resolveUserFromToken(token, preferredRole);
  }

  for (const role of ALL_ROLES) {
    const token = cookieStore.get(getCookieNameForRole(role))?.value;
    const user = await resolveUserFromToken(token, role);
    if (user) return user;
  }

  // Fallback for legacy single cookie (only if valid)
  const legacyToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveUserFromToken(legacyToken);
}

export async function requireRole(allowedRoles: UserRole[]) {
  const cookieStore = await cookies();

  for (const role of allowedRoles) {
    const token = cookieStore.get(getCookieNameForRole(role))?.value;
    const user = await resolveUserFromToken(token, role);
    if (user && allowedRoles.includes(user.role)) {
      return { user, errorResponse: null };
    }
  }

  // Check if another role is authenticated so we return 403 Forbidden instead of 401
  for (const role of ALL_ROLES) {
    if (allowedRoles.includes(role)) continue;
    const token = cookieStore.get(getCookieNameForRole(role))?.value;
    const otherUser = await resolveUserFromToken(token, role);
    if (otherUser) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { error: 'Forbidden: insufficient permissions for this resource' },
          { status: 403 }
        ),
      };
    }
  }

  return {
    user: null,
    errorResponse: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
  };
}
