import { NextResponse, type NextRequest } from 'next/server';
import { ROUTE_BUILDERS, ROUTES, SESSION_COOKIE_NAMES } from '@/constants';

// Sends signed-out visitors to /login before an app page renders. This only checks
// that a session cookie exists: the backend validates it on every API call, and a
// stale cookie still ends at /login through the client's 401 handling.
export function proxy(request: NextRequest) {
  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name));
  if (hasSessionCookie) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(
    new URL(ROUTE_BUILDERS.withNext(ROUTES.login, `${pathname}${search}`), request.url),
  );
}

export const config = {
  // Must be literals (read at build time); keep in step with the (app) routes.
  matcher: ['/chat/:path*', '/documents/:path*'],
};
