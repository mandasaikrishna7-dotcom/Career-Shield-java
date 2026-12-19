import { NextResponse, type NextRequest } from 'next/server';
import {
  ALL_ROLES,
  getCookieNameForRole,
  getLoginPathForRole,
  inferRoleFromPath,
  parseAppRole,
  verifySessionToken,
  type AppRole,
} from '@backend/lib/session';

function noCacheRedirect(url: URL) {
  const res = NextResponse.redirect(url);
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.headers.set('Pragma', 'no-cache');
  res.headers.set('Expires', '0');
  return res;
}

async function getAuthenticatedRole(request: NextRequest, role: AppRole): Promise<AppRole | null> {
  const token = request.cookies.get(getCookieNameForRole(role))?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session || session.role !== role) return null;
  return session.role;
}

async function findAnyOtherAuthenticatedRole(
  request: NextRequest,
  excludeRole?: AppRole
): Promise<AppRole | null> {
  for (const role of ALL_ROLES) {
    if (role === excludeRole) continue;
    const found = await getAuthenticatedRole(request, role);
    if (found) return found;
  }
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  const requiredRole = inferRoleFromPath(pathname);
  const isSettingsRoute = pathname === '/settings' || pathname.startsWith('/settings/');

  if (!requiredRole && !isSettingsRoute) {
    return NextResponse.next();
  }

  if (requiredRole) {
    const valid = await getAuthenticatedRole(request, requiredRole);
    if (valid) {
      const response = NextResponse.next();
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }

    const otherRole = await findAnyOtherAuthenticatedRole(request, requiredRole);
    if (otherRole) {
      const forbiddenUrl = new URL('/403', request.url);
      forbiddenUrl.searchParams.set('required', requiredRole);
      forbiddenUrl.searchParams.set('current', otherRole);
      return noCacheRedirect(forbiddenUrl);
    }

    const loginUrl = new URL(getLoginPathForRole(requiredRole), request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return noCacheRedirect(loginUrl);
  }

  // Generic /settings route: allow if requested role or any role cookie is authenticated
  const requestedRole = parseAppRole(searchParams.get('role')?.toUpperCase());
  if (requestedRole) {
    const valid = await getAuthenticatedRole(request, requestedRole);
    if (valid) {
      const response = NextResponse.next();
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }
    const loginUrl = new URL(getLoginPathForRole(requestedRole), request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return noCacheRedirect(loginUrl);
  }

  const anyRole = await findAnyOtherAuthenticatedRole(request);
  if (anyRole) {
    const response = NextResponse.next();
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }

  const loginUrl = new URL('/login/student', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return noCacheRedirect(loginUrl);
}

export const config = {
  matcher: ['/student/:path*', '/recruiter/:path*', '/admin/:path*', '/settings/:path*'],
};
