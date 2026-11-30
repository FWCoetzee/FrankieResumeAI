import { NextResponse, type NextRequest } from 'next/server';
import {
  ANONYMOUS_SESSION_COOKIE_NAME,
  ANONYMOUS_SESSION_HEADER_NAME,
  ANONYMOUS_SESSION_TTL_SECONDS,
  createAnonymousSessionId,
  getAnonymousSessionFromHeaders,
} from '@/lib/anonymous-session';

export function middleware(request: NextRequest) {
  const currentSession = getAnonymousSessionFromHeaders(request.headers);
  const sessionId = currentSession.sessionId ?? createAnonymousSessionId();

  // Forward the resolved/minted session ID to downstream route handlers on the same request
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(ANONYMOUS_SESSION_HEADER_NAME, sessionId);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // Expose the session ID header so client-side authFetch can persist it if iframe cookies are blocked
  response.headers.set(ANONYMOUS_SESSION_HEADER_NAME, sessionId);

  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const isHttps =
    forwardedProto === 'https' ||
    request.nextUrl.protocol === 'https:' ||
    process.env.NODE_ENV === 'production';

  response.cookies.set({
    name: ANONYMOUS_SESSION_COOKIE_NAME,
    value: sessionId,
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
    maxAge: ANONYMOUS_SESSION_TTL_SECONDS,
  });

  return response;
}

export const config = {
  matcher: ['/api/:path*', '/editor/:path*', '/admin/:path*', '/contact', '/'],
};
